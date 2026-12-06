import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import { env } from './config/env.ts';
import { apiRouter } from './routes/apiRoutes.ts';

const DEFAULT_ALLOWED_ORIGINS = [
  'http://localhost:3000',
  'http://localhost:5173',
  'http://localhost:8080',
  'http://127.0.0.1:3000',
  'http://127.0.0.1:5173',
  'http://127.0.0.1:8080',
  'https://ais-dev-g3s4el5adqsimbkhpcm7q2-803869697324.asia-southeast1.run.app',
  'https://ais-pre-g3s4el5adqsimbkhpcm7q2-803869697324.asia-southeast1.run.app',
];

function buildAllowedOrigins(): Set<string> {
  const allowed = new Set<string>(DEFAULT_ALLOWED_ORIGINS);
  const appUrl = process.env.APP_URL?.trim().replace(/\/$/, '');
  if (appUrl) {
    allowed.add(appUrl);
    // Allow both Development (ais-dev-*) and Shared (ais-pre-*) Cloud Run preview origins
    if (appUrl.includes('://ais-dev-')) {
      allowed.add(appUrl.replace('://ais-dev-', '://ais-pre-'));
    } else if (appUrl.includes('://ais-pre-')) {
      allowed.add(appUrl.replace('://ais-pre-', '://ais-dev-'));
    }
  }
  if (env.corsOrigin) {
    for (const item of env.corsOrigin.split(',')) {
      const trimmed = item.trim().replace(/\/$/, '');
      if (trimmed) allowed.add(trimmed);
    }
  }
  return allowed;
}

export function createExpressApp() {
  const app = express();
  app.set('trust proxy', true);

  const configuredOrigins = buildAllowedOrigins();

  app.use((req, res, next) => {
    const requestOrigin = req.headers.origin?.replace(/\/$/, '');
    const forwardedHost = (req.get('x-forwarded-host') || '').split(',')[0]?.trim();
    const host = forwardedHost || req.get('host');
    const isSameHost = Boolean(
      host &&
        requestOrigin &&
        (requestOrigin === `https://${host}` || requestOrigin === `http://${host}`)
    );

    const isAllowed =
      !requestOrigin ||
      isSameHost ||
      configuredOrigins.has(requestOrigin);

    if (!isAllowed) {
      res.status(403).json({ error: 'Origin not allowed by CORS policy.' });
      return;
    }

    cors({
      origin: requestOrigin || false,
      credentials: false,
      methods: ['GET', 'HEAD', 'PUT', 'PATCH', 'POST', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'Idempotency-Key'],
      optionsSuccessStatus: 204,
    })(req, res, next);
  });

  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true }));

  app.use('/api', apiRouter);

  // Centralized error handler (including Multer upload, Mongoose, and database timeout errors)
  app.use((err: Error & { name?: string; code?: string | number }, _req: Request, res: Response, _next: NextFunction) => {
    if (res.headersSent) return;

    const msg = err?.message || 'An unexpected server error occurred.';
    let statusCode = 500;

    if (msg.includes('5MB') || msg.includes('PDF')) {
      statusCode = 400;
    } else if (err?.name === 'CastError' || err?.name === 'ValidationError') {
      statusCode = 400;
    } else if (
      err?.name === 'MongoServerSelectionError' ||
      err?.name === 'MongoNetworkTimeoutError' ||
      msg.toLowerCase().includes('timed out')
    ) {
      statusCode = 503;
    }

    if (statusCode >= 500) {
      console.error(`[Sahulat API Error ${statusCode}]`, err);
    }

    res.status(statusCode).json({
      error: msg,
    });
  });

  return app;
}
