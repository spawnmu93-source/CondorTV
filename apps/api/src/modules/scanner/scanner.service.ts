import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { and, eq, inArray } from 'drizzle-orm';
import type { LibraryRootDto, MediaType, ScanResultDto } from '@condortv/shared';
import { db } from '../../db/index.js';
import { episodes, libraryRoots, mediaFiles, mediaRequests, titles } from '../../db/schema.js';
import { AppError } from '../auth/auth.service.js';
import { cacheTmdbImage } from '../tmdb/image-cache.js';
import {
  extractYear,
  getMovieDetailsFromTmdb,
  getTvDetailsFromTmdb,
  getTvSeasonFromTmdb,
  searchMovieOnTmdb,
  searchTvOnTmdb,
  type TmdbSeasonEpisode,
} from '../tmdb/tmdb.service.js';
import { probeVideoFile } from './ffprobe.js';
import { parseEpisodeFilename, parseMovieFilename } from './parser.js';

const VIDEO_EXTENSIONS = new Set(['.mp4', '.m4v']);
const IGNORED_DIRS = new Set(['$RECYCLE.BIN', 'System Volume Information', '@eaDir', '.Trash']);

let scanInProgress = false;

export function toLibraryRootDto(row: typeof libraryRoots.$inferSelect): LibraryRootDto {
  return {
    id: row.id,
    label: row.label,
    path: row.path,
    mediaType: row.mediaType,
    isEnabled: row.isEnabled,
    lastScannedAt: row.lastScannedAt,
    createdAt: row.createdAt,
  };
}

interface DiscoveredFile {
  fullPath: string;
  relativePath: string;
  sizeBytes: number;
  mtimeIso: string;
}

async function walkVideoFiles(rootPath: string): Promise<DiscoveredFile[]> {
  const results: DiscoveredFile[] = [];

  async function walk(currentDir: string): Promise<void> {
    const entries = await fs.readdir(currentDir, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.name.startsWith('.') || IGNORED_DIRS.has(entry.name)) {
        continue;
      }
      const fullPath = path.join(currentDir, entry.name);
      if (entry.isDirectory()) {
        await walk(fullPath);
      } else if (entry.isFile()) {
        const ext = path.extname(entry.name).toLowerCase();
        if (!VIDEO_EXTENSIONS.has(ext)) continue;
        const stat = await fs.stat(fullPath);
        results.push({
          fullPath,
          relativePath: path.relative(rootPath, fullPath),
          sizeBytes: stat.size,
          mtimeIso: stat.mtime.toISOString(),
        });
      }
    }
  }

  await walk(rootPath);
  return results;
}

function markMatchingRequestsAvailable(mediaType: MediaType, tmdbId: number): void {
  db.update(mediaRequests)
    .set({
      status: 'AVAILABLE',
      updatedAt: new Date().toISOString(),
    })
    .where(
      and(
        eq(mediaRequests.mediaType, mediaType),
        eq(mediaRequests.tmdbId, tmdbId),
        inArray(mediaRequests.status, ['PENDING', 'APPROVED']),
      ),
    )
    .run();
}

async function upsertMovieTitleByTmdbId(
  tmdbId: number,
): Promise<{ title: typeof titles.$inferSelect; created: boolean }> {
  const existing = db
    .select()
    .from(titles)
    .where(and(eq(titles.type, 'MOVIE'), eq(titles.tmdbId, tmdbId)))
    .get();
  if (existing) {
    markMatchingRequestsAvailable('MOVIE', tmdbId);
    return { title: existing, created: false };
  }

  const details = await getMovieDetailsFromTmdb(tmdbId);
  const [posterPath, backdropPath] = await Promise.all([
    cacheTmdbImage(details.poster_path, 'posters'),
    cacheTmdbImage(details.backdrop_path, 'backdrops'),
  ]);

  const id = crypto.randomUUID();
  const genres = (details.genres ?? []).map((g) => g.name);

  db.insert(titles)
    .values({
      id,
      type: 'MOVIE',
      tmdbId: details.id,
      title: details.title,
      originalTitle: details.original_title || null,
      overview: details.overview || null,
      releaseYear: extractYear(details.release_date),
      genresJson: JSON.stringify(genres),
      posterPath,
      backdropPath,
      tmdbRating: details.vote_average ? Number(details.vote_average.toFixed(1)) : null,
      runtimeMin: details.runtime ?? null,
    })
    .run();

  markMatchingRequestsAvailable('MOVIE', tmdbId);
  return {
    title: db.select().from(titles).where(eq(titles.id, id)).get()!,
    created: true,
  };
}

