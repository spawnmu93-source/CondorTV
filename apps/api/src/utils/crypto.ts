import crypto from 'node:crypto';
import { promisify } from 'node:util';
import { SignJWT, jwtVerify } from 'jose';
import type { UserRole } from '@condortv/shared';
import { env } from '../config/env.js';

const scryptAsync = promisify(crypto.scrypt);
const accessSecretKey = new TextEncoder().encode(env.JWT_ACCESS_SECRET);
const streamSecretKey = new TextEncoder().encode(env.STREAM_TICKET_SECRET);

export async function hashSecret(plain: string): Promise<string> {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = (await scryptAsync(plain, salt, 64)) as Buffer;
  return `scrypt$${salt}$${derived.toString('hex')}`;
}

export async function verifySecret(plain: string, storedHash: string): Promise<boolean> {
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') {
    return false;
  }
  const [, salt, hexKey] = parts;
  if (!salt || !hexKey) {
    return false;
  }
  const expected = Buffer.from(hexKey, 'hex');
  const actual = (await scryptAsync(plain, salt, 64)) as Buffer;
  if (expected.length !== actual.length) {
    return false;
  }
  return crypto.timingSafeEqual(expected, actual);
}

export function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

export function generateRefreshToken(): string {
  return crypto.randomBytes(32).toString('base64url');
}

const INVITE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateInviteCode(): string {
  const bytes = crypto.randomBytes(8);
  let raw = '';
  for (let i = 0; i < 8; i++) {
    const byte = bytes[i] ?? 0;
    raw += INVITE_ALPHABET[byte % INVITE_ALPHABET.length];
  }
  return `CND-${raw.slice(0, 4)}-${raw.slice(4, 8)}`;
}

export function normalizeInviteCode(code: string): string {
  return code.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
}

export interface AccessTokenPayload {
  sub: string;
  role: UserRole;
}

export async function signAccessToken(userId: string, role: UserRole): Promise<string> {
  return new SignJWT({ role })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime('15m')
    .sign(accessSecretKey);
}

export async function verifyAccessToken(token: string): Promise<AccessTokenPayload> {
  const { payload } = await jwtVerify(token, accessSecretKey, {
    algorithms: ['HS256'],
  });
  if (typeof payload.sub !== 'string' || (payload.role !== 'ADMIN' && payload.role !== 'USER')) {
    throw new Error('Invalid access token claims');
  }
  return {
    sub: payload.sub,
    role: payload.role,
  };
}

export interface StreamTicketPayload {
  profileId: string;
  mediaFileId: string;
}

export async function signStreamTicket(
  profileId: string,
  mediaFileId: string,
): Promise<{ token: string; expiresAt: string }> {
  const expiresAt = new Date(Date.now() + 4 * 60 * 60 * 1000).toISOString();
  const token = await new SignJWT({ pid: profileId, fid: mediaFileId })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('4h')
    .sign(streamSecretKey);
  return { token, expiresAt };
}

export async function verifyStreamTicket(token: string): Promise<StreamTicketPayload> {
  const { payload } = await jwtVerify(token, streamSecretKey, {
    algorithms: ['HS256'],
  });
  if (typeof payload.pid !== 'string' || typeof payload.fid !== 'string') {
    throw new Error('Invalid stream ticket claims');
  }
  return {
    profileId: payload.pid,
    mediaFileId: payload.fid,
  };
}
