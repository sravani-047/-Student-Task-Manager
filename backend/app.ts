import cors from 'cors';
import express, { type Express } from 'express';
import mongoose from 'mongoose';
import { getDatabaseMode } from './config/db.ts';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.ts';
import dashboardRoutes from './routes/dashboardRoutes.ts';
import studyRoutes from './routes/studyRoutes.ts';
import subjectRoutes from './routes/subjectRoutes.ts';
import taskRoutes from './routes/taskRoutes.ts';

function buildAllowedOrigins(): Set<string> {
  const raw = process.env.CORS_ORIGIN || '';
  const list = raw
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);

  const origins = new Set<string>(list);
  if (process.env.APP_URL) {
    origins.add(process.env.APP_URL.trim().replace(/\/$/, ''));
  }
  if (process.env.NODE_ENV !== 'production') {
    origins.add('http://localhost:3000');
    origins.add('http://localhost:5173');
    origins.add('http://127.0.0.1:3000');
    origins.add('http://127.0.0.1:5173');
  }
  return origins;
}

export function createApiRouter(): express.Router {
  const api = express.Router();

  api.get('/health', (_req, res) => {
    const readyState = mongoose.connection.readyState;
    res.json({
      success: true,
      status: readyState === 1 ? 'ok' : 'connecting',
      database: readyState === 1 ? 'connected' : 'disconnected',
      mode: getDatabaseMode(),
    });
  });

  api.use('/', dashboardRoutes);
  api.use('/subjects', subjectRoutes);
  api.use('/tasks', taskRoutes);
  api.use('/study-sessions', studyRoutes);

  api.use(notFoundHandler);
  api.use(errorHandler);

  return api;
}

export function createApp(): Express {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  const allowedOrigins = buildAllowedOrigins();
  app.use(
    cors((req, callback) => {
      const origin = req.header('Origin');
      if (!origin) {
        callback(null, { origin: true });
        return;
      }
      const normalized = origin.replace(/\/$/, '');
      const forwardedHost = (req.header('x-forwarded-host') || req.header('host') || '')
        .split(',')[0]
        .trim();
      let isSameHost = false;
      if (forwardedHost) {
        try {
          isSameHost = new URL(normalized).host === forwardedHost;
        } catch {
          isSameHost = false;
        }
      }
      const allowed = isSameHost || allowedOrigins.has(normalized);
      callback(null, {
        origin: allowed,
        methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
        allowedHeaders: ['Content-Type', 'Accept'],
      });
    })
  );

  // Baseline security headers without blocking iframe preview embedding.
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.use(express.json({ limit: '100kb' }));
  app.use(express.urlencoded({ extended: false, limit: '100kb' }));

  app.use('/api', createApiRouter());

  return app;
}
