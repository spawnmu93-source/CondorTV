import { sql } from 'drizzle-orm';
import { integer, real, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

export const systemSettings = sqliteTable('system_settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
  updatedAt: text('updated_at')
    .notNull()
    .default(sql`(datetime('now'))`),
});

export const users = sqliteTable('users', {
  id: text('id').primaryKey(),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  role: text('role', { enum: ['ADMIN', 'USER'] }).notNull().default('USER'),
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
  createdAt: text('created_at')
    .notNull()
    .default(sql`(datetime('now'))`),
});

export const profiles = sqliteTable('profiles', {
  id: text('id').primaryKey(),
  userId: text('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  avatarKey: text('avatar_key').notNull().default('condor-arena'),
  pinHash: text('pin_hash'),
  createdAt: text('created_at')
    .notNull()
    .default(sql`(datetime('now'))`),
});

export const invitations = sqliteTable('invitations', {
  id: text('id').primaryKey(),
  codeHash: text('code_hash').notNull().unique(),
  codeHint: text('code_hint').notNull(),
  createdByUserId: text('created_by_user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  usedByUserId: text('used_by_user_id').references(() => users.id, { onDelete: 'set null' }),
  expiresAt: text('expires_at').notNull(),
  usedAt: text('used_at'),
  createdAt: text('created_at')
    .notNull()
    .default(sql`(datetime('now'))`),
});

export const refreshTokens = sqliteTable('refresh_tokens', {
  id: text('id').primaryKey(),
  userId: text('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  tokenHash: text('token_hash').notNull().unique(),
  deviceLabel: text('device_label'),
  expiresAt: text('expires_at').notNull(),
  revokedAt: text('revoked_at'),
  createdAt: text('created_at')
    .notNull()
    .default(sql`(datetime('now'))`),
});

// ==========================================
// Fase 2: Multi-Disk Library & Catalog
// ==========================================

export const libraryRoots = sqliteTable('library_roots', {
  id: text('id').primaryKey(),
  label: text('label').notNull(),
  path: text('path').notNull().unique(),
  mediaType: text('media_type', { enum: ['MOVIE', 'SERIES'] }).notNull(),
  isEnabled: integer('is_enabled', { mode: 'boolean' }).notNull().default(true),
  lastScannedAt: text('last_scanned_at'),
  createdAt: text('created_at')
    .notNull()
    .default(sql`(datetime('now'))`),
});

export const titles = sqliteTable(
  'titles',
  {
    id: text('id').primaryKey(),
    type: text('type', { enum: ['MOVIE', 'SERIES'] }).notNull(),
    tmdbId: integer('tmdb_id').notNull(),
    title: text('title').notNull(),
    originalTitle: text('original_title'),
    overview: text('overview'),
    releaseYear: integer('release_year'),
    genresJson: text('genres_json').notNull().default('[]'),
    posterPath: text('poster_path'),
    backdropPath: text('backdrop_path'),
    tmdbRating: real('tmdb_rating'),
    runtimeMin: integer('runtime_min'),
    createdAt: text('created_at')
      .notNull()
      .default(sql`(datetime('now'))`),
    updatedAt: text('updated_at')
      .notNull()
      .default(sql`(datetime('now'))`),
  },
  (table) => [uniqueIndex('idx_titles_type_tmdb').on(table.type, table.tmdbId)],
);

export const episodes = sqliteTable(
  'episodes',
  {
    id: text('id').primaryKey(),
    titleId: text('title_id')
      .notNull()
      .references(() => titles.id, { onDelete: 'cascade' }),
    seasonNumber: integer('season_number').notNull(),
    episodeNumber: integer('episode_number').notNull(),
    name: text('name').notNull(),
    overview: text('overview'),
    stillPath: text('still_path'),
    runtimeMin: integer('runtime_min'),
  },
  (table) => [
    uniqueIndex('idx_episodes_title_se').on(
      table.titleId,
      table.seasonNumber,
      table.episodeNumber,
    ),
  ],
);

export const mediaFiles = sqliteTable(
  'media_files',
  {
    id: text('id').primaryKey(),
    libraryRootId: text('library_root_id')
      .notNull()
      .references(() => libraryRoots.id, { onDelete: 'cascade' }),
    titleId: text('title_id')
      .notNull()
      .references(() => titles.id, { onDelete: 'cascade' }),
    episodeId: text('episode_id').references(() => episodes.id, { onDelete: 'cascade' }),
    relativePath: text('relative_path').notNull(),
    sizeBytes: integer('size_bytes').notNull(),
    durationSec: real('duration_sec'),
    videoCodec: text('video_codec'),
    audioCodec: text('audio_codec'),
    width: integer('width'),
    height: integer('height'),
    faststartOk: integer('faststart_ok', { mode: 'boolean' }),
    fileMtime: text('file_mtime').notNull(),
    status: text('status', { enum: ['AVAILABLE', 'MISSING'] }).notNull().default('AVAILABLE'),
    createdAt: text('created_at')
      .notNull()
      .default(sql`(datetime('now'))`),
    updatedAt: text('updated_at')
      .notNull()
      .default(sql`(datetime('now'))`),
  },
  (table) => [uniqueIndex('idx_media_files_root_rel').on(table.libraryRootId, table.relativePath)],
);

// ==========================================
// Fase 3: Profile Memory (Progress & Watchlist)
// ==========================================

export const watchProgress = sqliteTable(
  'watch_progress',
  {
    id: text('id').primaryKey(),
    profileId: text('profile_id')
      .notNull()
      .references(() => profiles.id, { onDelete: 'cascade' }),
    titleId: text('title_id')
      .notNull()
      .references(() => titles.id, { onDelete: 'cascade' }),
    episodeId: text('episode_id').references(() => episodes.id, { onDelete: 'cascade' }),
    targetKey: text('target_key').notNull(),
    positionSec: real('position_sec').notNull().default(0),
    durationSec: real('duration_sec').notNull().default(0),
    isCompleted: integer('is_completed', { mode: 'boolean' }).notNull().default(false),
    updatedAt: text('updated_at')
      .notNull()
      .default(sql`(datetime('now'))`),
  },
  (table) => [
    uniqueIndex('idx_watch_progress_profile_target').on(
      table.profileId,
      table.titleId,
      table.targetKey,
    ),
  ],
);

export const watchlist = sqliteTable(
  'watchlist',
  {
    id: text('id').primaryKey(),
    profileId: text('profile_id')
      .notNull()
      .references(() => profiles.id, { onDelete: 'cascade' }),
    titleId: text('title_id')
      .notNull()
      .references(() => titles.id, { onDelete: 'cascade' }),
    addedAt: text('added_at')
      .notNull()
      .default(sql`(datetime('now'))`),
  },
  (table) => [uniqueIndex('idx_watchlist_profile_title').on(table.profileId, table.titleId)],
);

// ==========================================
// Fase 4: Social Ratings & Media Requests
// ==========================================

export const ratings = sqliteTable(
  'ratings',
  {
    id: text('id').primaryKey(),
    profileId: text('profile_id')
      .notNull()
      .references(() => profiles.id, { onDelete: 'cascade' }),
    titleId: text('title_id')
      .notNull()
      .references(() => titles.id, { onDelete: 'cascade' }),
    score: integer('score').notNull(),
    comment: text('comment'),
    hasSpoiler: integer('has_spoiler', { mode: 'boolean' }).notNull().default(false),
    updatedAt: text('updated_at')
      .notNull()
      .default(sql`(datetime('now'))`),
  },
  (table) => [uniqueIndex('idx_ratings_profile_title').on(table.profileId, table.titleId)],
);

export const mediaRequests = sqliteTable(
  'media_requests',
  {
    id: text('id').primaryKey(),
    tmdbId: integer('tmdb_id').notNull(),
    mediaType: text('media_type', { enum: ['MOVIE', 'SERIES'] }).notNull(),
    title: text('title').notNull(),
    posterUrl: text('poster_url'),
    releaseYear: integer('release_year'),
    overview: text('overview'),
    requestedByProfileId: text('requested_by_profile_id')
      .notNull()
      .references(() => profiles.id, { onDelete: 'cascade' }),
    status: text('status', { enum: ['PENDING', 'APPROVED', 'AVAILABLE', 'REJECTED'] })
      .notNull()
      .default('PENDING'),
    adminNote: text('admin_note'),
    createdAt: text('created_at')
      .notNull()
      .default(sql`(datetime('now'))`),
    updatedAt: text('updated_at')
      .notNull()
      .default(sql`(datetime('now'))`),
  },
  (table) => [uniqueIndex('idx_media_requests_type_tmdb').on(table.mediaType, table.tmdbId)],
);

export const requestVotes = sqliteTable(
  'request_votes',
  {
    id: text('id').primaryKey(),
    requestId: text('request_id')
      .notNull()
      .references(() => mediaRequests.id, { onDelete: 'cascade' }),
    profileId: text('profile_id')
      .notNull()
      .references(() => profiles.id, { onDelete: 'cascade' }),
    createdAt: text('created_at')
      .notNull()
      .default(sql`(datetime('now'))`),
  },
  (table) => [uniqueIndex('idx_request_votes_req_profile').on(table.requestId, table.profileId)],
);
