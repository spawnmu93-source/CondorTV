import type Database from 'better-sqlite3';

export function ensureDatabaseSchema(sqlite: Database.Database): void {
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS system_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'USER' CHECK (role IN ('ADMIN', 'USER')),
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS profiles (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      avatar_key TEXT NOT NULL DEFAULT 'condor-arena',
      pin_hash TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_profiles_user_id ON profiles(user_id);

    CREATE TABLE IF NOT EXISTS invitations (
      id TEXT PRIMARY KEY,
      code_hash TEXT NOT NULL UNIQUE,
      code_hint TEXT NOT NULL,
      created_by_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      used_by_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      expires_at TEXT NOT NULL,
      used_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS refresh_tokens (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token_hash TEXT NOT NULL UNIQUE,
      device_label TEXT,
      expires_at TEXT NOT NULL,
      revoked_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_refresh_tokens_user_id ON refresh_tokens(user_id);

    CREATE TABLE IF NOT EXISTS library_roots (
      id TEXT PRIMARY KEY,
      label TEXT NOT NULL,
      path TEXT NOT NULL UNIQUE,
      media_type TEXT NOT NULL CHECK (media_type IN ('MOVIE', 'SERIES')),
      is_enabled INTEGER NOT NULL DEFAULT 1,
      last_scanned_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS titles (
      id TEXT PRIMARY KEY,
      type TEXT NOT NULL CHECK (type IN ('MOVIE', 'SERIES')),
      tmdb_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      original_title TEXT,
      overview TEXT,
      release_year INTEGER,
      genres_json TEXT NOT NULL DEFAULT '[]',
      poster_path TEXT,
      backdrop_path TEXT,
      tmdb_rating REAL,
      runtime_min INTEGER,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE UNIQUE INDEX IF NOT EXISTS idx_titles_type_tmdb ON titles(type, tmdb_id);

    CREATE TABLE IF NOT EXISTS episodes (
      id TEXT PRIMARY KEY,
      title_id TEXT NOT NULL REFERENCES titles(id) ON DELETE CASCADE,
      season_number INTEGER NOT NULL,
      episode_number INTEGER NOT NULL,
      name TEXT NOT NULL,
      overview TEXT,
      still_path TEXT,
      runtime_min INTEGER
    );

    CREATE UNIQUE INDEX IF NOT EXISTS idx_episodes_title_se ON episodes(title_id, season_number, episode_number);

    CREATE TABLE IF NOT EXISTS media_files (
      id TEXT PRIMARY KEY,
      library_root_id TEXT NOT NULL REFERENCES library_roots(id) ON DELETE CASCADE,
      title_id TEXT NOT NULL REFERENCES titles(id) ON DELETE CASCADE,
      episode_id TEXT REFERENCES episodes(id) ON DELETE CASCADE,
      relative_path TEXT NOT NULL,
      size_bytes INTEGER NOT NULL,
      duration_sec REAL,
      video_codec TEXT,
      audio_codec TEXT,
      width INTEGER,
      height INTEGER,
      faststart_ok INTEGER,
      file_mtime TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'AVAILABLE' CHECK (status IN ('AVAILABLE', 'MISSING')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE UNIQUE INDEX IF NOT EXISTS idx_media_files_root_rel ON media_files(library_root_id, relative_path);
    CREATE INDEX IF NOT EXISTS idx_media_files_title_id ON media_files(title_id);

    CREATE TABLE IF NOT EXISTS watch_progress (
      id TEXT PRIMARY KEY,
      profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      title_id TEXT NOT NULL REFERENCES titles(id) ON DELETE CASCADE,
      episode_id TEXT REFERENCES episodes(id) ON DELETE CASCADE,
      target_key TEXT NOT NULL,
      position_sec REAL NOT NULL DEFAULT 0,
      duration_sec REAL NOT NULL DEFAULT 0,
      is_completed INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE UNIQUE INDEX IF NOT EXISTS idx_watch_progress_profile_target
      ON watch_progress(profile_id, title_id, target_key);
    CREATE INDEX IF NOT EXISTS idx_watch_progress_profile_updated
      ON watch_progress(profile_id, updated_at);

    CREATE TABLE IF NOT EXISTS watchlist (
      id TEXT PRIMARY KEY,
      profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      title_id TEXT NOT NULL REFERENCES titles(id) ON DELETE CASCADE,
      added_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE UNIQUE INDEX IF NOT EXISTS idx_watchlist_profile_title
      ON watchlist(profile_id, title_id);

    CREATE TABLE IF NOT EXISTS ratings (
      id TEXT PRIMARY KEY,
      profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      title_id TEXT NOT NULL REFERENCES titles(id) ON DELETE CASCADE,
      score INTEGER NOT NULL CHECK (score BETWEEN 1 AND 5),
      comment TEXT,
      has_spoiler INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE UNIQUE INDEX IF NOT EXISTS idx_ratings_profile_title
      ON ratings(profile_id, title_id);

    CREATE TABLE IF NOT EXISTS media_requests (
      id TEXT PRIMARY KEY,
      tmdb_id INTEGER NOT NULL,
      media_type TEXT NOT NULL CHECK (media_type IN ('MOVIE', 'SERIES')),
      title TEXT NOT NULL,
      poster_url TEXT,
      release_year INTEGER,
      overview TEXT,
      requested_by_profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'APPROVED', 'AVAILABLE', 'REJECTED')),
      admin_note TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE UNIQUE INDEX IF NOT EXISTS idx_media_requests_type_tmdb
      ON media_requests(media_type, tmdb_id);

    CREATE TABLE IF NOT EXISTS request_votes (
      id TEXT PRIMARY KEY,
      request_id TEXT NOT NULL REFERENCES media_requests(id) ON DELETE CASCADE,
      profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE UNIQUE INDEX IF NOT EXISTS idx_request_votes_req_profile
      ON request_votes(request_id, profile_id);
  `);
}