async function upsertSeriesTitleByTmdbId(
  tmdbId: number,
): Promise<{ title: typeof titles.$inferSelect; created: boolean }> {
  const existing = db
    .select()
    .from(titles)
    .where(and(eq(titles.type, 'SERIES'), eq(titles.tmdbId, tmdbId)))
    .get();
  if (existing) {
    markMatchingRequestsAvailable('SERIES', tmdbId);
    return { title: existing, created: false };
  }

  const details = await getTvDetailsFromTmdb(tmdbId);
  const [posterPath, backdropPath] = await Promise.all([
    cacheTmdbImage(details.poster_path, 'posters'),
    cacheTmdbImage(details.backdrop_path, 'backdrops'),
  ]);

  const id = crypto.randomUUID();
  const genres = (details.genres ?? []).map((g) => g.name);
  const runtimeMin = details.episode_run_time?.[0] ?? null;

  db.insert(titles)
    .values({
      id,
      type: 'SERIES',
      tmdbId: details.id,
      title: details.name,
      originalTitle: details.original_name || null,
      overview: details.overview || null,
      releaseYear: extractYear(details.first_air_date),
      genresJson: JSON.stringify(genres),
      posterPath,
      backdropPath,
      tmdbRating: details.vote_average ? Number(details.vote_average.toFixed(1)) : null,
      runtimeMin,
    })
    .run();

  markMatchingRequestsAvailable('SERIES', tmdbId);
  return {
    title: db.select().from(titles).where(eq(titles.id, id)).get()!,
    created: true,
  };
}

