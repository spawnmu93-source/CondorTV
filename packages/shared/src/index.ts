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

// ==========================================
// Fase 2: Library Roots, Scanner & Catalog
// ==========================================

export const LibraryRootDtoSchema = z.object({
  id: z.string(),
  label: z.string(),
  path: z.string(),
  mediaType: MediaTypeSchema,
  isEnabled: z.boolean(),
  lastScannedAt: z.string().nullable(),
  createdAt: z.string(),
});
export type LibraryRootDto = z.infer<typeof LibraryRootDtoSchema>;

export const CreateLibraryRootRequestSchema = z.object({
  label: z.string().trim().min(1, 'Ingresá una etiqueta').max(60),
  path: z.string().trim().min(1, 'Ingresá la ruta del disco o carpeta'),
  mediaType: MediaTypeSchema,
});
export type CreateLibraryRootRequest = z.infer<typeof CreateLibraryRootRequestSchema>;

export const UpdateLibraryRootRequestSchema = z.object({
  label: z.string().trim().min(1).max(60).optional(),
  isEnabled: z.boolean().optional(),
});
export type UpdateLibraryRootRequest = z.infer<typeof UpdateLibraryRootRequestSchema>;

export const ScanResultDtoSchema = z.object({
  scannedFiles: z.number(),
  skippedUnchanged: z.number(),
  addedTitles: z.number(),
  addedEpisodes: z.number(),
  updatedFiles: z.number(),
  missingFiles: z.number(),
  errors: z.array(z.string()),
  durationMs: z.number(),
});
export type ScanResultDto = z.infer<typeof ScanResultDtoSchema>;

export const MediaFileInfoDtoSchema = z.object({
  id: z.string(),
  sizeBytes: z.number(),
  durationSec: z.number().nullable(),
  videoCodec: z.string().nullable(),
  audioCodec: z.string().nullable(),
  width: z.number().nullable(),
  height: z.number().nullable(),
  faststartOk: z.boolean().nullable(),
  status: z.enum(['AVAILABLE', 'MISSING']),
});
export type MediaFileInfoDto = z.infer<typeof MediaFileInfoDtoSchema>;

export const TitleCardDtoSchema = z.object({
  id: z.string(),
  type: MediaTypeSchema,
  tmdbId: z.number(),
  title: z.string(),
  releaseYear: z.number().nullable(),
  posterUrl: z.string().nullable(),
  backdropUrl: z.string().nullable(),
  genres: z.array(z.string()),
  tmdbRating: z.number().nullable(),
  runtimeMin: z.number().nullable(),
  createdAt: z.string(),
});
export type TitleCardDto = z.infer<typeof TitleCardDtoSchema>;

export const WatchProgressDtoSchema = z.object({
  titleId: z.string(),
  episodeId: z.string().nullable(),
  positionSec: z.number(),
  durationSec: z.number(),
  isCompleted: z.boolean(),
  progressPercent: z.number(),
  updatedAt: z.string(),
});
export type WatchProgressDto = z.infer<typeof WatchProgressDtoSchema>;

export const EpisodeDtoSchema = z.object({
  id: z.string(),
  titleId: z.string(),
  seasonNumber: z.number(),
  episodeNumber: z.number(),
  name: z.string(),
  overview: z.string().nullable(),
  stillUrl: z.string().nullable(),
  runtimeMin: z.number().nullable(),
  mediaFile: MediaFileInfoDtoSchema.nullable(),
  progress: WatchProgressDtoSchema.nullable().optional(),
});
export type EpisodeDto = z.infer<typeof EpisodeDtoSchema>;

export const ResumeTargetDtoSchema = z.object({
  mediaFileId: z.string(),
  episodeId: z.string().nullable(),
  seasonNumber: z.number().nullable(),
  episodeNumber: z.number().nullable(),
  episodeName: z.string().nullable(),
  positionSec: z.number(),
  durationSec: z.number(),
  isNextEpisode: z.boolean(),
});
export type ResumeTargetDto = z.infer<typeof ResumeTargetDtoSchema>;

export const TitleDetailDtoSchema = TitleCardDtoSchema.extend({
  originalTitle: z.string().nullable(),
  overview: z.string().nullable(),
  mediaFile: MediaFileInfoDtoSchema.nullable(),
  episodes: z.array(EpisodeDtoSchema),
  inWatchlist: z.boolean().optional(),
  resumeTarget: ResumeTargetDtoSchema.nullable().optional(),
});
export type TitleDetailDto = z.infer<typeof TitleDetailDtoSchema>;

export const ContinueWatchingItemDtoSchema = z.object({
  title: TitleCardDtoSchema,
  episode: EpisodeDtoSchema.nullable(),
  mediaFileId: z.string(),
  positionSec: z.number(),
  durationSec: z.number(),
  progressPercent: z.number(),
  isNextEpisode: z.boolean(),
  updatedAt: z.string(),
});
export type ContinueWatchingItemDto = z.infer<typeof ContinueWatchingItemDtoSchema>;

export const CatalogHomeResponseSchema = z.object({
  featured: TitleCardDtoSchema.nullable(),
  continueWatching: z.array(ContinueWatchingItemDtoSchema),
  watchlist: z.array(TitleCardDtoSchema),
  recent: z.array(TitleCardDtoSchema),
  movies: z.array(TitleCardDtoSchema),
  series: z.array(TitleCardDtoSchema),
  genres: z.array(
    z.object({
      genre: z.string(),
      items: z.array(TitleCardDtoSchema),
    }),
  ),
  totalCount: z.number(),
});
export type CatalogHomeResponse = z.infer<typeof CatalogHomeResponseSchema>;

