import crypto from 'node:crypto';
import { count, eq } from 'drizzle-orm';
import {
  AvatarKeySchema,
  type AuthMeResponse,
  type AuthResponse,
  type LoginRequest,
  type ProfileDto,
  type RegisterWithInviteRequest,
  type SetupAdminRequest,
  type UserDto,
} from '@condortv/shared';
import { db, sqlite } from '../../db/index.js';
import { invitations, profiles, refreshTokens, users } from '../../db/schema.js';
import {
  generateRefreshToken,
  hashSecret,
  normalizeInviteCode,
  sha256Hex,
  signAccessToken,
  verifySecret,
} from '../../utils/crypto.js';

const REFRESH_TTL_DAYS = 30;

export function toUserDto(row: typeof users.$inferSelect): UserDto {
  return {
    id: row.id,
    email: row.email,
    role: row.role,
    isActive: row.isActive,
    createdAt: row.createdAt,
  };
}

export function toProfileDto(row: typeof profiles.$inferSelect): ProfileDto {
  const parsedAvatar = AvatarKeySchema.safeParse(row.avatarKey);
  return {
    id: row.id,
    userId: row.userId,
    name: row.name,
    avatarKey: parsedAvatar.success ? parsedAvatar.data : 'condor-arena',
    hasPin: Boolean(row.pinHash),
    createdAt: row.createdAt,
  };
}

