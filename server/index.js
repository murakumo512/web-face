import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { connectDB, disconnectDB, getDBState } from './config/db.js';
import { createRateLimiter, securityHeadersMiddleware } from './utils/security.js';
import usersRouter from './routes/users.js';
import logsRouter from './routes/logs.js';
import summaryRouter from './routes/summary.js';
import siteConfigRouter from './routes/siteConfig.js';
import aiRouter from './routes/ai.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 5001;

app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(securityHeadersMiddleware);

const defaultAllowedOrigins = [
  'https://face.luhulima.my.id',
  'capacitor://localhost',
  'https://localhost',
  'http://localhost',
  'http://localhost:5173',
  'http://localhost:5001',
  'http://localhost:8080',
  'http://localhost:8090',
];
const envOrigins = (process.env.CORS_ORIGINS || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);
const allowedOrigins = new Set([...defaultAllowedOrigins, ...envOrigins]);

app.use(
  cors({
    origin(origin, callback) {
      // Allow same-origin / server-to-server / native mobile requests with no Origin header
      if (!origin || allowedOrigins.has(origin)) {
        return callback(null, true);
      }
      return callback(new Error('Origin tidak diizinkan oleh kebijakan CORS'));
    },
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);

app.use(express.json({ limit: '10mb' }));

// Global API rate limiter (generous enough for live camera polling, blocks flood attacks)
const apiLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 600,
  message: 'Terlalu banyak permintaan API dari IP Anda',
});
app.use('/api/', apiLimiter);

app.get('/api/health', (req, res) => {
  res.json({
    ok: true,
    db: getDBState(),
    timestamp: new Date().toISOString(),
  });
});

app.use('/api/users', usersRouter);
app.use('/api/logs', logsRouter);
app.use('/api/summary', summaryRouter);
app.use('/api/site-config', siteConfigRouter);
app.use('/api/ai', aiRouter);

// Serve built React app in production if available
const distDir = path.resolve(__dirname, '../client/dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

// Global error handler — never leak internal stack traces to clients
app.use((err, _req, res, _next) => {
  const status = err?.status || (err?.message?.includes('CORS') ? 403 : 500);
  if (status >= 500) {
    console.error('[API Error]', err);
  }
  res.status(status).json({
    error: status >= 500 ? 'Terjadi kesalahan internal server' : err.message,
  });
});

let server;

async function start() {
  await connectDB();
  server = app.listen(PORT, () => {
    console.log(`[API] Server running on http://localhost:${PORT}`);
  });
}

async function shutdown(signal) {
  console.log(`\n[Server] Received ${signal}, shutting down...`);
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await disconnectDB();
  process.exit(0);
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

start().catch((err) => {
  console.error('[Server] Fatal startup error:', err);
  process.exit(1);
});
