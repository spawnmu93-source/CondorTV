import { asc, desc, eq } from 'drizzle-orm';
import type {
  CatalogHomeResponse,
  EpisodeDto,
  MediaFileInfoDto,
  MediaType,
  TitleCardDto,
  TitleDetailDto,
} from '@condortv/shared';
import { db } from '../../db/index.js';
import { episodes, mediaFiles, titles } from '../../db/schema.js';
import { AppError } from '../auth/auth.service.js';
import {
  computeResumeTargetForTitle,
  getContinueWatchingItems,
  getProfileProgressForTitle,
  getWatchlistTitleCards,
  isTitleInWatchlist,
} from '../memory/memory.service.js';

function parseGenres(genresJson: string): string[] {
  try {
    const parsed = JSON.parse(genresJson) as unknown;
    return Array.isArray(parsed) ? parsed.filter((g): g is string => typeof g === 'string') : [];
  } catch {
    return [];
  }
}

export function toTitleCardDto(row: typeof titles.$inferSelect): TitleCardDto {
  return {
    id: row.id,
    type: row.type,
    tmdbId: row.tmdbId,
    title: row.title,
    releaseYear: row.releaseYear,
    posterUrl: row.posterPath,
    backdropUrl: row.backdropPath,
    genres: parseGenres(row.genresJson),
    tmdbRating: row.tmdbRating,
    runtimeMin: row.runtimeMin,
    createdAt: row.createdAt,
  };
}

function toMediaFileInfoDto(row: typeof mediaFiles.$inferSelect): MediaFileInfoDto {
  return {
    id: row.id,
    sizeBytes: row.sizeBytes,
    durationSec: row.durationSec,
    videoCodec: row.videoCodec,
    audioCodec: row.audioCodec,
    width: row.width,
    height: row.height,
    faststartOk: row.faststartOk,
    status: row.status,
  };
}

function getAvailableTitleIds(): Set<string> {
  const rows = db
    .select({ titleId: mediaFiles.titleId })
    .from(mediaFiles)
    .where(eq(mediaFiles.status, 'AVAILABLE'))
    .all();
  return new Set(rows.map((r) => r.titleId));
}

export function getCatalogHome(profileId?: string | null): CatalogHomeResponse {
  const availableIds = getAvailableTitleIds();
  const allTitles = db
    .select()
    .from(titles)
    .orderBy(desc(titles.createdAt))
    .all()
    .filter((t) => availableIds.has(t.id));

  const cards = allTitles.map(toTitleCardDto);
  const featured = cards.find((c) => c.backdropUrl) ?? cards[0] ?? null;
  const recent = cards.slice(0, 20);
  const movies = cards.filter((c) => c.type === 'MOVIE').slice(0, 24);
  const series = cards.filter((c) => c.type === 'SERIES').slice(0, 24);

  const genreMap = new Map<string, TitleCardDto[]>();
  for (const card of cards) {
    for (const genre of card.genres) {
      const list = genreMap.get(genre) ?? [];
      if (list.length < 20) {
        list.push(card);
        genreMap.set(genre, list);
      }
    }
  }

  const genres = Array.from(genreMap.entries())
    .sort((a, b) => b[1].length - a[1].length)
    .slice(0, 6)
    .map(([genre, items]) => ({ genre, items }));

  const continueWatching = profileId ? getContinueWatchingItems(profileId, toTitleCardDto) : [];
  const watchlist = profileId
    ? getWatchlistTitleCards(profileId, toTitleCardDto, availableIds)
    : [];

  return {
    featured,
    continueWatching,
    watchlist,
    recent,
    movies,
    series,
    genres,
    totalCount: cards.length,
  };
}

export function searchCatalogTitles(filters: {
  type?: MediaType;
  genre?: string;
  q?: string;
}): TitleCardDto[] {
  const availableIds = getAvailableTitleIds();
  let list = db
    .select()
    .from(titles)
    .orderBy(desc(titles.createdAt))
    .all()
    .filter((t) => availableIds.has(t.id))
    .map(toTitleCardDto);

  if (filters.type) {
    list = list.filter((t) => t.type === filters.type);
  }
  if (filters.genre) {
    const targetGenre = filters.genre.toLowerCase();
    list = list.filter((t) => t.genres.some((g) => g.toLowerCase() === targetGenre));
  }
  if (filters.q) {
    const q = filters.q.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (t) =>
          t.title.toLowerCase().includes(q) ||
          (t.releaseYear !== null && String(t.releaseYear).includes(q)),
      );
    }
  }

  return list;
}

export function getTitleDetail(titleId: string, profileId?: string | null): TitleDetailDto {
  const row = db.select().from(titles).where(eq(titles.id, titleId)).get();
  if (!row) {
    throw new AppError(404, 'TitleNotFound', 'Título no encontrado');
  }

  const files = db
    .select()
    .from(mediaFiles)
    .where(eq(mediaFiles.titleId, row.id))
    .all()
    .filter((f) => f.status === 'AVAILABLE');

  const card = toTitleCardDto(row);
  const inWatchlist = profileId ? isTitleInWatchlist(profileId, row.id) : false;

  if (row.type === 'MOVIE') {
    const movieFile = files[0] ? toMediaFileInfoDto(files[0]) : null;
    const resumeTarget = profileId
      ? computeResumeTargetForTitle(profileId, row, movieFile?.id ?? null, [])
      : null;

    return {
      ...card,
      originalTitle: row.originalTitle,
      overview: row.overview,
      mediaFile: movieFile,
      episodes: [],
      inWatchlist,
      resumeTarget,
    };
  }

  const epRows = db
    .select()
    .from(episodes)
    .where(eq(episodes.titleId, row.id))
    .orderBy(asc(episodes.seasonNumber), asc(episodes.episodeNumber))
    .all();

  const fileByEpId = new Map(files.filter((f) => f.episodeId).map((f) => [f.episodeId!, f]));
  const progressInfo = profileId ? getProfileProgressForTitle(profileId, row.id) : null;

  const episodeDtos: EpisodeDto[] = epRows
    .filter((ep) => fileByEpId.has(ep.id))
    .map((ep) => ({
      id: ep.id,
      titleId: ep.titleId,
      seasonNumber: ep.seasonNumber,
      episodeNumber: ep.episodeNumber,
      name: ep.name,
      overview: ep.overview,
      stillUrl: ep.stillPath,
      runtimeMin: ep.runtimeMin,
      mediaFile: toMediaFileInfoDto(fileByEpId.get(ep.id)!),
      progress: progressInfo?.episodeProgressMap.get(ep.id) ?? null,
    }));

  const resumeTarget = profileId
    ? computeResumeTargetForTitle(profileId, row, null, episodeDtos)
    : null;

  return {
    ...card,
    originalTitle: row.originalTitle,
    overview: row.overview,
    mediaFile: null,
    episodes: episodeDtos,
    inWatchlist,
    resumeTarget,
  };
}
