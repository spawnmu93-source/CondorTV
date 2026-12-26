import { env } from '../../config/env.js';
import { AppError } from '../auth/auth.service.js';

const TMDB_BASE = 'https://api.themoviedb.org/3';

export interface TmdbMovieResult {
  id: number;
  title: string;
  original_title: string;
  overview: string;
  release_date?: string;
  poster_path: string | null;
  backdrop_path: string | null;
  vote_average?: number;
  runtime?: number | null;
  genres?: { id: number; name: string }[];
}

export interface TmdbTvResult {
  id: number;
  name: string;
  original_name: string;
  overview: string;
  first_air_date?: string;
  poster_path: string | null;
  backdrop_path: string | null;
  vote_average?: number;
  episode_run_time?: number[];
  genres?: { id: number; name: string }[];
}

export interface TmdbSeasonEpisode {
  episode_number: number;
  season_number: number;
  name: string;
  overview: string;
  still_path: string | null;
  runtime: number | null;
}

export interface TmdbSeasonResponse {
  season_number: number;
  episodes: TmdbSeasonEpisode[];
}

async function tmdbFetch<T>(
  endpoint: string,
  params: Record<string, string | number | undefined> = {},
): Promise<T> {
  const apiKey = env.TMDB_API_KEY.trim();
  if (!apiKey) {
    throw new AppError(400, 'TmdbKeyMissing', 'Falta configurar TMDB_API_KEY en el archivo .env');
  }

  const isBearer = apiKey.startsWith('eyJ');
  const url = new URL(`${TMDB_BASE}${endpoint}`);

  if (!isBearer) {
    url.searchParams.set('api_key', apiKey);
  }
  if (!params.language) {
    url.searchParams.set('language', 'es-MX');
  }

  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== '') {
      url.searchParams.set(k, String(v));
    }
  }

  const response = await fetch(url.toString(), {
    headers: {
      Accept: 'application/json',
      ...(isBearer ? { Authorization: `Bearer ${apiKey}` } : {}),
    },
  });

  if (!response.ok) {
    throw new AppError(
      502,
      'TmdbError',
      `TMDB respondió HTTP ${response.status} en ${endpoint}`,
    );
  }

  return (await response.json()) as T;
}

export function extractYear(dateStr?: string | null): number | null {
  if (!dateStr) return null;
  const match = /^(\d{4})/.exec(dateStr);
  return match ? Number(match[1]) : null;
}

export async function searchMovieOnTmdb(
  query: string,
  year?: number | null,
): Promise<TmdbMovieResult | null> {
  const data = await tmdbFetch<{ results: TmdbMovieResult[] }>('/search/movie', {
    query,
    year: year ?? undefined,
    include_adult: 'false',
  });
  if (data.results.length > 0) {
    return data.results[0] ?? null;
  }
  // Retry without year filter if year was slightly off
  if (year) {
    const fallback = await tmdbFetch<{ results: TmdbMovieResult[] }>('/search/movie', {
      query,
      include_adult: 'false',
    });
    return fallback.results[0] ?? null;
  }
  return null;
}

export async function getMovieDetailsFromTmdb(tmdbId: number): Promise<TmdbMovieResult> {
  const details = await tmdbFetch<TmdbMovieResult>(`/movie/${tmdbId}`, { language: 'es-MX' });
  if (!details.overview) {
    const esFallback = await tmdbFetch<TmdbMovieResult>(`/movie/${tmdbId}`, { language: 'es-ES' });
    if (esFallback.overview) {
      details.overview = esFallback.overview;
    }
  }
  return details;
}

export async function searchTvOnTmdb(
  query: string,
  year?: number | null,
): Promise<TmdbTvResult | null> {
  const data = await tmdbFetch<{ results: TmdbTvResult[] }>('/search/tv', {
    query,
    first_air_date_year: year ?? undefined,
    include_adult: 'false',
  });
  if (data.results.length > 0) {
    return data.results[0] ?? null;
  }
  if (year) {
    const fallback = await tmdbFetch<{ results: TmdbTvResult[] }>('/search/tv', {
      query,
      include_adult: 'false',
    });
    return fallback.results[0] ?? null;
  }
  return null;
}

export async function getTvDetailsFromTmdb(tmdbId: number): Promise<TmdbTvResult> {
  const details = await tmdbFetch<TmdbTvResult>(`/tv/${tmdbId}`, { language: 'es-MX' });
  if (!details.overview) {
    const esFallback = await tmdbFetch<TmdbTvResult>(`/tv/${tmdbId}`, { language: 'es-ES' });
    if (esFallback.overview) {
      details.overview = esFallback.overview;
    }
  }
  return details;
}

export async function getTvSeasonFromTmdb(
  tmdbId: number,
  seasonNumber: number,
): Promise<TmdbSeasonResponse | null> {
  try {
    return await tmdbFetch<TmdbSeasonResponse>(`/tv/${tmdbId}/season/${seasonNumber}`, {
      language: 'es-MX',
    });
  } catch {
    return null;
  }
}

export interface TmdbSearchRawItem {
  tmdbId: number;
  mediaType: 'MOVIE' | 'SERIES';
  title: string;
  originalTitle: string | null;
  overview: string | null;
  releaseYear: number | null;
  posterUrl: string | null;
  tmdbRating: number | null;
}

export async function searchTmdbForRequests(
  query: string,
  mediaType?: 'MOVIE' | 'SERIES',
): Promise<TmdbSearchRawItem[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];

  const results: TmdbSearchRawItem[] = [];

  if (!mediaType || mediaType === 'MOVIE') {
    const movies = await tmdbFetch<{ results: TmdbMovieResult[] }>('/search/movie', {
      query: trimmed,
      include_adult: 'false',
    });
    for (const m of movies.results.slice(0, 12)) {
      results.push({
        tmdbId: m.id,
        mediaType: 'MOVIE',
        title: m.title,
        originalTitle: m.original_title || null,
        overview: m.overview || null,
        releaseYear: extractYear(m.release_date),
        posterUrl: m.poster_path ? `https://image.tmdb.org/t/p/w342${m.poster_path}` : null,
        tmdbRating: m.vote_average ? Number(m.vote_average.toFixed(1)) : null,
      });
    }
  }

  if (!mediaType || mediaType === 'SERIES') {
    const series = await tmdbFetch<{ results: TmdbTvResult[] }>('/search/tv', {
      query: trimmed,
      include_adult: 'false',
    });
    for (const s of series.results.slice(0, 12)) {
      results.push({
        tmdbId: s.id,
        mediaType: 'SERIES',
        title: s.name,
        originalTitle: s.original_name || null,
        overview: s.overview || null,
        releaseYear: extractYear(s.first_air_date),
        posterUrl: s.poster_path ? `https://image.tmdb.org/t/p/w342${s.poster_path}` : null,
        tmdbRating: s.vote_average ? Number(s.vote_average.toFixed(1)) : null,
      });
    }
  }

  return results;
}
