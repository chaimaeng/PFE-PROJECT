/**
 * routes/kpi.js — KPI data API endpoints
 */

const express = require('express');
const router = express.Router();
const cache = require('../dataCache');

// GET /api/kpi — Return all data
router.get('/', (req, res) => {
  res.json({
    data: cache.getKpiData(),
    lastUpdated: cache.getLastUpdated(),
  });
});

// GET /api/kpi/meta — Available BUs and departments
router.get('/meta', (req, res) => {
  const data = cache.getKpiData();
  const meta = {};
  for (const [bu, depts] of Object.entries(data)) {
    meta[bu] = Object.keys(depts);
  }
  res.json({ meta, lastUpdated: cache.getLastUpdated() });
});

// GET /api/kpi/:bu — Single BU
router.get('/:bu', (req, res) => {
  const data = cache.getKpiData();
  const buData = data[req.params.bu];
  if (!buData) {
    return res.status(404).json({ error: `BU '${req.params.bu}' not found` });
  }
  res.json({ bu: req.params.bu, data: buData, lastUpdated: cache.getLastUpdated() });
});

// GET /api/kpi/:bu/:dept — Single department
router.get('/:bu/:dept', (req, res) => {
  const data = cache.getKpiData();
  const buData = data[req.params.bu];
  if (!buData) {
    return res.status(404).json({ error: `BU '${req.params.bu}' not found` });
  }
  const dept = decodeURIComponent(req.params.dept);
  const deptData = buData[dept];
  if (!deptData) {
    return res.status(404).json({ error: `Department '${dept}' not found` });
  }
  res.json({
    bu: req.params.bu,
    department: dept,
    data: deptData,
    lastUpdated: cache.getLastUpdated(),
  });
});

module.exports = router;
