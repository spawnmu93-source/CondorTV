import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import cors from '@fastify/cors';
import Fastify from 'fastify';
import type { HealthResponse } from '@condortv/shared';
import { env } from './config/env.js';
import { checkDatabaseHealth } from './db/index.js';
import { adminRoutes } from './modules/admin/admin.routes.js';
import { authRoutes } from './modules/auth/auth.routes.js';
import { AppError } from './modules/auth/auth.service.js';
import { catalogRoutes } from './modules/catalog/catalog.routes.js';
import { memoryRoutes } from './modules/memory/memory.routes.js';
import { playbackRoutes } from './modules/playback/playback.routes.js';
import { profileRoutes } from './modules/profiles/profiles.routes.js';
import { requestsRoutes } from './modules/requests/requests.routes.js';
import { ratingsRoutes } from './modules/social/ratings.routes.js';

const execFileAsync = promisify(execFile);

let cachedFfmpegAvailable: boolean | null = null;

async function isFfprobeAvailable(): Promise<boolean> {
  if (cachedFfmpegAvailable !== null) {
    return cachedFfmpegAvailable;
  }
  try {
    await execFileAsync('ffprobe', ['-version'], { timeout: 3000 });
    cachedFfmpegAvailable = true;
  } catch {
    cachedFfmpegAvailable = false;
  }
  return cachedFfmpegAvailable;
}

export async function buildApp() {
  const app = Fastify({
    logger: {
      level: process.env.LOG_LEVEL ?? 'info',
    },
  });

  await app.register(cors, {
    origin: (origin, callback) => {
      if (!origin) {
        callback(null, true);
        return;
      }

      const normalized = origin.replace(/\/$/, '');
      if (env.corsOriginsList.includes(normalized)) {
        callback(null, true);
        return;
      }

      callback(new Error(`Origin not allowed by CORS: ${origin}`), false);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Profile-Id', 'Range'],
    exposedHeaders: ['Content-Range', 'Accept-Ranges', 'Content-Length'],
  });

  // Required for Chrome/Edge Private Network Access (public HTTPS Vercel -> private Tailscale IP)
  app.addHook('onSend', async (request, reply) => {
    if (request.headers['access-control-request-private-network'] === 'true') {
      reply.header('Access-Control-Allow-Private-Network', 'true');
    }
  });

  app.setErrorHandler((error, _request, reply) => {
    if (error instanceof AppError) {
      return reply.code(error.statusCode).send({
        error: error.code,
        message: error.message,
      });
    }

    app.log.error(error);
    return reply.code(500).send({
      error: 'InternalServerError',
      message: 'Ocurrió un error interno en el servidor',
    });
  });

  app.get('/api/health', async (): Promise<HealthResponse> => {
    const [ffmpegAvailable] = await Promise.all([isFfprobeAvailable()]);
    const dbStatus = checkDatabaseHealth();

    return {
      status: 'ok',
      service: 'condortv-api',
      version: '0.1.0',
      timestamp: new Date().toISOString(),
      uptimeSec: Math.floor(process.uptime()),
      database: dbStatus,
      environment: {
        nodeVersion: process.version,
        ffmpegAvailable,
      },
    };
  });

  await app.register(authRoutes);
  await app.register(profileRoutes);
  await app.register(adminRoutes);
  await app.register(catalogRoutes);
  await app.register(memoryRoutes);
  await app.register(playbackRoutes);
  await app.register(ratingsRoutes);
  await app.register(requestsRoutes);

  return app;
}
