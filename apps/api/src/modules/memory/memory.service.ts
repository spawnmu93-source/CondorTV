import crypto from 'node:crypto';
import { and, asc, desc, eq } from 'drizzle-orm';
import type {
  ContinueWatchingItemDto,
  EpisodeDto,
  ResumeTargetDto,
  TitleCardDto,
  WatchProgressDto,
} from '@condortv/shared';
import { db } from '../../db/index.js';
import { episodes, mediaFiles, titles, watchProgress, watchlist } from '../../db/schema.js';
import { AppError } from '../auth/auth.service.js';

const COMPLETION_THRESHOLD = 0.9;

function computeProgressPercent(positionSec: number, durationSec: number, isCompleted: boolean): number {
  if (isCompleted) return 100;
  if (durationSec <= 0) return 0;
  return Math.min(100, Math.max(0, Math.round((positionSec / durationSec) * 100)));
}

export function toWatchProgressDto(row: typeof watchProgress.$inferSelect): WatchProgressDto {
  return {
    titleId: row.titleId,
    episodeId: row.episodeId,
    positionSec: row.positionSec,
    durationSec: row.durationSec,
    isCompleted: row.isCompleted,
    progressPercent: computeProgressPercent(row.positionSec, row.durationSec, row.isCompleted),
    updatedAt: row.updatedAt,
  };
}

export function upsertWatchProgress(input: {
  profileId: string;
  titleId: string;
  episodeId?: string | null;
  positionSec: number;
  durationSec: number;
}): WatchProgressDto {
  const titleRow = db.select().from(titles).where(eq(titles.id, input.titleId)).get();
  if (!titleRow) {
    throw new AppError(404, 'TitleNotFound', 'Título no encontrado');
  }

  const episodeId = input.episodeId ?? null;
  const targetKey = episodeId ?? 'MOVIE';
  const durationSec = Math.max(0, input.durationSec);
  const positionSec = Math.max(0, durationSec > 0 ? Math.min(input.positionSec, durationSec) : input.positionSec);
  const isCompleted = durationSec > 0 && positionSec / durationSec >= COMPLETION_THRESHOLD;
  const nowIso = new Date().toISOString();

  const existing = db
    .select()
    .from(watchProgress)
    .where(
      and(
        eq(watchProgress.profileId, input.profileId),
        eq(watchProgress.titleId, input.titleId),
        eq(watchProgress.targetKey, targetKey),
      ),
    )
    .get();

  if (existing) {
    db.update(watchProgress)
      .set({
        positionSec,
        durationSec,
        isCompleted,
        updatedAt: nowIso,
      })
      .where(eq(watchProgress.id, existing.id))
      .run();

    const updated = db.select().from(watchProgress).where(eq(watchProgress.id, existing.id)).get()!;
    return toWatchProgressDto(updated);
  }

  const id = crypto.randomUUID();
  db.insert(watchProgress)
    .values({
      id,
      profileId: input.profileId,
      titleId: input.titleId,
      episodeId,
      targetKey,
      positionSec,
      durationSec,
      isCompleted,
      updatedAt: nowIso,
    })
    .run();

  const created = db.select().from(watchProgress).where(eq(watchProgress.id, id)).get()!;
  return toWatchProgressDto(created);
}

export function clearTitleProgress(profileId: string, titleId: string): void {
  db.delete(watchProgress)
    .where(and(eq(watchProgress.profileId, profileId), eq(watchProgress.titleId, titleId)))
    .run();
}

export function isTitleInWatchlist(profileId: string, titleId: string): boolean {
  const row = db
    .select()
    .from(watchlist)
    .where(and(eq(watchlist.profileId, profileId), eq(watchlist.titleId, titleId)))
    .get();
  return Boolean(row);
}

export function addToWatchlist(profileId: string, titleId: string): void {
  const titleRow = db.select().from(titles).where(eq(titles.id, titleId)).get();
  if (!titleRow) {
    throw new AppError(404, 'TitleNotFound', 'Título no encontrado');
  }

  const existing = db
    .select()
    .from(watchlist)
    .where(and(eq(watchlist.profileId, profileId), eq(watchlist.titleId, titleId)))
    .get();

  if (!existing) {
    db.insert(watchlist)
      .values({
        id: crypto.randomUUID(),
        profileId,
        titleId,
      })
      .run();
  }
}

export function removeFromWatchlist(profileId: string, titleId: string): void {
  db.delete(watchlist)
    .where(and(eq(watchlist.profileId, profileId), eq(watchlist.titleId, titleId)))
    .run();
}