export class AppError extends Error {
  constructor(
    public statusCode: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

function getRefreshExpiryIso(): string {
  return new Date(Date.now() + REFRESH_TTL_DAYS * 24 * 60 * 60 * 1000).toISOString();
}

async function createSessionTokens(
  user: typeof users.$inferSelect,
  deviceLabel?: string,
): Promise<{ accessToken: string; refreshToken: string }> {
  const accessToken = await signAccessToken(user.id, user.role);
  const refreshToken = generateRefreshToken();

  db.insert(refreshTokens)
    .values({
      id: crypto.randomUUID(),
      userId: user.id,
      tokenHash: sha256Hex(refreshToken),
      deviceLabel: deviceLabel ?? null,
      expiresAt: getRefreshExpiryIso(),
    })
    .run();

  return { accessToken, refreshToken };
}

export function getAuthStatus(): { needsSetup: boolean } {
  const row = db.select({ total: count() }).from(users).get();
  return { needsSetup: (row?.total ?? 0) === 0 };
}

export async function setupFirstAdmin(input: SetupAdminRequest): Promise<AuthResponse> {
  const email = input.email.toLowerCase();
  const passwordHash = await hashSecret(input.password);
  const userId = crypto.randomUUID();
  const profileId = crypto.randomUUID();

  const createAdminTx = sqlite.transaction(() => {
    const existingCount = db.select({ total: count() }).from(users).get()?.total ?? 0;
    if (existingCount > 0) {
      throw new AppError(403, 'SetupAlreadyCompleted', 'El administrador inicial ya fue creado');
    }

    db.insert(users)
      .values({
        id: userId,
        email,
        passwordHash,
        role: 'ADMIN',
        isActive: true,
      })
      .run();

    db.insert(profiles)
      .values({
        id: profileId,
        userId,
        name: input.profileName,
        avatarKey: input.avatarKey,
      })
      .run();
  });

  createAdminTx();

  const user = db.select().from(users).where(eq(users.id, userId)).get()!;
  const userProfiles = db.select().from(profiles).where(eq(profiles.userId, userId)).all();
  const tokens = await createSessionTokens(user, 'Initial Admin Setup');

  return {
    ...tokens,
    user: toUserDto(user),
    profiles: userProfiles.map(toProfileDto),
  };
}

export async function registerWithInvite(input: RegisterWithInviteRequest): Promise<AuthResponse> {
  const email = input.email.toLowerCase();
  const normalizedCode = normalizeInviteCode(input.inviteCode);
  const codeHash = sha256Hex(normalizedCode);
  const passwordHash = await hashSecret(input.password);
  const userId = crypto.randomUUID();
  const profileId = crypto.randomUUID();

  const registerTx = sqlite.transaction(() => {
    const invite = db.select().from(invitations).where(eq(invitations.codeHash, codeHash)).get();
    if (!invite) {
      throw new AppError(400, 'InvalidInvite', 'Código de invitación inválido');
    }
    if (invite.usedAt) {
      throw new AppError(400, 'InviteUsed', 'Este código de invitación ya fue utilizado');
    }
    if (new Date(invite.expiresAt).getTime() <= Date.now()) {
      throw new AppError(400, 'InviteExpired', 'Este código de invitación expiró');
    }

    const existingUser = db.select().from(users).where(eq(users.email, email)).get();
    if (existingUser) {
      throw new AppError(409, 'EmailTaken', 'Ya existe una cuenta registrada con ese email');
    }

    db.insert(users)
      .values({
        id: userId,
        email,
        passwordHash,
        role: 'USER',
        isActive: true,
      })
      .run();

    db.insert(profiles)
      .values({
        id: profileId,
        userId,
        name: input.profileName,
        avatarKey: input.avatarKey,
      })
      .run();

    db.update(invitations)
      .set({
        usedAt: new Date().toISOString(),
        usedByUserId: userId,
      })
      .where(eq(invitations.id, invite.id))
      .run();
  });

  registerTx();

  const user = db.select().from(users).where(eq(users.id, userId)).get()!;
  const userProfiles = db.select().from(profiles).where(eq(profiles.userId, userId)).all();
  const tokens = await createSessionTokens(user, input.deviceLabel);

  return {
    ...tokens,
    user: toUserDto(user),
    profiles: userProfiles.map(toProfileDto),
  };
}

export async function loginUser(input: LoginRequest): Promise<AuthResponse> {
  const email = input.email.toLowerCase();
  const user = db.select().from(users).where(eq(users.email, email)).get();

  if (!user) {
    throw new AppError(401, 'InvalidCredentials', 'Email o contraseña incorrectos');
  }

  const passwordValid = await verifySecret(input.password, user.passwordHash);
  if (!passwordValid) {
    throw new AppError(401, 'InvalidCredentials', 'Email o contraseña incorrectos');
  }

  if (!user.isActive) {
    throw new AppError(403, 'AccountDisabled', 'Tu cuenta fue deshabilitada por el administrador');
  }

  const userProfiles = db.select().from(profiles).where(eq(profiles.userId, user.id)).all();
  const tokens = await createSessionTokens(user, input.deviceLabel);

  return {
    ...tokens,
    user: toUserDto(user),
    profiles: userProfiles.map(toProfileDto),
  };
}

export async function rotateRefreshToken(rawRefreshToken: string): Promise<AuthResponse> {
  const tokenHash = sha256Hex(rawRefreshToken);
  const stored = db
    .select()
    .from(refreshTokens)
    .where(eq(refreshTokens.tokenHash, tokenHash))
    .get();

  if (!stored) {
    throw new AppError(401, 'InvalidRefreshToken', 'Sesión inválida');
  }

  // Reuse detection: if a revoked token is presented again, revoke all tokens for this user
  if (stored.revokedAt) {
    db.update(refreshTokens)
      .set({ revokedAt: new Date().toISOString() })
      .where(eq(refreshTokens.userId, stored.userId))
      .run();
    throw new AppError(401, 'RefreshTokenReused', 'Sesión revocada por seguridad');
  }

  if (new Date(stored.expiresAt).getTime() <= Date.now()) {
    throw new AppError(401, 'RefreshTokenExpired', 'Tu sesión expiró, volvé a iniciar sesión');
  }

  const user = db.select().from(users).where(eq(users.id, stored.userId)).get();
  if (!user || !user.isActive) {
    throw new AppError(403, 'AccountDisabled', 'Cuenta deshabilitada o inexistente');
  }

  const nextRefresh = generateRefreshToken();
  const nextRefreshHash = sha256Hex(nextRefresh);

  const rotateTx = sqlite.transaction(() => {
    db.update(refreshTokens)
      .set({ revokedAt: new Date().toISOString() })
      .where(eq(refreshTokens.id, stored.id))
      .run();

    db.insert(refreshTokens)
      .values({
        id: crypto.randomUUID(),
        userId: user.id,
        tokenHash: nextRefreshHash,
        deviceLabel: stored.deviceLabel,
        expiresAt: getRefreshExpiryIso(),
      })
      .run();
  });

  rotateTx();

  const accessToken = await signAccessToken(user.id, user.role);
  const userProfiles = db.select().from(profiles).where(eq(profiles.userId, user.id)).all();

  return {
    accessToken,
    refreshToken: nextRefresh,
    user: toUserDto(user),
    profiles: userProfiles.map(toProfileDto),
  };
}

export function revokeRefreshToken(rawRefreshToken: string): void {
  const tokenHash = sha256Hex(rawRefreshToken);
  db.update(refreshTokens)
    .set({ revokedAt: new Date().toISOString() })
    .where(eq(refreshTokens.tokenHash, tokenHash))
    .run();
}

export function getAuthMe(userId: string): AuthMeResponse {
  const user = db.select().from(users).where(eq(users.id, userId)).get();
  if (!user) {
    throw new AppError(404, 'UserNotFound', 'Usuario no encontrado');
  }
  const userProfiles = db.select().from(profiles).where(eq(profiles.userId, user.id)).all();
  return {
    user: toUserDto(user),
    profiles: userProfiles.map(toProfileDto),
  };
}