export async function scanLibraryRoots(targetRootId?: string): Promise<ScanResultDto> {
  if (scanInProgress) {
    throw new AppError(409, 'ScanInProgress', 'Ya hay un escaneo de biblioteca en curso');
  }

  scanInProgress = true;
  const startedAt = Date.now();
  const stats: ScanResultDto = {
    scannedFiles: 0,
    skippedUnchanged: 0,
    addedTitles: 0,
    addedEpisodes: 0,
    updatedFiles: 0,
    missingFiles: 0,
    errors: [],
    durationMs: 0,
  };

  const movieSearchCache = new Map<string, number | null>();
  const seriesSearchCache = new Map<string, number | null>();
  const seasonCache = new Map<string, TmdbSeasonEpisode[]>();

  try {
    const roots = targetRootId
      ? db.select().from(libraryRoots).where(eq(libraryRoots.id, targetRootId)).all()
      : db.select().from(libraryRoots).where(eq(libraryRoots.isEnabled, true)).all();

    if (roots.length === 0) {
      return stats;
    }

    for (const root of roots) {
      let discovered: DiscoveredFile[] = [];
      try {
        await fs.access(root.path);
        discovered = await walkVideoFiles(root.path);
      } catch (err) {
        stats.errors.push(
          `[${root.label}] No se pudo acceder a "${root.path}": ${err instanceof Error ? err.message : 'Error de disco'}`,
        );
        continue;
      }

      const existingRows = db
        .select()
        .from(mediaFiles)
        .where(eq(mediaFiles.libraryRootId, root.id))
        .all();
      const existingByRel = new Map(existingRows.map((row) => [row.relativePath, row]));
      const seenRelPaths = new Set<string>();

      for (const file of discovered) {
        stats.scannedFiles += 1;
        seenRelPaths.add(file.relativePath);

        const prev = existingByRel.get(file.relativePath);
        if (
          prev &&
          prev.status === 'AVAILABLE' &&
          prev.sizeBytes === file.sizeBytes &&
          prev.fileMtime === file.mtimeIso
        ) {
          stats.skippedUnchanged += 1;
          continue;
        }

        try {
          let titleRow: typeof titles.$inferSelect | null = null;
          let episodeId: string | null = null;

          if (root.mediaType === 'MOVIE') {
            const parsed = parseMovieFilename(file.relativePath);
            if (!parsed.title) {
              stats.errors.push(`[${root.label}] No se pudo inferir título de "${file.relativePath}"`);
              continue;
            }

            const cacheKey = `${parsed.title.toLowerCase()}::${parsed.year ?? ''}`;
            let tmdbId = movieSearchCache.get(cacheKey);
            if (tmdbId === undefined) {
              const found = await searchMovieOnTmdb(parsed.title, parsed.year);
              tmdbId = found ? found.id : null;
              movieSearchCache.set(cacheKey, tmdbId);
            }

            if (!tmdbId) {
              stats.errors.push(
                `[${root.label}] Sin coincidencia en TMDB para película "${parsed.title}" (${file.relativePath})`,
              );
              continue;
            }

            const upserted = await upsertMovieTitleByTmdbId(tmdbId);
            titleRow = upserted.title;
            if (upserted.created) stats.addedTitles += 1;
          } else {
            const parsed = parseEpisodeFilename(file.relativePath);
            if (!parsed) {
              stats.errors.push(
                `[${root.label}] No se detectó patrón SxxExx en "${file.relativePath}"`,
              );
              continue;
            }

            const cacheKey = `${parsed.seriesTitle.toLowerCase()}::${parsed.year ?? ''}`;
            let tmdbId = seriesSearchCache.get(cacheKey);
            if (tmdbId === undefined) {
              const found = await searchTvOnTmdb(parsed.seriesTitle, parsed.year);
              tmdbId = found ? found.id : null;
              seriesSearchCache.set(cacheKey, tmdbId);
            }

            if (!tmdbId) {
              stats.errors.push(
                `[${root.label}] Sin coincidencia en TMDB para serie "${parsed.seriesTitle}" (${file.relativePath})`,
              );
              continue;
            }

            const upserted = await upsertSeriesTitleByTmdbId(tmdbId);
            titleRow = upserted.title;
            if (upserted.created) stats.addedTitles += 1;

            let epRow = db
              .select()
              .from(episodes)
              .where(
                and(
                  eq(episodes.titleId, titleRow.id),
                  eq(episodes.seasonNumber, parsed.seasonNumber),
                  eq(episodes.episodeNumber, parsed.episodeNumber),
                ),
              )
              .get();

            if (!epRow) {
              const seasonKey = `${tmdbId}:${parsed.seasonNumber}`;
              let seasonEpisodes = seasonCache.get(seasonKey);
              if (!seasonEpisodes) {
                const seasonData = await getTvSeasonFromTmdb(tmdbId, parsed.seasonNumber);
                seasonEpisodes = seasonData?.episodes ?? [];
                seasonCache.set(seasonKey, seasonEpisodes);
              }

              const tmdbEp = seasonEpisodes.find(
                (e) => e.episode_number === parsed.episodeNumber,
              );
              const stillPath = await cacheTmdbImage(tmdbEp?.still_path, 'stills');
              const newEpId = crypto.randomUUID();

              db.insert(episodes)
                .values({
                  id: newEpId,
                  titleId: titleRow.id,
                  seasonNumber: parsed.seasonNumber,
                  episodeNumber: parsed.episodeNumber,
                  name: tmdbEp?.name || `Episodio ${parsed.episodeNumber}`,
                  overview: tmdbEp?.overview || null,
                  stillPath,
                  runtimeMin: tmdbEp?.runtime ?? titleRow.runtimeMin ?? null,
                })
                .run();

              epRow = db.select().from(episodes).where(eq(episodes.id, newEpId)).get()!;
              stats.addedEpisodes += 1;
            }

            episodeId = epRow.id;
          }

          const probe = await probeVideoFile(file.fullPath);

          if (prev) {
            db.update(mediaFiles)
              .set({
                titleId: titleRow.id,
                episodeId,
                sizeBytes: file.sizeBytes,
                durationSec: probe.durationSec,
                videoCodec: probe.videoCodec,
                audioCodec: probe.audioCodec,
                width: probe.width,
                height: probe.height,
                faststartOk: probe.faststartOk,
                fileMtime: file.mtimeIso,
                status: 'AVAILABLE',
                updatedAt: new Date().toISOString(),
              })
              .where(eq(mediaFiles.id, prev.id))
              .run();
            stats.updatedFiles += 1;
          } else {
            db.insert(mediaFiles)
              .values({
                id: crypto.randomUUID(),
                libraryRootId: root.id,
                titleId: titleRow.id,
                episodeId,
                relativePath: file.relativePath,
                sizeBytes: file.sizeBytes,
                durationSec: probe.durationSec,
                videoCodec: probe.videoCodec,
                audioCodec: probe.audioCodec,
                width: probe.width,
                height: probe.height,
                faststartOk: probe.faststartOk,
                fileMtime: file.mtimeIso,
                status: 'AVAILABLE',
              })
              .run();
            stats.updatedFiles += 1;
          }
        } catch (err) {
          stats.errors.push(
            `[${root.label}] Error procesando "${file.relativePath}": ${err instanceof Error ? err.message : 'Error desconocido'}`,
          );
        }
      }

      // Mark disappeared files as MISSING without deleting user watch history
      for (const oldRow of existingRows) {
        if (!seenRelPaths.has(oldRow.relativePath) && oldRow.status !== 'MISSING') {
          db.update(mediaFiles)
            .set({ status: 'MISSING', updatedAt: new Date().toISOString() })
            .where(eq(mediaFiles.id, oldRow.id))
            .run();
          stats.missingFiles += 1;
        }
      }

      db.update(libraryRoots)
        .set({ lastScannedAt: new Date().toISOString() })
        .where(eq(libraryRoots.id, root.id))
        .run();
    }

    return stats;
  } finally {
    stats.durationMs = Date.now() - startedAt;
    scanInProgress = false;
  }
}

