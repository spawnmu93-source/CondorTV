import crypto from 'node:crypto';
import { and, desc, eq } from 'drizzle-orm';
import {
  AvatarKeySchema,
  type AdminUpdateMediaRequest,
  type CreateMediaRequest,
  type MediaRequestDto,
  type MediaType,
  type TmdbSearchCandidateDto,
} from '@condortv/shared';
import { db, sqlite } from '../../db/index.js';
import { mediaFiles, mediaRequests, profiles, requestVotes, titles } from '../../db/schema.js';
import { AppError } from '../auth/auth.service.js';
import {
  extractYear,
  getMovieDetailsFromTmdb,
  getTvDetailsFromTmdb,
  searchTmdbForRequests,
} from '../tmdb/tmdb.service.js';

function getAvailableTitleMap(): Map<string, string> {
  const rows = db
    .select({
      titleId: titles.id,
      type: titles.type,
      tmdbId: titles.tmdbId,
    })
    .from(titles)
    .innerJoin(mediaFiles, eq(mediaFiles.titleId, titles.id))
    .where(eq(mediaFiles.status, 'AVAILABLE'))
    .all();

  const map = new Map<string, string>();
  for (const r of rows) {
    map.set(`${r.type}:${r.tmdbId}`, r.titleId);
  }
  return map;
}

export async function searchTmdbCandidates(
  query: string,
  mediaType?: MediaType,
): Promise<TmdbSearchCandidateDto[]> {
  const raw = await searchTmdbForRequests(query, mediaType);
  const availableMap = getAvailableTitleMap();
  const existingReqs = db.select().from(mediaRequests).all();
  const reqMap = new Map(existingReqs.map((r) => [`${r.mediaType}:${r.tmdbId}`, r]));

  return raw.map((item) => {
    const key = `${item.mediaType}:${item.tmdbId}`;
    const existingReq = reqMap.get(key);
    return {
      tmdbId: item.tmdbId,
      mediaType: item.mediaType,
      title: item.title,
      originalTitle: item.originalTitle,
      overview: item.overview,
      releaseYear: item.releaseYear,
      posterUrl: item.posterUrl,
      tmdbRating: item.tmdbRating,
      inLibraryTitleId: availableMap.get(key) ?? null,
      existingRequestId: existingReq?.id ?? null,
      existingRequestStatus: existingReq?.status ?? null,
    };
  });
}

export function listMediaRequests(activeProfileId: string): MediaRequestDto[] {
  const rows = db
    .select({
      req: mediaRequests,
      requesterName: profiles.name,
      requesterAvatar: profiles.avatarKey,
    })
    .from(mediaRequests)
    .innerJoin(profiles, eq(mediaRequests.requestedByProfileId, profiles.id))
    .orderBy(desc(mediaRequests.createdAt))
    .all();

  const allVotes = db.select().from(requestVotes).all();
  const votesByRequest = new Map<string, Set<string>>();
  for (const v of allVotes) {
    const set = votesByRequest.get(v.requestId) ?? new Set<string>();
    set.add(v.profileId);
    votesByRequest.set(v.requestId, set);
  }

  const availableMap = getAvailableTitleMap();

  const list: MediaRequestDto[] = rows.map(({ req, requesterName, requesterAvatar }) => {
    const voters = votesByRequest.get(req.id) ?? new Set<string>();
    const parsedAvatar = AvatarKeySchema.safeParse(requesterAvatar);
    const key = `${req.mediaType}:${req.tmdbId}`;

    return {
      id: req.id,
      tmdbId: req.tmdbId,
      mediaType: req.mediaType,
      title: req.title,
      posterUrl: req.posterUrl,
      releaseYear: req.releaseYear,
      overview: req.overview,
      requestedByProfileId: req.requestedByProfileId,
      requestedByName: requesterName,
      requestedByAvatarKey: parsedAvatar.success ? parsedAvatar.data : 'condor-arena',
      status: req.status,
      adminNote: req.adminNote,
      votesCount: voters.size,
      hasVoted: voters.has(activeProfileId),
      libraryTitleId: availableMap.get(key) ?? null,
      createdAt: req.createdAt,
      updatedAt: req.updatedAt,
    };
  });

  // Sort active requests first by votes desc, then newest
  return list.sort((a, b) => {
    if (b.votesCount !== a.votesCount) return b.votesCount - a.votesCount;
    return b.createdAt.localeCompare(a.createdAt);
  });
}