export function getWatchlistTitleCards(
  profileId: string,
  toCard: (row: typeof titles.$inferSelect) => TitleCardDto,
  availableTitleIds: Set<string>,
): TitleCardDto[] {
  const rows = db
    .select()
    .from(watchlist)
    .where(eq(watchlist.profileId, profileId))
    .orderBy(desc(watchlist.addedAt))
    .all();

  const cards: TitleCardDto[] = [];
  for (const row of rows) {
    if (!availableTitleIds.has(row.titleId)) continue;
    const titleRow = db.select().from(titles).where(eq(titles.id, row.titleId)).get();
    if (titleRow) {
      cards.push(toCard(titleRow));
    }
  }
  return cards;
}

export function getProfileProgressForTitle(
  profileId: string,
  titleId: string,
): {
  movieProgress: WatchProgressDto | null;
  episodeProgressMap: Map<string, WatchProgressDto>;
} {
  const rows = db
    .select()
    .from(watchProgress)
    .where(and(eq(watchProgress.profileId, profileId), eq(watchProgress.titleId, titleId)))
    .orderBy(desc(watchProgress.updatedAt))
    .all();

  let movieProgress: WatchProgressDto | null = null;
  const episodeProgressMap = new Map<string, WatchProgressDto>();

  for (const row of rows) {
    const dto = toWatchProgressDto(row);
    if (!row.episodeId) {
      movieProgress = dto;
    } else {
      episodeProgressMap.set(row.episodeId, dto);
    }
  }

  return { movieProgress, episodeProgressMap };
}

export function computeResumeTargetForTitle(
  profileId: string,
  titleRow: typeof titles.$inferSelect,
  movieFileId: string | null,
  availableEpisodes: EpisodeDto[],
): ResumeTargetDto | null {
  if (titleRow.type === 'MOVIE') {
    if (!movieFileId) return null;
    const { movieProgress } = getProfileProgressForTitle(profileId, titleRow.id);
    const pos =
      movieProgress && !movieProgress.isCompleted && movieProgress.positionSec >= 5
        ? movieProgress.positionSec
        : 0;
    return {
      mediaFileId: movieFileId,
      episodeId: null,
      seasonNumber: null,
      episodeNumber: null,
      episodeName: null,
      positionSec: pos,
      durationSec: movieProgress?.durationSec ?? 0,
      isNextEpisode: false,
    };
  }

  if (availableEpisodes.length === 0) return null;

  const latestProgress = db
    .select()
    .from(watchProgress)
    .where(and(eq(watchProgress.profileId, profileId), eq(watchProgress.titleId, titleRow.id)))
    .orderBy(desc(watchProgress.updatedAt))
    .get();

  if (!latestProgress || !latestProgress.episodeId) {
    const firstEp = availableEpisodes[0]!;
    return {
      mediaFileId: firstEp.mediaFile!.id,
      episodeId: firstEp.id,
      seasonNumber: firstEp.seasonNumber,
      episodeNumber: firstEp.episodeNumber,
      episodeName: firstEp.name,
      positionSec: 0,
      durationSec: firstEp.mediaFile?.durationSec ?? 0,
      isNextEpisode: false,
    };
  }

  const currentIdx = availableEpisodes.findIndex((e) => e.id === latestProgress.episodeId);
  if (currentIdx === -1) {
    const firstEp = availableEpisodes[0]!;
    return {
      mediaFileId: firstEp.mediaFile!.id,
      episodeId: firstEp.id,
      seasonNumber: firstEp.seasonNumber,
      episodeNumber: firstEp.episodeNumber,
      episodeName: firstEp.name,
      positionSec: 0,
      durationSec: firstEp.mediaFile?.durationSec ?? 0,
      isNextEpisode: false,
    };
  }

  const currentEp = availableEpisodes[currentIdx]!;
  if (!latestProgress.isCompleted) {
    return {
      mediaFileId: currentEp.mediaFile!.id,
      episodeId: currentEp.id,
      seasonNumber: currentEp.seasonNumber,
      episodeNumber: currentEp.episodeNumber,
      episodeName: currentEp.name,
      positionSec: latestProgress.positionSec >= 5 ? latestProgress.positionSec : 0,
      durationSec: latestProgress.durationSec || (currentEp.mediaFile?.durationSec ?? 0),
      isNextEpisode: false,
    };
  }

  const nextEp = availableEpisodes[currentIdx + 1];
  if (nextEp) {
    return {
      mediaFileId: nextEp.mediaFile!.id,
      episodeId: nextEp.id,
      seasonNumber: nextEp.seasonNumber,
      episodeNumber: nextEp.episodeNumber,
      episodeName: nextEp.name,
      positionSec: 0,
      durationSec: nextEp.mediaFile?.durationSec ?? 0,
      isNextEpisode: true,
    };
  }

  // All available episodes watched: offer first episode cleanly
  const firstEp = availableEpisodes[0]!;
  return {
    mediaFileId: firstEp.mediaFile!.id,
    episodeId: firstEp.id,
    seasonNumber: firstEp.seasonNumber,
    episodeNumber: firstEp.episodeNumber,
    episodeName: firstEp.name,
    positionSec: 0,
    durationSec: firstEp.mediaFile?.durationSec ?? 0,
    isNextEpisode: false,
  };
}

