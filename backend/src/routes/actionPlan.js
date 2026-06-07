/**
 * routes/actionPlan.js — Action Plan CRUD API
 *
 * Persists action plans to a local JSON file (no DB required).
 * Structure: { "BU1/Wax": [{ id, issue, action, responsible, deadline, status }] }
 */

const express = require('express');
const router = express.Router();
const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('crypto');

const FILE_PATH = path.resolve(
  process.env.ACTION_PLANS_FILE || './action-plans.json'
);

function readFile() {
  if (!fs.existsSync(FILE_PATH)) return {};
  try {
    return JSON.parse(fs.readFileSync(FILE_PATH, 'utf-8'));
  } catch {
    return {};
  }
}

function writeFile(data) {
  fs.writeFileSync(FILE_PATH, JSON.stringify(data, null, 2), 'utf-8');
}

function makeKey(bu, dept) {
  return `${bu}/${decodeURIComponent(dept)}`;
}

// GET /api/action-plans/:bu/:dept
router.get('/:bu/:dept', (req, res) => {
  const store = readFile();
  const bu = req.params.bu;
  const dept = decodeURIComponent(req.params.dept);

  if (dept === 'All Departments') {
    const ALLOWED_DEPTS = [
      'Wax', 'Shell', 'Foundry', 'Post Foundry', 'Machining',
      'AF', 'BLEND', 'DEBURC', 'FI', 'FPI', 'FV-CST', 'FVI', 'GRITAL', 'HT1', 'HT2', 'HT3', 'STR', 'WELD', 'XRAY',
      'KNOCK', 'KOLENE', 'GRITSI', 'GG', 'CUTOFF',
      'AF-M', 'DEBURR', 'EDM1', 'EDM2', 'FI-M', 'FV-MAC', 'GRIND', 'GRIT-M', 'GUNDRI', 'MILL', 'TURN'
    ];
    let allItems = [];
    Object.keys(store).forEach(key => {
      if (key.startsWith(bu + '/')) {
        const itemDept = key.split('/')[1];
        if (itemDept !== 'All Departments' && ALLOWED_DEPTS.includes(itemDept)) {
           const mapped = store[key].map(i => ({ ...i, currentDept: itemDept }));
           allItems = allItems.concat(mapped);
        }
      }
    });
    // Optional: Add any items specifically saved under 'All Departments' bucket
    const genericKey = makeKey(bu, 'All Departments');
    if (store[genericKey]) {
      allItems = allItems.concat(store[genericKey].map(i => ({ ...i, currentDept: 'All Departments' })));
    }
    // Sort by newest
    allItems.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    return res.json(allItems);
  }

  const key = makeKey(bu, dept);
  res.json(store[key] || []);
});

// POST /api/action-plans/:bu/:dept — Create item
router.post('/:bu/:dept', (req, res) => {
  const store = readFile();
  const key = makeKey(req.params.bu, req.params.dept);
  if (!store[key]) store[key] = [];
  const item = {
    id: Math.random().toString(36).slice(2, 10),
    issue: req.body.issue || '',
    action: req.body.action || '',
    responsible: req.body.responsible || '',
    deadline: req.body.deadline || '',
    status: req.body.status || 'open',
    createdAt: new Date().toISOString(),
  };
  store[key].push(item);
  writeFile(store);
  res.status(201).json(item);
});

// PUT /api/action-plans/:bu/:dept/:id — Update item
router.put('/:bu/:dept/:id', (req, res) => {
  const store = readFile();
  const itemDept = req.body.currentDept || decodeURIComponent(req.params.dept);
  const key = makeKey(req.params.bu, itemDept);
  if (!store[key]) return res.status(404).json({ error: 'Not found' });
  const idx = store[key].findIndex((i) => i.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Item not found' });
  store[key][idx] = { ...store[key][idx], ...req.body, id: req.params.id };
  writeFile(store);
  res.json(store[key][idx]);
});

// DELETE /api/action-plans/:bu/:dept/:id — Delete item
router.delete('/:bu/:dept/:id', (req, res) => {
  const store = readFile();
  // To safely delete from 'All Departments' view, we can check all departments if itemDept isn't provided in URL.
  // We'll search for the item's key.
  const bu = req.params.bu;
  let targetKey = makeKey(bu, req.params.dept);
  
  if (decodeURIComponent(req.params.dept) === 'All Departments') {
    targetKey = Object.keys(store).find(k => k.startsWith(bu + '/') && store[k].some(i => i.id === req.params.id));
  }
  
  if (!targetKey || !store[targetKey]) return res.status(404).json({ error: 'Not found' });
  store[targetKey] = store[targetKey].filter((i) => i.id !== req.params.id);
  writeFile(store);
  res.status(204).send();
});

module.exports = router;
