import fs from 'node:fs';
import path from 'node:path';
import { env } from '../../config/env.js';

export type ImageCategory = 'posters' | 'backdrops' | 'stills';

const TMDB_IMAGE_BASE = 'https://image.tmdb.org/t/p';

const SIZE_BY_CATEGORY: Record<ImageCategory, string> = {
  posters: 'w500',
  backdrops: 'w1280',
  stills: 'w500',
};

export function getImagesRootDir(): string {
  const dbDir = path.dirname(path.resolve(process.cwd(), env.DATABASE_PATH));
  const dir = path.join(dbDir, 'images');
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

export async function cacheTmdbImage(
  tmdbPath: string | null | undefined,
  category: ImageCategory,
): Promise<string | null> {
  if (!tmdbPath) return null;

  const cleanName = path.basename(tmdbPath).replace(/[^a-zA-Z0-9._-]/g, '');
  if (!cleanName) return null;

  const categoryDir = path.join(getImagesRootDir(), category);
  fs.mkdirSync(categoryDir, { recursive: true });

  const localFile = path.join(categoryDir, cleanName);
  const publicRoute = `/api/images/${category}/${cleanName}`;

  if (fs.existsSync(localFile)) {
    return publicRoute;
  }

  try {
    const size = SIZE_BY_CATEGORY[category];
    const url = `${TMDB_IMAGE_BASE}/${size}${tmdbPath.startsWith('/') ? tmdbPath : `/${tmdbPath}`}`;
    const response = await fetch(url);
    if (!response.ok) {
      return null;
    }
    const buffer = Buffer.from(await response.arrayBuffer());
    fs.writeFileSync(localFile, buffer);
    return publicRoute;
  } catch {
    return null;
  }
}

export function resolveCachedImagePath(category: string, filename: string): string | null {
  if (category !== 'posters' && category !== 'backdrops' && category !== 'stills') {
    return null;
  }
  if (!/^[a-zA-Z0-9._-]+$/.test(filename)) {
    return null;
  }
  const fullPath = path.join(getImagesRootDir(), category, filename);
  return fs.existsSync(fullPath) ? fullPath : null;
}
