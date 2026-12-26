import { and, eq } from 'drizzle-orm';
import type { FastifyReply, FastifyRequest } from 'fastify';
import type { UserRole } from '@condortv/shared';
import { db } from '../../db/index.js';
import { profiles, users } from '../../db/schema.js';
import { verifyAccessToken } from '../../utils/crypto.js';

export interface AuthUserContext {
  id: string;
  email: string;
  role: UserRole;
}

export interface ActiveProfileContext {
  id: string;
  userId: string;
  name: string;
  avatarKey: string;
}

declare module 'fastify' {
  interface FastifyRequest {
    authUser?: AuthUserContext;
    activeProfile?: ActiveProfileContext;
  }
}

export async function requireAuth(request: FastifyRequest, reply: FastifyReply): Promise<void> {
  const header = request.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    await reply.code(401).send({ error: 'Unauthorized', message: 'Missing bearer token' });
    return;
  }

  const token = header.slice('Bearer '.length).trim();
  if (!token) {
    await reply.code(401).send({ error: 'Unauthorized', message: 'Empty bearer token' });
    return;
  }

  let claims: { sub: string; role: UserRole };
  try {
    claims = await verifyAccessToken(token);
  } catch {
    await reply.code(401).send({ error: 'Unauthorized', message: 'Invalid or expired access token' });
    return;
  }

  const user = db.select().from(users).where(eq(users.id, claims.sub)).get();
  if (!user || !user.isActive) {
    await reply.code(401).send({ error: 'Unauthorized', message: 'Account inactive or not found' });
    return;
  }

  request.authUser = {
    id: user.id,
    email: user.email,
    role: user.role,
  };
}

export async function requireAdmin(request: FastifyRequest, reply: FastifyReply): Promise<void> {
  await requireAuth(request, reply);
  if (reply.sent) return;

  if (request.authUser?.role !== 'ADMIN') {
    await reply.code(403).send({ error: 'Forbidden', message: 'Admin privileges required' });
  }
}

export async function requireProfile(request: FastifyRequest, reply: FastifyReply): Promise<void> {
  await requireAuth(request, reply);
  if (reply.sent) return;

  const rawProfileId = request.headers['x-profile-id'];
  const profileId = Array.isArray(rawProfileId) ? rawProfileId[0] : rawProfileId;

  if (!profileId || !request.authUser) {
    await reply.code(400).send({ error: 'ProfileRequired', message: 'X-Profile-Id header required' });
    return;
  }

  const profile = db
    .select()
    .from(profiles)
    .where(and(eq(profiles.id, profileId), eq(profiles.userId, request.authUser.id)))
    .get();

  if (!profile) {
    await reply.code(404).send({ error: 'ProfileNotFound', message: 'Profile not found for user' });
    return;
  }

  request.activeProfile = {
    id: profile.id,
    userId: profile.userId,
    name: profile.name,
    avatarKey: profile.avatarKey,
  };
}

export function resolveOptionalProfileId(request: FastifyRequest): string | null {
  if (!request.authUser) return null;
  const rawProfileId = request.headers['x-profile-id'];
  const profileId = Array.isArray(rawProfileId) ? rawProfileId[0] : rawProfileId;
  if (!profileId) return null;

  const profile = db
    .select({ id: profiles.id })
    .from(profiles)
    .where(and(eq(profiles.id, profileId), eq(profiles.userId, request.authUser.id)))
    .get();

  return profile?.id ?? null;
}
