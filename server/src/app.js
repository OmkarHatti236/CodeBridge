import 'dotenv/config';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';

import { config } from './config/index.js';
import { connectDB } from './config/database.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';
import { generalRateLimiter } from './middleware/rateLimiter.js';

// Routes
import authRoutes from './routes/auth.js';
import userRoutes from './routes/users.js';
import problemRoutes from './routes/problems.js';
import codeRoutes from './routes/code.js';
import debuggingRoutes from './routes/debugging.js';
import projectRoutes from './routes/projects.js';
import aiRoutes from './routes/ai.js';
import analyticsRoutes from './routes/analytics.js';
import adminRoutes from './routes/admin.js';

const app = express();

// ─── Security ───────────────────────────────────────────────
app.use(
  helmet({
    crossOriginEmbedderPolicy: false,
  })
);

// Allow any localhost port in dev (Vite may shift ports), restrict to CLIENT_URL in prod
const allowedOrigins =
  config.nodeEnv === 'production'
    ? [config.clientUrl]
    : [
        config.clientUrl,
        'http://localhost:5173',
        'http://localhost:5174',
        'http://localhost:5175',
        'http://localhost:3000',
      ];

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (e.g. Postman, curl, mobile apps)
      if (!origin) return callback(null, true);
      if (allowedOrigins.includes(origin)) return callback(null, true);
      callback(new Error(`CORS: origin '${origin}' is not allowed`));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);

// ─── Logging ────────────────────────────────────────────────
if (config.nodeEnv !== 'test') {
  app.use(morgan(config.nodeEnv === 'production' ? 'combined' : 'dev'));
}

// ─── Body parsing ────────────────────────────────────────────
app.use(express.json({ limit: '500kb' }));
app.use(express.urlencoded({ extended: true, limit: '500kb' }));
app.use(cookieParser());

// ─── General rate limiter ────────────────────────────────────
app.use(generalRateLimiter);

// ─── Health check ────────────────────────────────────────────
app.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    environment: config.nodeEnv,
    services: {
      judge0: Boolean(config.judge0.apiUrl && config.judge0.apiKey),
      openai: Boolean(config.openai.apiKey),
    },
  });
});

// ─── API Routes ──────────────────────────────────────────────
const API = '/api/v1';

app.use(`${API}/auth`, authRoutes);
app.use(`${API}/users`, userRoutes);
app.use(`${API}/problems`, problemRoutes);
app.use(`${API}/code`, codeRoutes);
app.use(`${API}/debugging`, debuggingRoutes);
app.use(`${API}/projects`, projectRoutes);
app.use(`${API}/ai`, aiRoutes);
app.use(`${API}/analytics`, analyticsRoutes);
app.use(`${API}/admin`, adminRoutes);

// ─── 404 and error handling ──────────────────────────────────
app.use(notFound);
app.use(errorHandler);

// ─── Start server ─────────────────────────────────────────────
const start = async () => {
  await connectDB();
  app.listen(config.port, () => {
    console.log(`🚀 CodeBridge API running on http://localhost:${config.port}`);
    console.log(`   Environment  : ${config.nodeEnv}`);
    console.log(`   Judge0       : ${config.judge0.apiUrl ? '✅ Configured' : '⚠️  Not configured'}`);
    console.log(`   OpenAI       : ${config.openai.apiKey ? '✅ Configured' : '⚠️  Not configured'}`);
  });
};

start();

export { app };
