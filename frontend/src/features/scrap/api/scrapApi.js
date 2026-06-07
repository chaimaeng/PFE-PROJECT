/**
 * Scrap KPI API Client
 * ====================
 * All HTTP calls for /api/scrap/*.
 * Uses native fetch. Swap for axios if your project uses it.
 * BASE_URL is read from env — no hardcoding.
 */

import { getApiBaseUrl } from "../../../utils/api";

function normalizeBase(url) {
  return url.replace(/\/+$/, "");
}

const BASE =
  `${normalizeBase(
    import.meta.env?.VITE_SCRAP_API_BASE_URL || getApiBaseUrl()
  )}/api/scrap`;

// ─────────────────────────────────────────────────────────────────────────────
// Query-string builder — converts ScrapFilters to URLSearchParams
// ─────────────────────────────────────────────────────────────────────────────

function buildParams(filters, extra) {
  const p = new URLSearchParams();

  const append = (key, val) => {
    if (val === undefined || val === null) return;
    if (Array.isArray(val)) {
      val.forEach((v) => p.append(key, String(v)));
    } else {
      p.append(key, String(val));
    }
  };

  append("date_from", filters.date_from);
  append("date_to", filters.date_to);
  append("grain", filters.grain ?? "monthly");
  append("bu", filters.bu);
  append("prod_npi", filters.prod_npi);
  append("wc", filters.wc);
  append("oper_num", filters.oper_num);
  append("item_family", filters.item_family);
  append("dep", filters.dep);
  append("reason_code", filters.reason_code);
  append("alloy_shell", filters.alloy_shell);

  if (extra) {
    Object.entries(extra).forEach(([k, v]) => append(k, v));
  }

  return p;
}

// ─────────────────────────────────────────────────────────────────────────────
// Fetch helper with typed error
// ─────────────────────────────────────────────────────────────────────────────

async function get(url) {
  const res = await fetch(url, {
    headers: { Accept: "application/json" },
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`Scrap API ${res.status}: ${body}`);
  }
  return res.json();
}

// ─────────────────────────────────────────────────────────────────────────────
// API functions
// ─────────────────────────────────────────────────────────────────────────────

export const scrapApi = {
  getKPIs(filters) {
    return get(`${BASE}/kpis?${buildParams(filters)}`);
  },

  getTrends(filters) {
    return get(`${BASE}/trends?${buildParams(filters)}`);
  },

  getTopDefects(filters, sortBy = "cost", limit = 10) {
    return get(
      `${BASE}/defects/top?${buildParams(filters, {
        sort_by: sortBy,
        limit,
      })}`
    );
  },

  getPareto(filters) {
    return get(`${BASE}/pareto?${buildParams(filters)}`);
  },

  getWorkcenters(filters, limit = 20) {
    return get(`${BASE}/workcenters?${buildParams(filters, { limit })}`);
  },

  getOperations(filters, limit = 20) {
    return get(`${BASE}/operations?${buildParams(filters, { limit })}`);
  },

  getConcentration(filters, dimension, limit = 20) {
    return get(
      `${BASE}/concentration?${buildParams(filters, { dimension, limit })}`
    );
  },

  getImprovement(filters) {
    return get(`${BASE}/improvement?${buildParams(filters)}`);
  },

  getDetail(filters, page = 1, pageSize = 50, sortCol = "event_date", sortDir = "desc") {
    return get(
      `${BASE}/detail?${buildParams(filters, {
        page,
        page_size: pageSize,
        sort_col: sortCol,
        sort_dir: sortDir,
      })}`
    );
  },

  getFilterOptions() {
    return get(`${BASE}/filters/options`);
  },
};
