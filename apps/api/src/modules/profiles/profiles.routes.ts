import crypto from 'node:crypto';
import { and, count, eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import {
  CreateProfileRequestSchema,
  UpdateProfileRequestSchema,
  VerifyProfilePinRequestSchema,
} from '@condortv/shared';
import { db } from '../../db/index.js';
import { profiles } from '../../db/schema.js';
import { hashSecret, verifySecret } from '../../utils/crypto.js';
import { parseOrThrow } from '../../utils/validation.js';
import { requireAuth } from '../auth/auth.middleware.js';
import { AppError, toProfileDto } from '../auth/auth.service.js';

const MAX_PROFILES_PER_ACCOUNT = 5;

export async function profileRoutes(app: FastifyInstance): Promise<void> {
  app.addHook('preHandler', requireAuth);

  app.get('/api/profiles', async (request) => {
    const rows = db
      .select()
      .from(profiles)
      .where(eq(profiles.userId, request.authUser!.id))
      .all();
    return { profiles: rows.map(toProfileDto) };
  });

  app.post('/api/profiles', async (request, reply) => {
    const body = parseOrThrow(CreateProfileRequestSchema, request.body);
    const userId = request.authUser!.id;

    const existing = db
      .select({ total: count() })
      .from(profiles)
      .where(eq(profiles.userId, userId))
      .get();

    if ((existing?.total ?? 0) >= MAX_PROFILES_PER_ACCOUNT) {
      throw new AppError(
        400,
        'ProfileLimitReached',
        `Máximo ${MAX_PROFILES_PER_ACCOUNT} perfiles por cuenta`,
      );
    }

    const pinHash = body.pin ? await hashSecret(body.pin) : null;
    const id = crypto.randomUUID();

    db.insert(profiles)
      .values({
        id,
        userId,
        name: body.name,
        avatarKey: body.avatarKey,
        pinHash,
      })
      .run();

    const created = db.select().from(profiles).where(eq(profiles.id, id)).get()!;
    return reply.code(201).send({ profile: toProfileDto(created) });
  });

  app.patch<{ Params: { id: string } }>('/api/profiles/:id', async (request) => {
    const body = parseOrThrow(UpdateProfileRequestSchema, request.body);
    const userId = request.authUser!.id;

    const profile = db
      .select()
      .from(profiles)
      .where(and(eq(profiles.id, request.params.id), eq(profiles.userId, userId)))
      .get();

    if (!profile) {
      throw new AppError(404, 'ProfileNotFound', 'Perfil no encontrado');
    }

    const updates: Partial<typeof profiles.$inferInsert> = {};
    if (body.name !== undefined) updates.name = body.name;
    if (body.avatarKey !== undefined) updates.avatarKey = body.avatarKey;
    if (body.pin !== undefined) {
      updates.pinHash = body.pin === null ? null : await hashSecret(body.pin);
    }

    if (Object.keys(updates).length > 0) {
      db.update(profiles)
        .set(updates)
        .where(and(eq(profiles.id, profile.id), eq(profiles.userId, userId)))
        .run();
    }

    const updated = db.select().from(profiles).where(eq(profiles.id, profile.id)).get()!;
    return { profile: toProfileDto(updated) };
  });

  app.delete<{ Params: { id: string } }>('/api/profiles/:id', async (request) => {
    const userId = request.authUser!.id;
    const allProfiles = db.select().from(profiles).where(eq(profiles.userId, userId)).all();

    const target = allProfiles.find((p) => p.id === request.params.id);
    if (!target) {
      throw new AppError(404, 'ProfileNotFound', 'Perfil no encontrado');
    }

    if (allProfiles.length <= 1) {
      throw new AppError(400, 'LastProfile', 'Debés conservar al menos un perfil en la cuenta');
    }

    db.delete(profiles)
      .where(and(eq(profiles.id, target.id), eq(profiles.userId, userId)))
      .run();

    return { ok: true };
  });

  app.post<{ Params: { id: string } }>('/api/profiles/:id/verify-pin', async (request) => {
    const body = parseOrThrow(VerifyProfilePinRequestSchema, request.body);
    const userId = request.authUser!.id;

    const profile = db
      .select()
      .from(profiles)
      .where(and(eq(profiles.id, request.params.id), eq(profiles.userId, userId)))
      .get();

    if (!profile) {
      throw new AppError(404, 'ProfileNotFound', 'Perfil no encontrado');
    }

    if (!profile.pinHash) {
      return { valid: true };
    }

    const valid = await verifySecret(body.pin, profile.pinHash);
    if (!valid) {
      throw new AppError(401, 'InvalidPin', 'PIN incorrecto');
    }

    return { valid: true };
  });
}
