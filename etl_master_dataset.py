# ──────────────────────────────────────────────────────────────
# IMPORTS
# ──────────────────────────────────────────────────────────────
import gc
import hashlib
import json
import logging
import os
import re
import shutil
import time
import warnings
import zipfile
from datetime import datetime
from pathlib import Path

import pandas as pd
from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter

# ──────────────────────────────────────────────────────────────
# CONFIG  —  modifier uniquement cette section
# ──────────────────────────────────────────────────────────────
BASE_DIR      = Path(__file__).resolve().parent
DEFAULT_SHARED_FOLDER = Path(r"G:\My Drive\Datasets ERP")
DATASET_CONFIG_PATH = BASE_DIR / "dataset.config.json"

def _load_dataset_config() -> dict:
    if not DATASET_CONFIG_PATH.exists():
        return {}
    try:
        return json.loads(DATASET_CONFIG_PATH.read_text(encoding="utf-8"))
    except Exception:
        return {}

DATASET_CFG = _load_dataset_config()

def _find_named_folder(search_roots: list[Path], names: set[str], max_depth: int = 4) -> Path | None:
    lower_names = {n.lower() for n in names}
    for root in search_roots:
        if not root.exists() or not root.is_dir():
            continue
        stack = [(root, 0)]
        while stack:
            current, depth = stack.pop()
            if current.name.lower() in lower_names:
                return current
            if depth >= max_depth:
                continue
            try:
                for child in current.iterdir():
                    if child.is_dir():
                        stack.append((child, depth + 1))
            except Exception:
                continue
    return None

def _resolve_shared_folder() -> Path:
    env_folder = os.getenv("PFE_SOURCE_FOLDER")
    if env_folder:
        p = Path(env_folder).expanduser()
        if p.exists():
            return p

    cfg_candidates = DATASET_CFG.get("datasetFolderCandidates", [])
    for candidate in cfg_candidates:
        p = Path(candidate).expanduser()
        if not p.is_absolute():
            p = (BASE_DIR / p).resolve()
        if p.exists():
            return p

    local_preferred = BASE_DIR / "datasets erp"
    if local_preferred.exists():
        return local_preferred

    discovered = _find_named_folder(
        [
            BASE_DIR,
            BASE_DIR.parent,
            Path.home(),
            Path.home() / "Desktop",
            Path.home() / "Documents",
            Path("G:/My Drive"),
        ],
        {"datasets erp", "datasets_erp"},
        max_depth=4,
    )
    if discovered:
        return discovered

    return DEFAULT_SHARED_FOLDER

SHARED_FOLDER = _resolve_shared_folder()
EARNED_HOURS  = SHARED_FOLDER / "Earned-Hours -Efficiency-BT.xlsx"
OUTPUT_FILE   = BASE_DIR / "master_dataset.xlsx"
LOG_FILE      = BASE_DIR / "etl_log.txt"
PROCESSED_FILES_DB = BASE_DIR / "processed_files.json"
ARCHIVE_FOLDER = BASE_DIR / "processed_archive"

# Recap row layout (1-based Excel rows)
RECAP_HEADER_ROW = 1
RECAP_BU1_START  = 2
RECAP_BU1_END    = 13
RECAP_BU2_EXTRA  = 2
RECAP_BU2_START  = 14
RECAP_BU2_END    = 17

# Keywords → 0
REPLACE_KEYWORDS: set[str] = {"holiday", "off", "not schedule", "no need"}

# Columns to read from Earned-Hours (WC excluded — read by column K position)
EARNED_COLS = ["Week", "EMP-NUM", "TRANS-TYPE", "Actual Hours", "Dep by emp", "BU", "Trans Date", "BT DESCRIPTION"]

# Columns to keep from "Absents Employees" sheet
ABSENTS_COLS = ["Date", "ID", "Name", "Department", "Ligne", "Site"]

# Scrap rate sources (legacy — not used)
SCRAP_REPORT_FILE = BASE_DIR / "Daily Scrap & Rework report.xlsx"
POURING_QTY_FILE  = BASE_DIR / "Pouring_Qty.xlsx"
SCRAP_YEAR = 2025

# Scrap KPI — glob pattern used by find_scrap_file()
# Matches: "Daily Scrap & Rework report.xlsx", "scrap_file_.xlsx", etc.
SCRAP_DB_GLOB = "*[Ss]crap*.xlsx"

# ──────────────────────────────────────────────────────────────
# MAIN_DEPARTMENT MAPPINGS
# ──────────────────────────────────────────────────────────────

MASTER_MAP: dict[str, str] = {
    "0-ceramic":      "Ceramic",
    "1-cut-off":      "Cut-Off",
    "1-tur":          "Machining",
    "1-wax":          "Wax",
    "2-kolene":       "Cut-Off",
    "2-mill":         "Machining",
    "2-shell":        "Shell",
    "3-deburr":       "Machining",
    "3-foundry":      "Foundry",
    "3-gate grind":   "Cut-Off ",
    "4.1-sand blast": "Post Foundry ",
    "4-mach":         "Machining",
    "4-sand blast":   "Foundry",
    "5-blend":        "Post Foundry ",
    "6-ht-str":       "Post Foundry ",
    "7-weld":         "Post Foundry",
    "8-fpi":          "Post Foundry",
    "9-xray":         "Post Foundry",
    "air flow":       "Post Foundry",
    "fv.cast":        "Post Foundry",
    "fv-mac":         "Machining",
    "special blend":  "Post Foundry",
    "qlty":           "Post Foundry",
}

BU1_MAP: dict[str, str] = {
    "gate":       "Wax",
    "foundry":    "Foundry",
    "cut-off":    "Cut-Off",
    "gate grind": "Cut-Off",
    "befor fpi":  "Post Foundry",
    "airflow":    "Post Foundry",
    "xray":       "Post Foundry",
    "cast 2":     "Post Foundry",
    "machine":    "Machining",
    "turning":    "Machining",
    "milling":    "Machining",
}

