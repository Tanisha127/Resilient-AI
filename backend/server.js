/**
 * ResilientAI Backend Server
 * Express + MongoDB + WebSocket for real-time updates
 */
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const http = require('http');
const WebSocket = require('ws');
const mongoose = require('mongoose');
const path = require('path');
const fs = require('fs');

const app = express();
const server = http.createServer(app);

// ─── WebSocket Setup ──────────────────────────────────────────────────────────
const wss = new WebSocket.Server({ server });
const clients = new Set();

wss.on('connection', (ws) => {
  clients.add(ws);
  console.log(`[WS] Client connected. Total: ${clients.size}`);
  ws.send(JSON.stringify({ type: 'CONNECTED', message: 'ResilientAI WebSocket ready' }));
  ws.on('close', () => {
    clients.delete(ws);
    console.log(`[WS] Client disconnected. Total: ${clients.size}`);
  });
});

function broadcast(data) {
  const msg = JSON.stringify(data);
  clients.forEach((client) => {
    if (client.readyState === WebSocket.OPEN) client.send(msg);
  });
}
global.broadcast = broadcast;

// ─── Middleware ───────────────────────────────────────────────────────────────
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });

// ─── MongoDB ──────────────────────────────────────────────────────────────────
const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/resilientai';
mongoose.connect(MONGO_URI)
  .then(() => console.log('[DB] MongoDB connected'))
  .catch((err) => console.warn('[DB] MongoDB not available - mock mode:', err.message));

// ─── Routes ───────────────────────────────────────────────────────────────────
app.use('/api/orders', require('./routes/orders'));
app.use('/api/demand', require('./routes/demand'));
app.use('/api/routes', require('./routes/routeOptimization'));
app.use('/api/simulate', require('./routes/simulate'));
app.use('/api/alerts', require('./routes/alerts'));
app.use('/api/eta', require('./routes/eta'));

app.get('/api/health', (req, res) => {
  res.json({ status: 'healthy', timestamp: new Date().toISOString(), wsClients: clients.size });
});

// ─── Start ────────────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 5001;
server.listen(PORT, () => {
  console.log(`[SERVER] ResilientAI running on http://localhost:${PORT}`);
});
