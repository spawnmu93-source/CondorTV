import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { desc, eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import {
  AdminUpdateMediaRequestSchema,
  AdminUserUpdateRequestSchema,
  CreateInvitationRequestSchema,
  CreateLibraryRootRequestSchema,
  RematchTitleRequestSchema,
  UpdateLibraryRootRequestSchema,
  type InvitationDto,
} from '@condortv/shared';
import { db } from '../../db/index.js';
import { invitations, libraryRoots, refreshTokens, users } from '../../db/schema.js';
import { generateInviteCode, normalizeInviteCode, sha256Hex } from '../../utils/crypto.js';
import { parseOrThrow } from '../../utils/validation.js';
import { requireAdmin, resolveOptionalProfileId } from '../auth/auth.middleware.js';
import { AppError, toUserDto } from '../auth/auth.service.js';
import { getTitleDetail } from '../catalog/catalog.service.js';
import { adminUpdateMediaRequest } from '../requests/requests.service.js';
import {
  rematchTitleTmdb,
  scanLibraryRoots,
  toLibraryRootDto,
} from '../scanner/scanner.service.js';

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

  // ==========================================
  // Library Roots & Multi-Disk Scanner
  // ==========================================

  app.get('/api/admin/library-roots', async () => {
    const rows = db.select().from(libraryRoots).orderBy(desc(libraryRoots.createdAt)).all();
    return { roots: rows.map(toLibraryRootDto) };
  });

  app.post('/api/admin/library-roots', async (request, reply) => {
    const body = parseOrThrow(CreateLibraryRootRequestSchema, request.body);
    const normalizedPath = path.resolve(body.path);

    try {
      const stat = await fs.stat(normalizedPath);
      if (!stat.isDirectory()) {
        throw new AppError(400, 'InvalidPath', 'La ruta debe ser una carpeta existente');
      }
    } catch (err) {
      if (err instanceof AppError) throw err;
      throw new AppError(
        400,
        'PathNotAccessible',
        `No se puede acceder a la carpeta "${normalizedPath}"`,
      );
    }

    const duplicate = db
      .select()
      .from(libraryRoots)
      .where(eq(libraryRoots.path, normalizedPath))
      .get();
    if (duplicate) {
      throw new AppError(409, 'RootExists', 'Esa ruta de disco/carpeta ya está registrada');
    }

    const id = crypto.randomUUID();
    db.insert(libraryRoots)
      .values({
        id,
        label: body.label,
        path: normalizedPath,
        mediaType: body.mediaType,
        isEnabled: true,
      })
      .run();

    const created = db.select().from(libraryRoots).where(eq(libraryRoots.id, id)).get()!;
    return reply.code(201).send({ root: toLibraryRootDto(created) });
  });

  app.patch<{ Params: { id: string } }>('/api/admin/library-roots/:id', async (request) => {
    const body = parseOrThrow(UpdateLibraryRootRequestSchema, request.body);
    const existing = db
      .select()
      .from(libraryRoots)
      .where(eq(libraryRoots.id, request.params.id))
      .get();

    if (!existing) {
      throw new AppError(404, 'RootNotFound', 'Ruta de biblioteca no encontrada');
    }

    const updates: Partial<typeof libraryRoots.$inferInsert> = {};
    if (body.label !== undefined) updates.label = body.label;
    if (body.isEnabled !== undefined) updates.isEnabled = body.isEnabled;

    if (Object.keys(updates).length > 0) {
      db.update(libraryRoots).set(updates).where(eq(libraryRoots.id, existing.id)).run();
    }

    const updated = db.select().from(libraryRoots).where(eq(libraryRoots.id, existing.id)).get()!;
    return { root: toLibraryRootDto(updated) };
  });

  app.delete<{ Params: { id: string } }>('/api/admin/library-roots/:id', async (request) => {
    const existing = db
      .select()
      .from(libraryRoots)
      .where(eq(libraryRoots.id, request.params.id))
      .get();

    if (!existing) {
      throw new AppError(404, 'RootNotFound', 'Ruta de biblioteca no encontrada');
    }

    db.delete(libraryRoots).where(eq(libraryRoots.id, existing.id)).run();
    return { ok: true };
  });

  app.post<{ Body: { rootId?: string } }>('/api/admin/scan', async (request) => {
    const rootId =
      request.body && typeof request.body === 'object' && 'rootId' in request.body
        ? request.body.rootId
        : undefined;
    const result = await scanLibraryRoots(typeof rootId === 'string' ? rootId : undefined);
    return { result };
  });

  app.post<{ Params: { id: string } }>('/api/admin/titles/:id/rematch', async (request) => {
    const body = parseOrThrow(RematchTitleRequestSchema, request.body);
    await rematchTitleTmdb(request.params.id, body.tmdbId);
    return { title: getTitleDetail(request.params.id) };
  });

  app.patch<{ Params: { id: string } }>('/api/admin/requests/:id', async (request) => {
    const body = parseOrThrow(AdminUpdateMediaRequestSchema, request.body);
    const profileId = resolveOptionalProfileId(request) ?? '';
    const updated = adminUpdateMediaRequest(request.params.id, body, profileId);
    return { request: updated };
  });
}