BU2_MAP: dict[str, str] = {
    "gate":    "Wax",
    "foundry": "Foundry",
    "fg":      "Post Foundry",
}

# ──────────────────────────────────────────────────────────────
# LOGGING
# ──────────────────────────────────────────────────────────────
logging.basicConfig(
    filename=LOG_FILE,
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(message)s",
    datefmt="%Y-%m-%d %H:%M:%S",
    encoding="utf-8",
)

def log(msg: str) -> None:
    print(msg)
    logging.info(msg)

def log_step(label: str, t0: float) -> None:
    log(f"   ✓ {label} — {time.perf_counter() - t0:.2f}s")


def source_folders() -> list[Path]:
    folders = [SHARED_FOLDER, BASE_DIR]

    cfg_candidates = DATASET_CFG.get("datasetFolderCandidates", [])
    for candidate in cfg_candidates:
        p = Path(candidate).expanduser()
        if not p.is_absolute():
            p = (BASE_DIR / p).resolve()
        folders.append(p)

    folders.extend([
        Path.home() / "Downloads",
        Path.home() / "Desktop",
        Path.home() / "Desktop" / "files datasets erp",
        Path.home() / "Desktop" / "dashboard",
        Path("G:/My Drive"),
    ])

    unique_existing = []
    seen = set()
    for folder in folders:
        key = str(folder.resolve()) if folder.exists() else str(folder)
        if key in seen:
            continue
        seen.add(key)
        if folder.exists():
            unique_existing.append(folder)
    return unique_existing


def glob_in_sources(pattern: str) -> list[Path]:
    matches: list[Path] = []
    for folder in source_folders():
        matches.extend(folder.glob(pattern))
    return matches


def resolve_earned_hours_file() -> Path:
    global EARNED_HOURS

    direct = EARNED_HOURS
    if direct.exists():
        return direct

    candidates = sorted(
        glob_in_sources("*Earned-Hours*Efficiency-BT*.xlsx"),
        key=lambda fp: fp.stat().st_mtime,
        reverse=True,
    )
    if candidates:
        EARNED_HOURS = candidates[0]
        return EARNED_HOURS

    searched = ", ".join(str(f) for f in source_folders()) or str(SHARED_FOLDER)
    raise FileNotFoundError(
        f"Earned-Hours introuvable. Repertoires cherches : {searched}"
    )

# ──────────────────────────────────────────────────────────────
# FILE VALIDATION (Google Drive-safe)
# ──────────────────────────────────────────────────────────────
def validate_xlsx(filepath: Path) -> tuple[bool, str]:
    try:
        size = filepath.stat().st_size
        if size == 0:
            return False, "fichier vide (0 octets) — sync Google Drive incomplete ?"
        if size < 100:
            return False, f"fichier trop petit ({size} octets) — probablement corrompu"
    except Exception as e:
        return False, f"impossible de lire les infos du fichier : {e}"

    try:
        with zipfile.ZipFile(filepath) as z:
            _ = z.namelist()
        return True, "ok"
    except PermissionError:
        log(f"   -> ATTENTION : {filepath.name} verrouille (Google Drive) — validation ignoree")
        return True, "ok (verrouille, validation ignoree)"
    except zipfile.BadZipFile as e:
        return False, f"archive ZIP corrompue : {e}"
    except Exception as e:
        log(f"   -> ATTENTION : impossible de valider {filepath.name} : {e}")
        return True, f"ok (validation impossible : {e})"


def file_sha256(filepath: Path) -> str:
    hasher = hashlib.sha256()
    with filepath.open("rb") as f:
        while True:
            chunk = f.read(1024 * 1024)
            if not chunk:
                break
            hasher.update(chunk)
    return hasher.hexdigest()


def load_processed_registry() -> dict:
    if not PROCESSED_FILES_DB.exists():
        return {"files": {}}
    try:
        data = json.loads(PROCESSED_FILES_DB.read_text(encoding="utf-8"))
        files = data.get("files", {})
        if not isinstance(files, dict):
            return {"files": {}}
        return {"files": files}
    except Exception:
        return {"files": {}}