export async function rematchTitleTmdb(titleId: string, newTmdbId: number): Promise<void> {
  const existing = db.select().from(titles).where(eq(titles.id, titleId)).get();
  if (!existing) {
    throw new AppError(404, 'TitleNotFound', 'Título no encontrado');
  }

  if (existing.type === 'MOVIE') {
    const details = await getMovieDetailsFromTmdb(newTmdbId);
    const [posterPath, backdropPath] = await Promise.all([
      cacheTmdbImage(details.poster_path, 'posters'),
      cacheTmdbImage(details.backdrop_path, 'backdrops'),
    ]);
    db.update(titles)
      .set({
        tmdbId: details.id,
        title: details.title,
        originalTitle: details.original_title || null,
        overview: details.overview || null,
        releaseYear: extractYear(details.release_date),
        genresJson: JSON.stringify((details.genres ?? []).map((g) => g.name)),
        posterPath,
        backdropPath,
        tmdbRating: details.vote_average ? Number(details.vote_average.toFixed(1)) : null,
        runtimeMin: details.runtime ?? null,
        updatedAt: new Date().toISOString(),
      })
      .where(eq(titles.id, titleId))
      .run();
  } else {
    const details = await getTvDetailsFromTmdb(newTmdbId);
    const [posterPath, backdropPath] = await Promise.all([
      cacheTmdbImage(details.poster_path, 'posters'),
      cacheTmdbImage(details.backdrop_path, 'backdrops'),
    ]);
    db.update(titles)
      .set({
        tmdbId: details.id,
        title: details.name,
        originalTitle: details.original_name || null,
        overview: details.overview || null,
        releaseYear: extractYear(details.first_air_date),
        genresJson: JSON.stringify((details.genres ?? []).map((g) => g.name)),
        posterPath,
        backdropPath,
        tmdbRating: details.vote_average ? Number(details.vote_average.toFixed(1)) : null,
        runtimeMin: details.episode_run_time?.[0] ?? null,
        updatedAt: new Date().toISOString(),
      })
      .where(eq(titles.id, titleId))
      .run();
  }
}