export async function createMediaRequest(
  activeProfileId: string,
  input: CreateMediaRequest,
): Promise<MediaRequestDto> {
  const availableMap = getAvailableTitleMap();
  const key = `${input.mediaType}:${input.tmdbId}`;
  if (availableMap.has(key)) {
    throw new AppError(409, 'AlreadyInLibrary', 'Este título ya está disponible en CondorTV');
  }

  const existing = db
    .select()
    .from(mediaRequests)
    .where(and(eq(mediaRequests.mediaType, input.mediaType), eq(mediaRequests.tmdbId, input.tmdbId)))
    .get();

  if (existing) {
    // Support existing request by casting vote if not voted yet
    const alreadyVoted = db
      .select()
      .from(requestVotes)
      .where(and(eq(requestVotes.requestId, existing.id), eq(requestVotes.profileId, activeProfileId)))
      .get();
    if (!alreadyVoted) {
      db.insert(requestVotes)
        .values({
          id: crypto.randomUUID(),
          requestId: existing.id,
          profileId: activeProfileId,
        })
        .run();
    }
    return listMediaRequests(activeProfileId).find((r) => r.id === existing.id)!;
  }

  let title = '';
  let posterUrl: string | null = null;
  let releaseYear: number | null = null;
  let overview: string | null = null;

  if (input.mediaType === 'MOVIE') {
    const details = await getMovieDetailsFromTmdb(input.tmdbId);
    title = details.title;
    posterUrl = details.poster_path ? `https://image.tmdb.org/t/p/w342${details.poster_path}` : null;
    releaseYear = extractYear(details.release_date);
    overview = details.overview || null;
  } else {
    const details = await getTvDetailsFromTmdb(input.tmdbId);
    title = details.name;
    posterUrl = details.poster_path ? `https://image.tmdb.org/t/p/w342${details.poster_path}` : null;
    releaseYear = extractYear(details.first_air_date);
    overview = details.overview || null;
  }

  const requestId = crypto.randomUUID();
  const nowIso = new Date().toISOString();

  const insertTx = sqlite.transaction(() => {
    db.insert(mediaRequests)
      .values({
        id: requestId,
        tmdbId: input.tmdbId,
        mediaType: input.mediaType,
        title,
        posterUrl,
        releaseYear,
        overview,
        requestedByProfileId: activeProfileId,
        status: 'PENDING',
        createdAt: nowIso,
        updatedAt: nowIso,
      })
      .run();

    db.insert(requestVotes)
      .values({
        id: crypto.randomUUID(),
        requestId,
        profileId: activeProfileId,
      })
      .run();
  });

  insertTx();

  return listMediaRequests(activeProfileId).find((r) => r.id === requestId)!;
}

export function toggleRequestVote(requestId: string, activeProfileId: string): MediaRequestDto {
  const existing = db.select().from(mediaRequests).where(eq(mediaRequests.id, requestId)).get();
  if (!existing) {
    throw new AppError(404, 'RequestNotFound', 'Pedido no encontrado');
  }

  const existingVote = db
    .select()
    .from(requestVotes)
    .where(and(eq(requestVotes.requestId, requestId), eq(requestVotes.profileId, activeProfileId)))
    .get();

  if (existingVote) {
    db.delete(requestVotes).where(eq(requestVotes.id, existingVote.id)).run();
  } else {
    db.insert(requestVotes)
      .values({
        id: crypto.randomUUID(),
        requestId,
        profileId: activeProfileId,
      })
      .run();
  }

  return listMediaRequests(activeProfileId).find((r) => r.id === requestId)!;
}

export function deleteMediaRequest(
  requestId: string,
  activeProfileId: string,
  isAdmin: boolean,
): void {
  const existing = db.select().from(mediaRequests).where(eq(mediaRequests.id, requestId)).get();
  if (!existing) {
    throw new AppError(404, 'RequestNotFound', 'Pedido no encontrado');
  }

  if (!isAdmin && existing.requestedByProfileId !== activeProfileId) {
    throw new AppError(403, 'Forbidden', 'Solo podés cancelar tus propios pedidos');
  }

  if (!isAdmin && existing.status !== 'PENDING') {
    throw new AppError(400, 'CannotDeleteProcessed', 'No podés cancelar un pedido ya procesado');
  }

  db.delete(mediaRequests).where(eq(mediaRequests.id, requestId)).run();
}

export function adminUpdateMediaRequest(
  requestId: string,
  input: AdminUpdateMediaRequest,
  adminProfileId: string,
): MediaRequestDto {
  const existing = db.select().from(mediaRequests).where(eq(mediaRequests.id, requestId)).get();
  if (!existing) {
    throw new AppError(404, 'RequestNotFound', 'Pedido no encontrado');
  }

  db.update(mediaRequests)
    .set({
      status: input.status,
      adminNote: input.adminNote === undefined ? existing.adminNote : input.adminNote,
      updatedAt: new Date().toISOString(),
    })
    .where(eq(mediaRequests.id, requestId))
    .run();

  return listMediaRequests(adminProfileId).find((r) => r.id === requestId)!;
}
