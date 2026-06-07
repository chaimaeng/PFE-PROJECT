/**
 * driveService.js — Google Drive + Local File polling
 *
 * Prioritizes local 'master_dataset.xlsx' if it exists.
 * Otherwise, falls back to Google Drive polling if configured.
 * Updates in-memory cache and notifies Socket.io clients.
 */

require('dotenv').config();
const { google } = require('googleapis');
const path = require('path');
const fs = require('fs');
const cache = require('./dataCache');
const { parseXlsxBuffer, mergeKpiData } = require('./xlsxParser');

let io = null;

function readDatasetConfig() {
  try {
    const cfgPath = path.resolve(__dirname, '../../dataset.config.json');
    if (!fs.existsSync(cfgPath)) return {};
    return JSON.parse(fs.readFileSync(cfgPath, 'utf-8'));
  } catch {
    return {};
  }
}

function resolveLocalDatasetFile() {
  const cfg = readDatasetConfig();
  const candidates = [];

  if (process.env.MASTER_DATASET_FILE) {
    candidates.push(process.env.MASTER_DATASET_FILE);
  }
  if (cfg.masterDatasetFile) {
    candidates.push(cfg.masterDatasetFile);
  }
  candidates.push('./master_dataset.xlsx');

  for (const candidate of candidates) {
    const direct = path.isAbsolute(candidate) ? candidate : null;
    const resolved = [
      direct,
      path.resolve(__dirname, '..', candidate),
      path.resolve(__dirname, '../../', candidate),
    ].filter(Boolean);
    for (const abs of resolved) {
      if (fs.existsSync(abs)) return abs;
    }
  }
  return path.resolve(__dirname, '../../master_dataset.xlsx');
}

function setSocketServer(socketServer) {
  io = socketServer;
}

// ── Google Auth ─────────────────────────────────────────────────────────────
function getAuthClient() {
  const keyPath = path.resolve(process.env.GOOGLE_SERVICE_ACCOUNT_KEY || './service-account.json');
  if (!fs.existsSync(keyPath)) {
    return null;
  }
  const auth = new google.auth.GoogleAuth({
    keyFile: keyPath,
    scopes: ['https://www.googleapis.com/auth/drive.readonly'],
  });
  return auth;
}

async function listXlsxFiles(drive) {
  const folderId = process.env.DRIVE_FOLDER_ID;
  if (!folderId || folderId === 'your_google_drive_folder_id_here') return null;
  const res = await drive.files.list({
    q: `'${folderId}' in parents and mimeType='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' and trashed=false`,
    fields: 'files(id, name, modifiedTime)',
    orderBy: 'modifiedTime desc',
  });
  return res.data.files;
}

async function downloadFile(drive, fileId) {
  const res = await drive.files.get({ fileId, alt: 'media' }, { responseType: 'arraybuffer' });
  return Buffer.from(res.data);
}

// ── Local File Logic ────────────────────────────────────────────────────────
const LOCAL_FILE_PATH = resolveLocalDatasetFile();

async function pollLocalFile() {
  if (!fs.existsSync(LOCAL_FILE_PATH)) return false;

  try {
    const stats = fs.statSync(LOCAL_FILE_PATH);
    const lastModified = stats.mtime.toISOString();
    const previousMap = cache.getFileMap();
    const prev = previousMap['local-master'];

    if (prev && prev.modifiedTime === lastModified) return true;

    console.log(`[Local] Change detected: master_dataset.xlsx`);
    const buffer = fs.readFileSync(LOCAL_FILE_PATH);
    const result = parseXlsxBuffer(buffer, 'master_dataset.xlsx');
    
    cache.setKpiData(result);
    cache.setFileMap({ 'local-master': { name: 'master_dataset.xlsx', modifiedTime: lastModified } });

    console.log('[Local] Cache updated. Broadcasting refresh...');
    if (io) io.emit('data:refresh', { lastUpdated: cache.getLastUpdated() });
    return true;
  } catch (err) {
    console.error('[Local] Error:', err.message);
    return false;
  }
}

// ── Core Poll Logic ──────────────────────────────────────────────────────────
async function pollDriveFolder() {
  // 1. Try Local File first
  const localExists = await pollLocalFile();
  if (localExists) return;

  // 2. Fallback to Google Drive
  const auth = getAuthClient();
  if (!auth) {
    loadDemoData();
    return;
  }

  try {
    const drive = google.drive({ version: 'v3', auth });
    const files = await listXlsxFiles(drive);

    if (!files) {
      loadDemoData();
      return;
    }

    const previousMap = cache.getFileMap();
    const newMap = {};
    let changed = false;

    for (const file of files) {
      newMap[file.id] = { name: file.name, modifiedTime: file.modifiedTime };
      const prev = previousMap[file.id];
      if (!prev || prev.modifiedTime !== file.modifiedTime) changed = true;
    }

    if (!changed && Object.keys(previousMap).length === Object.keys(newMap).length) return;

    const parsed = [];
    for (const file of files) {
      console.log(`[Drive] Fetching: ${file.name}`);
      const buffer = await downloadFile(drive, file.id);
      parsed.push(parseXlsxBuffer(buffer, file.name));
    }

    cache.setKpiData(mergeKpiData(parsed));
    cache.setFileMap(newMap);
    if (io) io.emit('data:refresh', { lastUpdated: cache.getLastUpdated() });
  } catch (err) {
    console.error('[Drive] Error:', err.message);
  }
}

// ── Demo / Mock Data ─────────────────────────────────────────────────────────
function generateDemoRows(weeks = 12) {
  const rows = [];
  const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const monthNames = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  for (let w = 1; w <= weeks; w++) {
    const month = monthNames[Math.min(11, Math.floor((w - 1) / 4))];
    for (const day of days) {
      rows.push({
        week: w,
        day: day,
        month: month,
        laborHours: +(20 + Math.random() * 10).toFixed(1),
        bt: +(0.3 + Math.random() * 1.2).toFixed(1),
        delivery: +(0.8 + Math.random() * 0.2).toFixed(2),
        scrap: 0,
        absenteeism: 0,
      });
    }
  }
  return rows;
}

function loadDemoData() {
  // Clear existing if we want to force refresh with new fields
  // if (Object.keys(cache.getKpiData()).length > 0) return; 
  const departments = ['Wax', 'Shell', 'Foundry', 'Post Foundry', 'Machining'];
  const demo = {};
  for (const bu of ['BU1', 'BU2', 'Total']) {
    demo[bu] = {};
    for (const dept of departments) {
      demo[bu][dept] = generateDemoRows();
    }
  }
  cache.setKpiData(demo);
  console.log('[Service] Demo data loaded.');
}

function startPolling() {
  const interval = parseInt(process.env.POLL_INTERVAL_SECONDS || '60', 10) * 1000;
  pollDriveFolder();
  setInterval(pollDriveFolder, interval);
}

module.exports = { startPolling, setSocketServer, pollDriveFolder };