def save_processed_registry(registry: dict) -> None:
    PROCESSED_FILES_DB.write_text(
        json.dumps(registry, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )


def is_already_processed(filepath: Path, registry: dict) -> bool:
    stat = filepath.stat()
    digest = file_sha256(filepath)
    entry = registry["files"].get(digest)
    if not entry:
        return False
    same_size = int(entry.get("size", -1)) == int(stat.st_size)
    return same_size


def mark_processed(filepath: Path, registry: dict, archived_to: Path | None = None) -> None:
    stat = filepath.stat()
    digest = file_sha256(filepath)
    registry["files"][digest] = {
        "filename": filepath.name,
        "source_path": str(filepath),
        "archived_path": str(archived_to) if archived_to else None,
        "size": int(stat.st_size),
        "modified_time": datetime.fromtimestamp(stat.st_mtime).isoformat(),
        "processed_at": datetime.now().isoformat(),
    }

# ──────────────────────────────────────────────────────────────
# FILE DETECTION
# ──────────────────────────────────────────────────────────────
def find_all_act_vs_plan() -> list[Path]:
    all_matches = sorted(
        glob_in_sources("Act VS Plan Daily*.xlsx"),
        key=lambda fp: int(re.findall(r"\d+", fp.stem)[-1]) if re.findall(r"\d+", fp.stem) else 0,
    )
    if not all_matches:
        raise FileNotFoundError(
            f"Aucun fichier 'Act VS Plan Daily*.xlsx' dans : {SHARED_FOLDER}"
        )

    valid   = []
    invalid = []
    for f in all_matches:
        ok, reason = validate_xlsx(f)
        if ok:
            valid.append(f)
        else:
            invalid.append((f.name, reason))
            log(f"   [IGNORE] {f.name} — {reason}")

    if invalid:
        log(f"   -> {len(invalid)} fichier(s) ignores (format invalide) :")
        for name, reason in invalid:
            log(f"      • {name} : {reason}")
        log("   -> ACTION : ouvrir dans Excel → Enregistrer sous → .xlsx → relancer.")

    if not valid:
        raise FileNotFoundError(
            "Aucun fichier Act VS Plan valide trouve. "
            "Verifiez les fichiers signales ci-dessus."
        )

    log(f"   -> {len(valid)} fichier(s) valides : {[f.name for f in valid]}")
    return valid


def deduplicate_files(files: list[Path], label: str, registry: dict) -> list[Path]:
    selected: list[Path] = []
    skipped: list[str] = []
    duplicate_batch: list[str] = []
    seen_hashes: set[str] = set()
    for f in files:
        digest = file_sha256(f)
        if digest in seen_hashes:
            duplicate_batch.append(f.name)
            continue
        seen_hashes.add(digest)
        if is_already_processed(f, registry):
            skipped.append(f.name)
            continue
        selected.append(f)
    if skipped:
        log(f"   -> {label}: {len(skipped)} fichier(s) deja traites ignores : {skipped}")
    if duplicate_batch:
        log(f"   -> {label}: {len(duplicate_batch)} doublon(s) ignores dans ce run : {duplicate_batch}")
    return selected


def find_absenteeism_file() -> Path:
    all_matches = sorted(
        glob_in_sources("Absenteeism Rate*.xlsx"),
        key=lambda fp: fp.stat().st_mtime,
    )
    if not all_matches:
        raise FileNotFoundError(
            f"Aucun fichier 'Absenteeism Rate*.xlsx' dans : {SHARED_FOLDER}"
        )

    valid = []
    for f in all_matches:
        ok, reason = validate_xlsx(f)
        if ok:
            valid.append(f)
        else:
            log(f"   [IGNORE Absenteeism] {f.name} — {reason}")

    if not valid:
        raise FileNotFoundError(
            "Aucun fichier Absenteeism Rate valide trouve. "
            "Verifiez les fichiers signales ci-dessus."
        )

    chosen = valid[-1]
    log(f"   -> Absenteeism file detecte : {chosen.name}")
    return chosen


def find_scrap_file() -> Path:
    """Locate and validate the Scrap KPI source workbook.

    Globs SCRAP_DB_GLOB across all source_folders(), picks the most
    recently modified valid .xlsx, and raises FileNotFoundError if none
    is found.  Mirrors find_absenteeism_file() exactly.
    """
    all_matches = sorted(
        glob_in_sources(SCRAP_DB_GLOB),
        key=lambda fp: fp.stat().st_mtime,
    )
    if not all_matches:
        raise FileNotFoundError(
            f"Aucun fichier '{SCRAP_DB_GLOB}' dans : {SHARED_FOLDER}. "
            "Verifiez que le fichier Scrap est present dans le dossier source."
        )

    valid = []
    for f in all_matches:
        ok, reason = validate_xlsx(f)
        if ok:
            valid.append(f)
        else:
            log(f"   [IGNORE Scrap] {f.name} — {reason}")

    if not valid:
        raise FileNotFoundError(
            "Aucun fichier Scrap valide trouve. "
            "Verifiez les fichiers signales ci-dessus."
        )

    chosen = valid[-1]
    log(f"   -> Scrap file detecte : {chosen.name}")
    return chosen
    resolve_earned_hours_file()
    missing = []
    if not EARNED_HOURS.exists():
        missing.append(str(EARNED_HOURS))
    if not glob_in_sources("Act VS Plan Daily*.xlsx"):
        missing.append("Act VS Plan Daily*.xlsx (aucun fichier trouve)")
    if not glob_in_sources("Absenteeism Rate*.xlsx"):
        missing.append("Absenteeism Rate*.xlsx (aucun fichier trouve)")
    if not glob_in_sources(SCRAP_DB_GLOB):
        missing.append(f"{SCRAP_DB_GLOB} (aucun fichier Scrap trouve)")
    if missing:
        msg = f"FICHIERS MANQUANTS : {missing}"
        logging.error(msg)
        raise FileNotFoundError(msg)

    ok, reason = validate_xlsx(EARNED_HOURS)
    if not ok:
        raise ValueError(
            f"Earned-Hours invalide — {reason}\n"
            f"Chemin : {EARNED_HOURS}\n"
            f"Taille : {EARNED_HOURS.stat().st_size} octets"
        )

    log("✓ Fichiers sources trouves et valides.")

# ──────────────────────────────────────────────────────────────
# HELPERS
# ──────────────────────────────────────────────────────────────
def clean_value(v) -> float:
    if isinstance(v, str):
        if v.strip().lower() in REPLACE_KEYWORDS:
            return 0.0
        try:
            return float(v.replace("%", "").strip())
        except ValueError:
            return 0.0
    try:
        return 0.0 if v is None else float(v)
    except (TypeError, ValueError):
        return 0.0


def map_master_department(department: str) -> str:
    if not department or str(department).strip().lower() in ("nan", "none", ""):
        return "Other"
    key = str(department).strip().lower()
    return MASTER_MAP.get(key, department.strip() if department.strip() else "Other")


def map_delivery_department(bu: str, department: str) -> str:
    if not department or str(department).strip().lower() in ("nan", "none", ""):
        return "Other"
    key = str(department).strip().lower()
    if bu == "BU1":
        return BU1_MAP.get(key, department.strip() if department.strip() else "Other")
    elif bu == "BU2":
        return BU2_MAP.get(key, department.strip() if department.strip() else "Other")
    return department.strip() if department.strip() else "Other"

# ──────────────────────────────────────────────────────────────
# SHEET STYLING
# ──────────────────────────────────────────────────────────────
HEADER_FONT  = Font(name="Arial", bold=True, color="FFFFFF", size=10)
HEADER_FILL  = PatternFill("solid", start_color="1F4E79")
HEADER_ALIGN = Alignment(horizontal="center", vertical="center", wrap_text=True)

SECTION_FONT  = Font(name="Arial", bold=True, color="FFFFFF", size=11)
SECTION_FILL  = PatternFill("solid", start_color="2E75B6")
SECTION_ALIGN = Alignment(horizontal="left", vertical="center")

def apply_header(ws, col_widths: list[int]) -> None:
    for cell in ws[1]:
        cell.font      = HEADER_FONT
        cell.fill      = HEADER_FILL
        cell.alignment = HEADER_ALIGN
    for c_idx, width in enumerate(col_widths, 1):
        ws.column_dimensions[get_column_letter(c_idx)].width = width
    last_col = get_column_letter(ws.max_column)
    ws.freeze_panes = "A2"
    ws.auto_filter.ref = f"A1:{last_col}1"


def apply_row_header(ws, row: int, label: str, n_cols: int) -> None:
    cell = ws.cell(row=row, column=1, value=label)
    cell.font      = SECTION_FONT
    cell.fill      = SECTION_FILL
    cell.alignment = SECTION_ALIGN
    for c in range(2, n_cols + 1):
        ws.cell(row=row, column=c).fill = SECTION_FILL


def apply_inline_header(ws, row: int, columns: list[str], col_widths: list[int]) -> None:
    for c_idx, col_name in enumerate(columns, 1):
        cell = ws.cell(row=row, column=c_idx, value=col_name)
        cell.font      = HEADER_FONT
        cell.fill      = HEADER_FILL
        cell.alignment = HEADER_ALIGN
    for c_idx, width in enumerate(col_widths, 1):
        col_letter = get_column_letter(c_idx)
        current = ws.column_dimensions[col_letter].width
        if width > current:
            ws.column_dimensions[col_letter].width = width

# ──────────────────────────────────────────────────────────────
# MASTER_DATA  —  Earned-Hours normalized
# ──────────────────────────────────────────────────────────────
def build_master_data() -> pd.DataFrame:
    t0 = time.perf_counter()

    df = pd.read_excel(
        EARNED_HOURS,
        sheet_name="DB",
        engine="openpyxl",
        usecols=EARNED_COLS,
    )
    df.columns = df.columns.str.strip()
    log(f"   -> {len(df)} lignes chargees depuis Earned-Hours.")

    df_wc_k = pd.read_excel(
        EARNED_HOURS,
        sheet_name="DB",
        engine="openpyxl",
        usecols="K",
        header=0,
    )
    df_wc_k.columns = ["WC_K"]
    df_wc_k["WC_K"] = df_wc_k["WC_K"].fillna("").astype(str).str.strip()

    df_wc_ae = pd.read_excel(
        EARNED_HOURS,
        sheet_name="DB",
        engine="openpyxl",
        usecols="AE",
        header=0,
    )
    df_wc_ae.columns = ["WC_AE"]
    df_wc_ae["WC_AE"] = df_wc_ae["WC_AE"].fillna("").astype(str).str.strip()

    df_col_e = pd.read_excel(
        EARNED_HOURS,
        sheet_name="DB",
        engine="openpyxl",
        usecols="E",
        header=0,
    )
    df_col_e.columns = ["Column_E"]
    df_col_e["Column_E"] = df_col_e["Column_E"].fillna("").astype(str).str.strip()

    df["WC_K"]     = df_wc_k["WC_K"].values
    df["WC_AE"]    = df_wc_ae["WC_AE"].values
    df["Column_E"] = df_col_e["Column_E"].values

    mask_labor = df["TRANS-TYPE"].isin(["R", "S"])
    mask_bt    = df["TRANS-TYPE"] == "I"
    df_labor   = df[mask_labor].copy()
    df_bt      = df[mask_bt].copy()
    df_labor["Type"] = "Earned Hours"
    df_bt["Type"]    = "BT"

    df_all = pd.concat([df_labor, df_bt], ignore_index=True)

    df_all["WC"] = df_all["WC_K"]
    df_all.loc[df_all["Type"] == "BT", "WC"] = df_all.loc[df_all["Type"] == "BT", "WC_AE"]
    df_all = df_all.drop(columns=["WC_K", "WC_AE"])

    df_all["BU"]         = df_all["BU"].str.strip().str.replace("-", "", regex=False)
    df_all["Trans Date"] = pd.to_datetime(df_all["Trans Date"], errors="coerce")
    df_all["Date"]       = df_all["Trans Date"].dt.normalize()
    df_all["WeekNumber"] = df_all["Trans Date"].dt.isocalendar().week.astype("Int64")
    df_all["Month"]      = df_all["Trans Date"].dt.month
    df_all["Year"]       = df_all["Trans Date"].dt.year

    df_all = df_all.rename(columns={
        "EMP-NUM":      "EMP_NUM",
        "Actual Hours": "Actual_Hours",
        "Dep by emp":   "Department",
    })

    wc_found = (df_all["WC"] != "").sum()
    wc_empty = (df_all["WC"] == "").sum()
    log(f"   -> WC : {wc_found} lignes avec WC, {wc_empty} lignes sans WC")

    for t in ["Earned Hours", "BT"]:
        subset = df_all[df_all["Type"] == t]
        found  = (subset["WC"] != "").sum()
        empty  = (subset["WC"] == "").sum()
        src    = "colonne K" if t == "Earned Hours" else "colonne AE"
        log(f"      [{t}] WC ({src}) rempli={found} | vide={empty}")

    df_all["Main_Department"] = df_all["Department"].apply(map_master_department)
    df_all["Main_Department"] = df_all["Main_Department"].fillna("Other").replace("", "Other")

    mask_gritsi = df_all["WC"].str.upper() == "GRITSI"
    gritsi_count = mask_gritsi.sum()
    if gritsi_count > 0:
        df_all.loc[mask_gritsi, "Main_Department"] = "Cut-Off"
        log(f"   -> WC=GRITSI override : {gritsi_count} ligne(s) → Main_Department = 'Cut-Off'")

    mask_grital = df_all["WC"].str.upper() == "GRITAL"
    grital_count = mask_grital.sum()
    if grital_count > 0:
        df_all.loc[mask_grital, "Main_Department"] = "Post Foundry"
        log(f"   -> WC=GRITAL override : {grital_count} ligne(s) → Main_Department = 'Post Foundry'")

    mask_gritm = df_all["WC"].str.upper() == "GRIT-M"
    gritm_count = mask_gritm.sum()
    if gritm_count > 0:
        df_all.loc[mask_gritm, "Main_Department"] = "Machining"
        log(f"   -> WC=GRIT-M override : {gritm_count} ligne(s) → Main_Department = 'Machining'")

    unmapped = (df_all["Main_Department"] == "Other").sum()
    log(f"   -> Main_Department : "
        f"{df_all['Main_Department'].nunique()} groupes | {unmapped} ligne(s) 'Other'")

    df_master = df_all[[
        "BU", "Department", "WeekNumber", "Date",
        "EMP_NUM", "Actual_Hours", "Type", "Month", "Year",
        "Main_Department", "WC", "BT DESCRIPTION", "Column_E"
    ]]

    before    = len(df_master)
    df_master = df_master.dropna(subset=["BU", "Department"])
    dropped   = before - len(df_master)
    if dropped:
        log(f"   -> {dropped} ligne(s) supprimees (BU ou Department null)")

    df_master = df_master.sort_values(
        ["BU", "Type", "Department", "Date"]
    ).reset_index(drop=True)

    log(f"   -> Master_Data : {len(df_master)} lignes "
        f"(Labor={len(df_labor)} | BT={len(df_bt)})")
    log_step("Earned-Hours normalise", t0)

    del df, df_wc_k, df_wc_ae, df_col_e, df_labor, df_bt, df_all
    gc.collect()
    return df_master

# ──────────────────────────────────────────────────────────────
# DELIVERY  —  Act VS Plan Recap unpivoted
# ──────────────────────────────────────────────────────────────
def _read_recap_full(filepath: Path) -> tuple[Path, pd.DataFrame | None]:
    with warnings.catch_warnings():
        warnings.simplefilter("ignore")
        try:
            wb_dict = pd.read_excel(
                filepath, sheet_name=None, header=None, engine="openpyxl"
            )
        except Exception as e:
            log(f"   -> ERREUR lecture {filepath.name} : {e}")
            return filepath, None

    recap_key = next((k for k in wb_dict if k.strip().lower() == "recap"), None)
    if recap_key is None:
        log(f"   -> ATTENTION : feuille 'Recap' absente dans {filepath.name}")
        return filepath, None

    return filepath, wb_dict[recap_key]


def _normalize_recap(df_raw: pd.DataFrame, bu_label: str) -> pd.DataFrame:
    if df_raw is None or df_raw.empty:
        return pd.DataFrame()

    records = []
    i = 0
    while i < len(df_raw):
        row = df_raw.iloc[i]

        if str(row.iloc[1]).strip() == "BU:" and str(row.iloc[2]).strip() == "Dep":
            date_cols: dict[int, datetime] = {}
            for c in range(3, 9):
                val = row.iloc[c]
                if isinstance(val, datetime):
                    date_cols[c] = val

            wk_raw    = str(row.iloc[9])
            wk_match  = re.search(r"\d+", wk_raw)
            week_num  = int(wk_match.group()) if wk_match else None
            week_date = max(date_cols.values()) if date_cols else None

            j = i + 1
            while j < len(df_raw):
                drow = df_raw.iloc[j]

                if str(drow.iloc[1]).strip() == "BU:" and str(drow.iloc[2]).strip() == "Dep":
                    break

                dept = str(drow.iloc[2]).strip()
                if not dept or dept.lower() in ("nan", "none", ""):
                    j += 1
                    continue

                for c, dt in date_cols.items():
                    val = clean_value(drow.iloc[c])
                    records.append({
                        "BU":             bu_label,
                        "Department":     dept,
                        "Date":           dt.date(),
                        "Efficiency_Pct": round(val * 100, 4),
                        "Type":           "Daily",
                        "WeekNumber":     week_num,
                        "Month":          dt.month,
                        "Year":           dt.year,
                    })

                if week_date is not None:
                    val_w = clean_value(drow.iloc[9])
                    records.append({
                        "BU":             bu_label,
                        "Department":     dept,
                        "Date":           week_date.date(),
                        "Efficiency_Pct": round(val_w * 100, 4),
                        "Type":           "Weekly",
                        "WeekNumber":     week_num,
                        "Month":          week_date.month,
                        "Year":           week_date.year,
                    })
                j += 1
            i = j
        else:
            i += 1

    return pd.DataFrame(records)


def build_delivery(all_files: list[Path]) -> pd.DataFrame:
    t0 = time.perf_counter()

    rows_bu1 = [RECAP_HEADER_ROW] + list(range(RECAP_BU1_START, RECAP_BU1_END + 1))
    rows_bu2 = [RECAP_HEADER_ROW, RECAP_BU2_EXTRA] + list(range(RECAP_BU2_START, RECAP_BU2_END + 1))

    parts: list[pd.DataFrame] = []
    for f in all_files:
        _, df_full = _read_recap_full(f)
        if df_full is None:
            continue

        idx_bu1 = [r - 1 for r in rows_bu1 if r - 1 < len(df_full)]
        idx_bu2 = [r - 1 for r in rows_bu2 if r - 1 < len(df_full)]

        df1 = _normalize_recap(df_full.iloc[idx_bu1].reset_index(drop=True), "BU1")
        df2 = _normalize_recap(df_full.iloc[idx_bu2].reset_index(drop=True), "BU2")

        if not df1.empty:
            parts.append(df1)
        if not df2.empty:
            parts.append(df2)

    log_step(f"Lecture {len(all_files)} fichier(s) Act VS Plan", t0)

    if not parts:
        log("   -> ATTENTION : aucune donnee Delivery extraite.")
        return pd.DataFrame()

    t1 = time.perf_counter()
    df_delivery = (
        pd.concat(parts, ignore_index=True)
        .sort_values(["BU", "Department", "Date", "Type"])
        .reset_index(drop=True)
    )

    df_delivery["Main_Department"] = df_delivery.apply(
        lambda row: map_delivery_department(row["BU"], row["Department"]), axis=1
    )
    df_delivery["Main_Department"] = (
        df_delivery["Main_Department"].fillna("Other").replace("", "Other")
    )

    daily    = (df_delivery["Type"] == "Daily").sum()
    weekly   = (df_delivery["Type"] == "Weekly").sum()
    unmapped = (df_delivery["Main_Department"] == "Other").sum()
    log(f"   -> Delivery : {len(df_delivery)} lignes (Daily={daily} | Weekly={weekly})")
    log(f"   -> Main_Department (Delivery) : "
        f"{df_delivery['Main_Department'].nunique()} groupes | {unmapped} ligne(s) 'Other'")
    log_step("Delivery normalise", t1)
    return df_delivery

# ──────────────────────────────────────────────────────────────
# ABSENTEEISM KPI  —  two sheets stacked in one output sheet
# ──────────────────────────────────────────────────────────────
def build_absenteeism_kpi(filepath: Path) -> tuple[pd.DataFrame, pd.DataFrame]:
    t0 = time.perf_counter()

    # ── Part 1 : Absents Employees ───────────────────────────────
    try:
        df_absents_raw = pd.read_excel(
            filepath,
            sheet_name="Absents Employees",
            engine="openpyxl",
        )
        df_absents_raw.columns = df_absents_raw.columns.str.strip()

        col_map = {c.strip().lower(): c for c in df_absents_raw.columns}
        selected = []
        for wanted in ABSENTS_COLS:
            matched = col_map.get(wanted.lower())
            if matched:
                selected.append(matched)
            else:
                log(f"   -> ATTENTION : colonne '{wanted}' absente dans 'Absents Employees'")

        df_absents = df_absents_raw[selected].copy()

        if "Date" in df_absents.columns:
            df_absents["Date"] = pd.to_datetime(df_absents["Date"], errors="coerce")

        df_absents = df_absents.dropna(how="all").reset_index(drop=True)
        log(f"   -> Absents Employees : {len(df_absents)} lignes | colonnes : {list(df_absents.columns)}")

    except Exception as e:
        log(f"   -> ERREUR lecture feuille 'Absents Employees' : {e}")
        df_absents = pd.DataFrame(columns=ABSENTS_COLS)

    # ── Part 2 : Absenteeism Rate — colonnes A & B, lignes 1 à 4 ─
    try:
        df_rate_raw = pd.read_excel(
            filepath,
            sheet_name="Absenteeism Rate",
            engine="openpyxl",
            header=None,     # toutes les lignes sont des données
            usecols="A:B",   # colonnes A et B uniquement
            nrows=4,         # lignes 1 à 4 exactement
        )

        # Ligne 0 = en-tête Excel ("", "Absenteeism Rate")
        # Lignes 1-3 = Site 1, Site 2, Total Site 1&2
        df_rate_raw.columns = ["Site", "Absenteeism_Rate"]

        # On garde uniquement les lignes de données (on saute la ligne d'en-tête Excel)
        df_rate = df_rate_raw.iloc[1:].reset_index(drop=True)

        # S'assurer que les valeurs sont numériques
        df_rate["Absenteeism_Rate"] = pd.to_numeric(
            df_rate["Absenteeism_Rate"], errors="coerce"
        )

        log(f"   -> Absenteeism Rate : {len(df_rate)} lignes | valeurs : {df_rate.to_dict('records')}")

    except Exception as e:
        log(f"   -> ERREUR lecture feuille 'Absenteeism Rate' : {e}")
        df_rate = pd.DataFrame(columns=["Site", "Absenteeism_Rate"])

    log_step("Absenteeism KPI charge", t0)
    return df_absents, df_rate


def write_absenteeism_kpi_sheet(ws, df_absents: pd.DataFrame, df_rate: pd.DataFrame) -> None:
    current_row = 1

    n_cols_absents = max(len(df_absents.columns), 6)

    # ── Section 1 : Absents Employees ───────────────────────────
    apply_row_header(ws, current_row, "◉  ABSENTS EMPLOYEES", n_cols_absents)
    current_row += 1

    absents_cols   = list(df_absents.columns)
    absents_widths = [14, 10, 22, 20, 12, 12]
    apply_inline_header(ws, current_row, absents_cols, absents_widths)
    current_row += 1

    for row_tuple in df_absents.itertuples(index=False):
        for c_idx, val in enumerate(row_tuple, 1):
            if hasattr(val, "date") and callable(val.date):
                val = val.date()
            ws.cell(row=current_row, column=c_idx, value=val)
        current_row += 1

    current_row += 1  # ligne vide séparatrice

    # ── Section 2 : Absenteeism Rate ────────────────────────────
    apply_row_header(ws, current_row, "◉  ABSENTEEISM RATE", n_cols_absents)
    current_row += 1

    # En-têtes correspondant exactement au tableau Excel source
    rate_cols   = ["Site", "Absenteeism Rate"]
    rate_widths = [22, 20]
    apply_inline_header(ws, current_row, rate_cols, rate_widths)
    current_row += 1

    # Écriture des lignes : Site 1 / Site 2 / Total Site 1&2
    for row_tuple in df_rate.itertuples(index=False):
        site = row_tuple[0]
        rate = row_tuple[1]

        ws.cell(row=current_row, column=1, value=site)

        # Valeur formatée en pourcentage → affiche "1.82%" et non "0.0182"
        rate_cell = ws.cell(row=current_row, column=2, value=rate)
        rate_cell.number_format = "0.00%"

        current_row += 1

    ws.freeze_panes = "A2"

    log(f"   -> Sheet 'Absenteeism KPI' : "
        f"{len(df_absents)} lignes Absents + {len(df_rate)} lignes Rate — "
        f"{current_row - 1} lignes totales.")

# ──────────────────────────────────────────────────────────────
# SCRAP KPI  —  SL-DB sheet, single flat table
# ──────────────────────────────────────────────────────────────
def build_scrap_kpi(filepath: Path) -> pd.DataFrame:
    """Read, clean, and return the Scrap KPI dataset from the SL-DB sheet.

    Cleaning rules applied (in order):
      1. BU "BU 1" → "BU1", "BU 2" → "BU2"  (strip + remove space)
      2. trans_date normalized to date-only    (no time component)
      3. Item Family: "vacuum Melt" → "Vacuum Melt"
      4. reason_code: uppercased
      5. wc nulls / blanks → "Unknown"
      6. DEP nulls / blanks → "Unknown"

    Negative qty_scrapped values are intentionally kept — they are
    reversal/correction entries that net out correctly in SUM() KPIs.

    Returns a DataFrame with exactly the 18 output columns listed below,
    sorted by BU / Date / DEP / WC, ready for write_df_to_sheet().
    """
    t0 = time.perf_counter()

    df = pd.read_excel(
        filepath,
        sheet_name="SL-DB",
        engine="openpyxl",
    )
    log(f"   -> {len(df)} lignes chargees depuis {filepath.name} (feuille SL-DB).")

    # ── 1. BU normalisation: "BU 1" → "BU1", "BU 2" → "BU2" ────
    df["BU"] = df["BU"].str.strip().str.replace(" ", "", regex=False)

    # ── 2. Date normalisation: keep date part only ───────────────
    df["trans_date"] = pd.to_datetime(df["trans_date"], errors="coerce").dt.normalize()

    # ── 3. Item Family casing ────────────────────────────────────
    df["Item Family"] = (
        df["Item Family"]
        .str.strip()
        .replace({"vacuum Melt": "Vacuum Melt"})
    )

    # ── 4. reason_code uppercasing (fixes "s22", "s93") ─────────
    df["reason_code"] = df["reason_code"].str.strip().str.upper()

    # ── 5. Work Centre nulls / blanks → "Unknown" ────────────────
    df["wc"] = df["wc"].fillna("Unknown").str.strip()
    df.loc[df["wc"] == "", "wc"] = "Unknown"

    # ── 6. DEP nulls / blanks → "Unknown" ────────────────────────
    df["DEP"] = df["DEP"].fillna("Unknown").str.strip()
    df.loc[df["DEP"] == "", "DEP"] = "Unknown"

    # ── Select and rename the 18 output columns ──────────────────
    df_scrap = df[[
        "BU",         "trans_date",  "Year",        "Week Num",
        "Month num",  "DEP",         "dep level",   "wc",
        "Type",       "Prod/NPI",    "item",        "Item Family",
        "job",        "type job",    "reason_code", "description",
        "qty_scrapped", "qty_released",
    ]].copy()

    df_scrap = df_scrap.rename(columns={
        "trans_date":    "Date",
        "Week Num":      "Week_Num",
        "Month num":     "Month_Num",
        "dep level":     "Dep_Level",
        "wc":            "WC",
        "Prod/NPI":      "Prod_NPI",
        "item":          "Item",
        "Item Family":   "Item_Family",
        "job":           "Job",
        "type job":      "Type_Job",
        "reason_code":   "Reason_Code",
        "description":   "Description",
        "qty_scrapped":  "Qty_Scrapped",
        "qty_released":  "Qty_Released",
    })

    df_scrap = df_scrap.sort_values(
        ["BU", "Date", "DEP", "WC"]
    ).reset_index(drop=True)

    # Diagnostic summary
    bu_counts = df_scrap["BU"].value_counts().to_dict()
    neg_count = (df_scrap["Qty_Scrapped"] < 0).sum()
    log(f"   -> Scrap KPI : {len(df_scrap)} lignes | BU={bu_counts} | "
        f"reversements (qty<0)={neg_count}")
    log_step("Scrap KPI charge", t0)

    del df
    gc.collect()
    return df_scrap
def write_df_to_sheet(ws, df: pd.DataFrame, col_widths: list[int]) -> None:
    for c_idx, col_name in enumerate(df.columns, 1):
        ws.cell(row=1, column=c_idx, value=col_name)
    for r_idx, row in enumerate(df.itertuples(index=False), 2):
        for c_idx, val in enumerate(row, 1):
            ws.cell(row=r_idx, column=c_idx, value=val)
    apply_header(ws, col_widths)
    log(f"   -> Sheet '{ws.title}' : {len(df)} lignes.")

# ──────────────────────────────────────────────────────────────
# MAIN OUTPUT WRITER
# ──────────────────────────────────────────────────────────────
def write_output(input_files: list[Path], absenteeism_file: Path, scrap_file: Path) -> None:
    t0 = time.perf_counter()
    log(f"Ecriture de {OUTPUT_FILE} ...")

    df_master            = build_master_data()
    df_delivery          = build_delivery(input_files)
    df_absents, df_rate  = build_absenteeism_kpi(absenteeism_file)
    df_scrap             = build_scrap_kpi(scrap_file)

    wb = Workbook()
    wb.remove(wb.active)

    # Sheet 1 : Master_Data
    ws_master = wb.create_sheet("Master_Data")
    write_df_to_sheet(
        ws_master, df_master,
        col_widths=[8, 20, 12, 14, 10, 14, 14, 8, 8, 18, 12, 30, 15],
    )

    # Sheet 2 : Delivery
    if not df_delivery.empty:
        ws_delivery = wb.create_sheet("Delivery")
        write_df_to_sheet(
            ws_delivery, df_delivery,
            col_widths=[8, 20, 14, 16, 10, 12, 8, 8, 18],
        )

    # Sheet 3 : Absenteeism KPI
    ws_absenteeism = wb.create_sheet("Absenteeism KPI")
    write_absenteeism_kpi_sheet(ws_absenteeism, df_absents, df_rate)

    # Sheet 4 : Scrap KPI
    # Column order matches the 18-column structure from build_scrap_kpi():
    #   BU | Date | Year | Week_Num | Month_Num | DEP | Dep_Level | WC |
    #   Type | Prod_NPI | Item | Item_Family | Job | Type_Job |
    #   Reason_Code | Description | Qty_Scrapped | Qty_Released
    ws_scrap = wb.create_sheet("Scrap KPI")
    write_df_to_sheet(
        ws_scrap, df_scrap,
        col_widths=[6, 12, 6, 10, 12, 12, 10, 10, 8, 16, 16, 14, 14, 10, 13, 30, 14, 14],
    )

    wb.save(OUTPUT_FILE)
    wb.close()
    log_step("Ecriture totale du fichier", t0)
    log(f"✓ {OUTPUT_FILE.name} pret !")

def archive_processed_files(files: list[Path], registry: dict) -> None:
    ARCHIVE_FOLDER.mkdir(parents=True, exist_ok=True)
    failed = []
    for f in files:
        if not f.exists():
            continue
        stamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        archived_name = f"{stamp}__{f.name}"
        archived_path = ARCHIVE_FOLDER / archived_name
        try:
            shutil.move(str(f), str(archived_path))
            mark_processed(archived_path, registry, archived_to=archived_path)
            log(f"   -> Archive : {f.name} -> {archived_path.name}")
        except Exception as e:
            failed.append(f"{f.name}: {e}")
    if failed:
        log(f"   -> Echec archivage : {failed}")

def check_files() -> None:
    resolve_earned_hours_file()

    missing = []

    if not EARNED_HOURS.exists():
        missing.append(str(EARNED_HOURS))

    if not glob_in_sources("Act VS Plan Daily*.xlsx"):
        missing.append("Act VS Plan Daily*.xlsx (aucun fichier trouve)")

    if not glob_in_sources("Absenteeism Rate*.xlsx"):
        missing.append("Absenteeism Rate*.xlsx (aucun fichier trouve)")

    # New Scrap validation
    try:
        find_scrap_file()
    except Exception:
        missing.append("Scrap file.xlsx (aucun fichier trouve)")

    if missing:
        msg = f"FICHIERS MANQUANTS : {missing}"
        logging.error(msg)
        raise FileNotFoundError(msg)

    ok, reason = validate_xlsx(EARNED_HOURS)
    if not ok:
        raise ValueError(
            f"Earned-Hours invalide — {reason}\n"
            f"Chemin : {EARNED_HOURS}\n"
            f"Taille : {EARNED_HOURS.stat().st_size} octets"
        )

    log("✓ Fichiers sources trouves et valides.")
# ──────────────────────────────────────────────────────────────
# MAIN
# ──────────────────────────────────────────────────────────────
if __name__ == "__main__":
    total_t0 = time.perf_counter()
    log("=" * 65)
    log(f"  DEMARRAGE ETL — {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
    log("=" * 65)

    try:
        check_files()
        registry = load_processed_registry()

        earned_file = resolve_earned_hours_file()
        delivery_files = find_all_act_vs_plan()
        absenteeism_file = find_absenteeism_file()
        scrap_file = find_scrap_file()

        selected_delivery = deduplicate_files(delivery_files, "Delivery", registry)
        if not selected_delivery:
            raise FileNotFoundError(
                "Aucun nouveau fichier 'Act VS Plan Daily*.xlsx' a traiter. "
                "Tous les fichiers detectes sont deja traites."
            )

        if is_already_processed(absenteeism_file, registry):
            raise FileNotFoundError(
                f"Le fichier Absenteeism '{absenteeism_file.name}' est deja traite. "
                "Ajoutez un nouveau fichier Absenteeism Rate."
            )

        if is_already_processed(earned_file, registry):
            raise FileNotFoundError(
                f"Le fichier Earned-Hours '{earned_file.name}' est deja traite. "
                "Ajoutez une nouvelle version avant relance."
            )

        if is_already_processed(scrap_file, registry):
            raise FileNotFoundError(
                f"Le fichier Scrap '{scrap_file.name}' est deja traite. "
                "Ajoutez une nouvelle version avant relance."
            )

        write_output(selected_delivery, absenteeism_file, scrap_file)

        processed_batch = [earned_file] + selected_delivery + [absenteeism_file, scrap_file]
        archive_processed_files(processed_batch, registry)
        save_processed_registry(registry)
        log(f"✓ Historique maj : {PROCESSED_FILES_DB}")
        log(f"✓ Archive fichiers : {ARCHIVE_FOLDER}")

        elapsed = time.perf_counter() - total_t0
        log(f"\n{'=' * 65}")
        log(f"  ETL TERMINE EN {elapsed:.1f}s — {datetime.now().strftime('%H:%M:%S')}")
        log(f"{'=' * 65}")

    except Exception as e:
        logging.error(f"ERREUR CRITIQUE : {e}", exc_info=True)
        print(f"\n[ERREUR] {e}")
        log("Fichiers source NON deplaces (erreur survenue).")
        log("=" * 65)
