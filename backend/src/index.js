require('dotenv').config();
const express = require('express');
const http = require('http');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const morgan = require('morgan');
const path = require('path');
const { Server } = require('socket.io');

const authRoutes       = require('./routes/auth');
const reportRoutes     = require('./routes/reports');
const authorityRoutes  = require('./routes/authorities');
const dashboardRoutes  = require('./routes/dashboard');
const { socketAuth }   = require('./middleware/auth');

const app    = express();
const server = http.createServer(app);

// ── Socket.IO ──────────────────────────────────────────────
const io = new Server(server, {
  cors: {
    origin: process.env.FRONTEND_URL || 'http://localhost:5173',
    methods: ['GET', 'POST'],
  },
});

// Make io available in req
app.use((req, _res, next) => { req.io = io; next(); });

io.use(socketAuth);
io.on('connection', (socket) => {
  const { userId, role, authorityId } = socket.user || {};
  console.log(`[Socket] connected: ${userId} (${role})`);

  // Join room by user ID (for personal notifications)
  socket.join(`user:${userId}`);

  // Authority staff join their authority room
  if (role === 'authority' && authorityId) {
    socket.join(`authority:${authorityId}`);
  }

  socket.on('disconnect', () => {
    console.log(`[Socket] disconnected: ${userId}`);
  });
});

// ── Security & Middleware ──────────────────────────────────
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:5173',
  credentials: true,
}));
app.use(compression());
app.use(morgan('dev'));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Serve uploaded files statically
app.use('/uploads', express.static(path.join(__dirname, '..', 'uploads')));

// ── Routes ─────────────────────────────────────────────────
app.use('/api/auth',        authRoutes);
app.use('/api/reports',     reportRoutes);
app.use('/api/authorities', authorityRoutes);
app.use('/api/dashboard',   dashboardRoutes);

app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    service: 'CivicLens API v1.0',
  });
});

// ── 404 & Error handlers ──────────────────────────────────
app.use((_req, res) => res.status(404).json({ error: 'Not found' }));

app.use((err, _req, res, _next) => {
  console.error('[Error]', err);
  const status = err.status || 500;
  res.status(status).json({
    error: err.message || 'Internal server error',
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
  });
});

// ── Start ──────────────────────────────────────────────────
const PORT = process.env.PORT || 3001;
server.listen(PORT, () => {
  console.log(`\n🚦 CivicLens API running on http://localhost:${PORT}`);
  console.log(`   NODE_ENV: ${process.env.NODE_ENV}`);
  console.log(`   DB:       ${process.env.DATABASE_URL?.replace(/:([^:@]+)@/, ':****@')}\n`);
});

module.exports = { app, io };
