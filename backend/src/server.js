import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { db, initDatabase } from './database/db.js';
import authRoutes from './routes/authRoutes.js';
import memberRoutes from './routes/memberRoutes.js';
import restaurantRoutes from './routes/restaurantRoutes.js';
import sessionRoutes from './routes/sessionRoutes.js';
import orderRoutes from './routes/orderRoutes.js';
import settingsRoutes from './routes/settingsRoutes.js';
import { authenticate } from './middlewares/authMiddleware.js';
import { errorHandler } from './middlewares/errorHandler.js';
import { initWebSocketServer, closeWebSocketServer } from './utils/realtime.js';

dotenv.config();

if (
  process.env.NODE_ENV === 'production' &&
  (!process.env.JWT_SECRET || process.env.JWT_SECRET.includes('change-this'))
) {
  console.warn('WARNING: Set a strong JWT_SECRET in backend/.env before deploying to production!');
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.set('trust proxy', 1);
const PORT = process.env.PORT || 5000;

// Initialize Database & tables automatically on startup
initDatabase();

// Middlewares
app.use(
  cors({
    origin: process.env.FRONTEND_URL || true,
    credentials: true,
  })
);
app.use(express.json());
app.use(authenticate);

// Request logging in development
if (process.env.NODE_ENV !== 'production') {
  app.use((req, res, next) => {
    console.log(`[${req.method}] ${req.url}`);
    next();
  });
}

// Health check endpoint with SQLite connectivity verification
app.get('/api/health', (req, res) => {
  try {
    const check = db.prepare('SELECT 1 as ok').get();
    res.json({
      status: check?.ok === 1 ? 'ok' : 'degraded',
      database: 'connected',
      uptime_seconds: Math.round(process.uptime()),
      time: new Date().toISOString(),
    });
  } catch (err) {
    res.status(503).json({
      status: 'error',
      database: 'disconnected',
      error: err.message,
      time: new Date().toISOString(),
    });
  }
});

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/members', memberRoutes);
app.use('/api/restaurants', restaurantRoutes);
app.use('/api/sessions', sessionRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/settings', settingsRoutes);

// 404 handler for unknown API routes
app.use('/api', (req, res) => {
  res.status(404).json({ success: false, error: `Route ${req.originalUrl} not found` });
});

// Serve built frontend static bundle in production / Docker when present
const frontendDistDir =
  process.env.FRONTEND_DIST_PATH || path.resolve(__dirname, '../../frontend/dist');

if (fs.existsSync(frontendDistDir)) {
  app.use(express.static(frontendDistDir));
  app.get('*', (req, res) => {
    res.sendFile(path.join(frontendDistDir, 'index.html'));
  });
} else {
  app.use((req, res) => {
    res.status(404).json({ success: false, error: `Route ${req.originalUrl} not found` });
  });
}

// Central error handling middleware
app.use(errorHandler);

const httpServer = http.createServer(app);
initWebSocketServer(httpServer);

httpServer.listen(PORT, '0.0.0.0', () => {
  console.log(`Breakfast Tracker Backend + WebSocket running on http://127.0.0.1:${PORT}`);
});

const shutdown = () => {
  closeWebSocketServer();
  httpServer.close(() => process.exit(0));
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
