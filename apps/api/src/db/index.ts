import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import { env } from '../config/env.js';
import { ensureDatabaseSchema } from './bootstrap.js';
import * as schema from './schema.js';

const dbFilePath = path.resolve(process.cwd(), env.DATABASE_PATH);
fs.mkdirSync(path.dirname(dbFilePath), { recursive: true });

export const sqlite = new Database(dbFilePath);

// WAL mode allows concurrent reads while writing progress/metadata
sqlite.pragma('journal_mode = WAL');
sqlite.pragma('foreign_keys = ON');
sqlite.pragma('synchronous = NORMAL');

ensureDatabaseSchema(sqlite);

export const db = drizzle(sqlite, { schema });

export function checkDatabaseHealth(): { connected: boolean; journalMode: string } {
  try {
    const row = sqlite.pragma('journal_mode', { simple: true });
    return {
      connected: true,
      journalMode: typeof row === 'string' ? row : String(row),
    };
  } catch {
    return {
      connected: false,
      journalMode: 'unknown',
    };
  }
}
