/**
 * server.js — Express + Socket.io entry point
 */

require('dotenv').config();
const express = require('express');
const http = require('http');
const cors = require('cors');
const { Server } = require('socket.io');
const path = require('path');

const kpiRoutes = require('./routes/kpi');
const actionPlanRoutes = require('./routes/actionPlan');
const driveService = require('./driveService');

const app = express();
const server = http.createServer(app);

// ── Socket.io ────────────────────────────────────────────────────────────────
const io = new Server(server, {
  cors: {
    origin: process.env.FRONTEND_URL || 'http://localhost:5173',
    methods: ['GET', 'POST'],
  },
});

driveService.setSocketServer(io);

io.on('connection', (socket) => {
  console.log('[Socket.io] Client connected:', socket.id);
  socket.on('disconnect', () => {
    console.log('[Socket.io] Client disconnected:', socket.id);
  });
});

// ── Middleware ───────────────────────────────────────────────────────────────
app.use(cors({ origin: process.env.FRONTEND_URL || 'http://localhost:5173' }));
app.use(express.json());

// ── Routes ───────────────────────────────────────────────────────────────────
app.use('/api/kpi', kpiRoutes);
app.use('/api/action-plans', actionPlanRoutes);

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// ── Manual refresh endpoint ──────────────────────────────────────────────────
app.post('/api/refresh', async (req, res) => {
  try {
    await driveService.pollDriveFolder();
    res.json({ success: true, message: 'Data refreshed' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── Start server ─────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 4000;
server.listen(PORT, () => {
  console.log(`\n🚀 KPI Dashboard Backend running on http://localhost:${PORT}`);
  console.log(`   API:      http://localhost:${PORT}/api/kpi`);
  console.log(`   Health:   http://localhost:${PORT}/api/health\n`);
  driveService.startPolling();
});
