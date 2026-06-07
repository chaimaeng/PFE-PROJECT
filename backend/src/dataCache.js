/**
 * dataCache.js — In-memory store for parsed KPI data
 */

let kpiData = {};
let lastUpdated = null;
let fileMap = {}; // { fileId: { name, modifiedTime } }

function getKpiData() {
  return kpiData;
}

function setKpiData(data) {
  kpiData = data;
  lastUpdated = new Date().toISOString();
}

function getLastUpdated() {
  return lastUpdated;
}

function getFileMap() {
  return fileMap;
}

function setFileMap(map) {
  fileMap = map;
}

module.exports = { getKpiData, setKpiData, getLastUpdated, getFileMap, setFileMap };