export const RematchTitleRequestSchema = z.object({
  tmdbId: z.coerce.number().int().positive(),
});
export type RematchTitleRequest = z.infer<typeof RematchTitleRequestSchema>;

// ==========================================
// Fase 3: Direct Play Tickets & User Memory
// ==========================================

export const CreatePlaybackTicketRequestSchema = z.object({
  mediaFileId: z.string().min(1),
});
export type CreatePlaybackTicketRequest = z.infer<typeof CreatePlaybackTicketRequestSchema>;

export const PlaybackContextDtoSchema = z.object({
  ticket: z.string(),
  streamPath: z.string(),
  expiresAt: z.string(),
  mediaFileId: z.string(),
  titleId: z.string(),
  titleType: MediaTypeSchema,
  titleName: z.string(),
  backdropUrl: z.string().nullable(),
  episodeId: z.string().nullable(),
  seasonNumber: z.number().nullable(),
  episodeNumber: z.number().nullable(),
  episodeName: z.string().nullable(),
  resumePositionSec: z.number(),
  durationSec: z.number().nullable(),
  nextEpisode: z
    .object({
      mediaFileId: z.string(),
      episodeId: z.string(),
      seasonNumber: z.number(),
      episodeNumber: z.number(),
      name: z.string(),
    })
    .nullable(),
});
export type PlaybackContextDto = z.infer<typeof PlaybackContextDtoSchema>;

export const UpdateProgressRequestSchema = z.object({
  titleId: z.string().min(1),
  episodeId: z.string().nullable().optional(),
  positionSec: z.number().min(0),
  durationSec: z.number().min(0),
});
export type UpdateProgressRequest = z.infer<typeof UpdateProgressRequestSchema>;

export const BeaconProgressRequestSchema = z.object({
  ticket: z.string().min(10),
  titleId: z.string().min(1),
  episodeId: z.string().nullable().optional(),
  positionSec: z.number().min(0),
  durationSec: z.number().min(0),
});
export type BeaconProgressRequest = z.infer<typeof BeaconProgressRequestSchema>;

// ==========================================
// Fase 4: Social Ratings & TMDB Requests
// ==========================================

export const RatingDtoSchema = z.object({
  id: z.string(),
  titleId: z.string(),
  profileId: z.string(),
  profileName: z.string(),
  profileAvatarKey: AvatarKeySchema,
  score: z.number().int().min(1).max(5),
  comment: z.string().nullable(),
  hasSpoiler: z.boolean(),
  updatedAt: z.string(),
});
export type RatingDto = z.infer<typeof RatingDtoSchema>;

export const UpsertRatingRequestSchema = z.object({
  score: z.coerce.number().int().min(1, 'Elegí de 1 a 5 estrellas').max(5),
  comment: z.string().trim().max(500, 'Máximo 500 caracteres').nullable().optional(),
  hasSpoiler: z.boolean().default(false),
});
export type UpsertRatingRequest = z.infer<typeof UpsertRatingRequestSchema>;

export const TitleRatingsResponseSchema = z.object({
  averageScore: z.number().nullable(),
  totalCount: z.number(),
  myRating: RatingDtoSchema.nullable(),
  reviews: z.array(RatingDtoSchema),
});
export type TitleRatingsResponse = z.infer<typeof TitleRatingsResponseSchema>;

export const TmdbSearchCandidateDtoSchema = z.object({
  tmdbId: z.number(),
  mediaType: MediaTypeSchema,
  title: z.string(),
  originalTitle: z.string().nullable(),
  overview: z.string().nullable(),
  releaseYear: z.number().nullable(),
  posterUrl: z.string().nullable(),
  tmdbRating: z.number().nullable(),
  inLibraryTitleId: z.string().nullable(),
  existingRequestId: z.string().nullable(),
  existingRequestStatus: RequestStatusSchema.nullable(),
});
export type TmdbSearchCandidateDto = z.infer<typeof TmdbSearchCandidateDtoSchema>;

export const MediaRequestDtoSchema = z.object({
  id: z.string(),
  tmdbId: z.number(),
  mediaType: MediaTypeSchema,
  title: z.string(),
  posterUrl: z.string().nullable(),
  releaseYear: z.number().nullable(),
  overview: z.string().nullable(),
  requestedByProfileId: z.string(),
  requestedByName: z.string(),
  requestedByAvatarKey: AvatarKeySchema,
  status: RequestStatusSchema,
  adminNote: z.string().nullable(),
  votesCount: z.number(),
  hasVoted: z.boolean(),
  libraryTitleId: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type MediaRequestDto = z.infer<typeof MediaRequestDtoSchema>;

export const CreateMediaRequestSchema = z.object({
  tmdbId: z.coerce.number().int().positive(),
  mediaType: MediaTypeSchema,
});
export type CreateMediaRequest = z.infer<typeof CreateMediaRequestSchema>;

export const AdminUpdateMediaRequestSchema = z.object({
  status: RequestStatusSchema,
  adminNote: z.string().trim().max(240).nullable().optional(),
});
export type AdminUpdateMediaRequest = z.infer<typeof AdminUpdateMediaRequestSchema>;
