import { z } from 'zod';

export const HealthResponseSchema = z.object({
  status: z.literal('ok'),
  service: z.literal('condortv-api'),
  version: z.string(),
  timestamp: z.string(),
  uptimeSec: z.number(),
  database: z.object({
    connected: z.boolean(),
    journalMode: z.string(),
  }),
  environment: z.object({
    nodeVersion: z.string(),
    ffmpegAvailable: z.boolean(),
  }),
});

export type HealthResponse = z.infer<typeof HealthResponseSchema>;

export const UserRoleSchema = z.enum(['ADMIN', 'USER']);
export type UserRole = z.infer<typeof UserRoleSchema>;

export const MediaTypeSchema = z.enum(['MOVIE', 'SERIES']);
export type MediaType = z.infer<typeof MediaTypeSchema>;

export const RequestStatusSchema = z.enum(['PENDING', 'APPROVED', 'AVAILABLE', 'REJECTED']);
export type RequestStatus = z.infer<typeof RequestStatusSchema>;

export const AVATAR_PRESETS = [
  { key: 'condor-arena', label: 'Condor Arena', bg: '#142a38', accent: '#c29a68', glyph: '🦅' },
  { key: 'cinema-gold', label: 'Proyector', bg: '#1b1812', accent: '#dfb98a', glyph: '🎬' },
  { key: 'night-owl', label: 'Nocturno', bg: '#101c26', accent: '#7dd3fc', glyph: '🍿' },
  { key: 'neon-azul', label: 'Andes', bg: '#112233', accent: '#38bdf8', glyph: '🏔️' },
  { key: 'crimson-reel', label: 'Estreno', bg: '#261419', accent: '#fb7185', glyph: '🎞️' },
  { key: 'emerald-sci', label: 'Sci-Fi', bg: '#11241d', accent: '#34d399', glyph: '🛸' },
] as const;

export type AvatarKey = (typeof AVATAR_PRESETS)[number]['key'];
export const AvatarKeySchema = z.enum([
  'condor-arena',
  'cinema-gold',
  'night-owl',
  'neon-azul',
  'crimson-reel',
  'emerald-sci',
]);

export const UserDtoSchema = z.object({
  id: z.string(),
  email: z.string().email(),
  role: UserRoleSchema,
  isActive: z.boolean(),
  createdAt: z.string(),
});
export type UserDto = z.infer<typeof UserDtoSchema>;

export const ProfileDtoSchema = z.object({
  id: z.string(),
  userId: z.string(),
  name: z.string(),
  avatarKey: AvatarKeySchema,
  hasPin: z.boolean(),
  createdAt: z.string(),
});
export type ProfileDto = z.infer<typeof ProfileDtoSchema>;

export const AuthStatusResponseSchema = z.object({
  needsSetup: z.boolean(),
});
export type AuthStatusResponse = z.infer<typeof AuthStatusResponseSchema>;

export const SetupAdminRequestSchema = z.object({
  email: z.string().trim().email('Email inválido'),
  password: z.string().min(8, 'La contraseña debe tener al menos 8 caracteres'),
  profileName: z.string().trim().min(1).max(30).default('Admin'),
  avatarKey: AvatarKeySchema.default('condor-arena'),
});
export type SetupAdminRequest = z.infer<typeof SetupAdminRequestSchema>;

export const LoginRequestSchema = z.object({
  email: z.string().trim().email('Email inválido'),
  password: z.string().min(1, 'Ingresá tu contraseña'),
  deviceLabel: z.string().trim().max(80).optional(),
});
export type LoginRequest = z.infer<typeof LoginRequestSchema>;

export const RegisterWithInviteRequestSchema = z.object({
  inviteCode: z.string().trim().min(6, 'Código de invitación inválido'),
  email: z.string().trim().email('Email inválido'),
  password: z.string().min(8, 'La contraseña debe tener al menos 8 caracteres'),
  profileName: z.string().trim().min(1, 'Ingresá un nombre de perfil').max(30),
  avatarKey: AvatarKeySchema.default('cinema-gold'),
  deviceLabel: z.string().trim().max(80).optional(),
});
export type RegisterWithInviteRequest = z.infer<typeof RegisterWithInviteRequestSchema>;

export const RefreshTokenRequestSchema = z.object({
  refreshToken: z.string().min(10),
});
export type RefreshTokenRequest = z.infer<typeof RefreshTokenRequestSchema>;

export const AuthResponseSchema = z.object({
  accessToken: z.string(),
  refreshToken: z.string(),
  user: UserDtoSchema,
  profiles: z.array(ProfileDtoSchema),
});
export type AuthResponse = z.infer<typeof AuthResponseSchema>;

export const AuthMeResponseSchema = z.object({
  user: UserDtoSchema,
  profiles: z.array(ProfileDtoSchema),
});
export type AuthMeResponse = z.infer<typeof AuthMeResponseSchema>;

export const CreateProfileRequestSchema = z.object({
  name: z.string().trim().min(1, 'Nombre requerido').max(30),
  avatarKey: AvatarKeySchema.default('condor-arena'),
  pin: z
    .string()
    .regex(/^\d{4}$/, 'El PIN debe tener exactamente 4 dígitos')
    .optional(),
});
export type CreateProfileRequest = z.infer<typeof CreateProfileRequestSchema>;

export const UpdateProfileRequestSchema = z.object({
  name: z.string().trim().min(1).max(30).optional(),
  avatarKey: AvatarKeySchema.optional(),
  pin: z
    .union([z.string().regex(/^\d{4}$/, 'El PIN debe tener exactamente 4 dígitos'), z.null()])
    .optional(),
});
export type UpdateProfileRequest = z.infer<typeof UpdateProfileRequestSchema>;

export const VerifyProfilePinRequestSchema = z.object({
  pin: z.string().regex(/^\d{4}$/, 'El PIN debe tener 4 dígitos'),
});
export type VerifyProfilePinRequest = z.infer<typeof VerifyProfilePinRequestSchema>;

export const InvitationDtoSchema = z.object({
  id: z.string(),
  codeHint: z.string(),
  expiresAt: z.string(),
  usedAt: z.string().nullable(),
  usedByEmail: z.string().nullable(),
  createdAt: z.string(),
});
export type InvitationDto = z.infer<typeof InvitationDtoSchema>;

export const CreateInvitationRequestSchema = z.object({
  expiresInHours: z.coerce.number().int().min(1).max(720).default(48),
});
export type CreateInvitationRequest = z.infer<typeof CreateInvitationRequestSchema>;

export const CreateInvitationResponseSchema = z.object({
  invitation: InvitationDtoSchema,
  code: z.string(),
});
export type CreateInvitationResponse = z.infer<typeof CreateInvitationResponseSchema>;

export const AdminUserUpdateRequestSchema = z.object({
  isActive: z.boolean().optional(),
});
export type AdminUserUpdateRequest = z.infer<typeof AdminUserUpdateRequestSchema>;
