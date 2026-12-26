import type { FastifyInstance } from 'fastify';
import {
  LoginRequestSchema,
  RefreshTokenRequestSchema,
  RegisterWithInviteRequestSchema,
  SetupAdminRequestSchema,
} from '@condortv/shared';
import { parseOrThrow } from '../../utils/validation.js';
import { requireAuth } from './auth.middleware.js';
import {
  getAuthMe,
  getAuthStatus,
  loginUser,
  registerWithInvite,
  revokeRefreshToken,
  rotateRefreshToken,
  setupFirstAdmin,
} from './auth.service.js';

export async function authRoutes(app: FastifyInstance): Promise<void> {
  app.get('/api/auth/status', async () => {
    return getAuthStatus();
  });

  app.post('/api/auth/setup', async (request, reply) => {
    const body = parseOrThrow(SetupAdminRequestSchema, request.body);
    const result = await setupFirstAdmin(body);
    return reply.code(201).send(result);
  });

  app.post('/api/auth/register', async (request, reply) => {
    const body = parseOrThrow(RegisterWithInviteRequestSchema, request.body);
    const result = await registerWithInvite(body);
    return reply.code(201).send(result);
  });

  app.post('/api/auth/login', async (request) => {
    const body = parseOrThrow(LoginRequestSchema, request.body);
    return loginUser(body);
  });

  app.post('/api/auth/refresh', async (request) => {
    const body = parseOrThrow(RefreshTokenRequestSchema, request.body);
    return rotateRefreshToken(body.refreshToken);
  });

  app.post('/api/auth/logout', async (request) => {
    const body = parseOrThrow(RefreshTokenRequestSchema, request.body);
    revokeRefreshToken(body.refreshToken);
    return { ok: true };
  });

  app.get('/api/auth/me', { preHandler: requireAuth }, async (request) => {
    return getAuthMe(request.authUser!.id);
  });
}