export function getContinueWatchingItems(
  profileId: string,
  toCard: (row: typeof titles.$inferSelect) => TitleCardDto,
): ContinueWatchingItemDto[] {
  const rows = db
    .select()
    .from(watchProgress)
    .where(eq(watchProgress.profileId, profileId))
    .orderBy(desc(watchProgress.updatedAt))
    .all();

  const seenTitleIds = new Set<string>();
  const items: ContinueWatchingItemDto[] = [];

  for (const row of rows) {
    if (seenTitleIds.has(row.titleId)) continue;
    seenTitleIds.add(row.titleId);

    const titleRow = db.select().from(titles).where(eq(titles.id, row.titleId)).get();
    if (!titleRow) continue;

    if (titleRow.type === 'MOVIE') {
      if (row.isCompleted || row.positionSec < 5) continue;

      const file = db
        .select()
        .from(mediaFiles)
        .where(and(eq(mediaFiles.titleId, titleRow.id), eq(mediaFiles.status, 'AVAILABLE')))
        .get();
      if (!file) continue;

      const durationSec = row.durationSec || file.durationSec || 0;
      items.push({
        title: toCard(titleRow),
        episode: null,
        mediaFileId: file.id,
        positionSec: row.positionSec,
        durationSec,
        progressPercent: computeProgressPercent(row.positionSec, durationSec, false),
        isNextEpisode: false,
        updatedAt: row.updatedAt,
      });
    } else {
      const epRows = db
        .select()
        .from(episodes)
        .where(eq(episodes.titleId, titleRow.id))
        .orderBy(asc(episodes.seasonNumber), asc(episodes.episodeNumber))
        .all();

      const files = db
        .select()
        .from(mediaFiles)
        .where(and(eq(mediaFiles.titleId, titleRow.id), eq(mediaFiles.status, 'AVAILABLE')))
        .all();
      const fileByEpId = new Map(files.filter((f) => f.episodeId).map((f) => [f.episodeId!, f]));

      const availableEps = epRows.filter((e) => fileByEpId.has(e.id));
      if (availableEps.length === 0) continue;

      const currentIdx = availableEps.findIndex((e) => e.id === row.episodeId);
      if (currentIdx === -1) continue;

      let targetEp = availableEps[currentIdx]!;
      let isNextEpisode = false;
      let positionSec = row.positionSec;
      let durationSec = row.durationSec;

      if (row.isCompleted) {
        const nextEp = availableEps[currentIdx + 1];
        if (!nextEp) continue;
        targetEp = nextEp;
        isNextEpisode = true;
        positionSec = 0;
        durationSec = fileByEpId.get(nextEp.id)?.durationSec ?? 0;
      } else if (positionSec < 5) {
        continue;
      }

      const targetFile = fileByEpId.get(targetEp.id)!;
      const finalDuration = durationSec || targetFile.durationSec || 0;

      items.push({
        title: toCard(titleRow),
        episode: {
          id: targetEp.id,
          titleId: targetEp.titleId,
          seasonNumber: targetEp.seasonNumber,
          episodeNumber: targetEp.episodeNumber,
          name: targetEp.name,
          overview: targetEp.overview,
          stillUrl: targetEp.stillPath,
          runtimeMin: targetEp.runtimeMin,
          mediaFile: {
            id: targetFile.id,
            sizeBytes: targetFile.sizeBytes,
            durationSec: targetFile.durationSec,
            videoCodec: targetFile.videoCodec,
            audioCodec: targetFile.audioCodec,
            width: targetFile.width,
            height: targetFile.height,
            faststartOk: targetFile.faststartOk,
            status: targetFile.status,
          },
        },
        mediaFileId: targetFile.id,
        positionSec,
        durationSec: finalDuration,
        progressPercent: computeProgressPercent(positionSec, finalDuration, false),
        isNextEpisode,
        updatedAt: row.updatedAt,
      });
    }

    if (items.length >= 20) break;
  }

  return items;
}
