import crypto from 'node:crypto';
import { desc, eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import {
  AdminUserUpdateRequestSchema,
  CreateInvitationRequestSchema,
  type InvitationDto,
} from '@condortv/shared';
import { db } from '../../db/index.js';
import { invitations, refreshTokens, users } from '../../db/schema.js';
import { generateInviteCode, normalizeInviteCode, sha256Hex } from '../../utils/crypto.js';
import { parseOrThrow } from '../../utils/validation.js';
import { requireAdmin } from '../auth/auth.middleware.js';
import { AppError, toUserDto } from '../auth/auth.service.js';

export async function adminRoutes(app: FastifyInstance): Promise<void> {
  app.addHook('preHandler', requireAdmin);

  app.get('/api/admin/invitations', async () => {
    const rows = db.select().from(invitations).orderBy(desc(invitations.createdAt)).all();
    const allUsers = db.select({ id: users.id, email: users.email }).from(users).all();
    const emailById = new Map(allUsers.map((u) => [u.id, u.email]));

    const result: InvitationDto[] = rows.map((row) => ({
      id: row.id,
      codeHint: row.codeHint,
      expiresAt: row.expiresAt,
      usedAt: row.usedAt,
      usedByEmail: row.usedByUserId ? (emailById.get(row.usedByUserId) ?? null) : null,
      createdAt: row.createdAt,
    }));

    return { invitations: result };
  });

  app.post('/api/admin/invitations', async (request, reply) => {
    const body = parseOrThrow(CreateInvitationRequestSchema, request.body ?? {});
    const code = generateInviteCode();
    const codeHash = sha256Hex(normalizeInviteCode(code));
    const codeHint = code.slice(-4);
    const id = crypto.randomUUID();
    const expiresAt = new Date(Date.now() + body.expiresInHours * 60 * 60 * 1000).toISOString();

    db.insert(invitations)
      .values({
        id,
        codeHash,
        codeHint,
        createdByUserId: request.authUser!.id,
        expiresAt,
      })
      .run();

    const created = db.select().from(invitations).where(eq(invitations.id, id)).get()!;
    const dto: InvitationDto = {
      id: created.id,
      codeHint: created.codeHint,
      expiresAt: created.expiresAt,
      usedAt: created.usedAt,
      usedByEmail: null,
      createdAt: created.createdAt,
    };

    return reply.code(201).send({ invitation: dto, code });
  });

  app.delete<{ Params: { id: string } }>('/api/admin/invitations/:id', async (request) => {
    const existing = db
      .select()
      .from(invitations)
      .where(eq(invitations.id, request.params.id))
      .get();

    if (!existing) {
      throw new AppError(404, 'InvitationNotFound', 'Invitación no encontrada');
    }

    db.delete(invitations).where(eq(invitations.id, existing.id)).run();
    return { ok: true };
  });

  app.get('/api/admin/users', async () => {
    const rows = db.select().from(users).orderBy(desc(users.createdAt)).all();
    return { users: rows.map(toUserDto) };
  });

  app.patch<{ Params: { id: string } }>('/api/admin/users/:id', async (request) => {
    const body = parseOrThrow(AdminUserUpdateRequestSchema, request.body);
    const target = db.select().from(users).where(eq(users.id, request.params.id)).get();

    if (!target) {
      throw new AppError(404, 'UserNotFound', 'Usuario no encontrado');
    }

    if (target.id === request.authUser!.id && body.isActive === false) {
      throw new AppError(400, 'CannotDisableSelf', 'No podés deshabilitar tu propia cuenta');
    }

    if (body.isActive !== undefined) {
      db.update(users).set({ isActive: body.isActive }).where(eq(users.id, target.id)).run();
      if (!body.isActive) {
        db.update(refreshTokens)
          .set({ revokedAt: new Date().toISOString() })
          .where(eq(refreshTokens.userId, target.id))
          .run();
      }
    }

    const updated = db.select().from(users).where(eq(users.id, target.id)).get()!;
    return { user: toUserDto(updated) };
  });
}
