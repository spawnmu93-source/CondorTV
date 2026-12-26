import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { and, asc, eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import {
  CreatePlaybackTicketRequestSchema,
  type PlaybackContextDto,
} from '@condortv/shared';
import { db } from '../../db/index.js';
import { episodes, libraryRoots, mediaFiles, titles } from '../../db/schema.js';
import { signStreamTicket, verifyStreamTicket } from '../../utils/crypto.js';
import { parseOrThrow } from '../../utils/validation.js';
import { requireProfile } from '../auth/auth.middleware.js';
import { AppError } from '../auth/auth.service.js';
import { getProfileProgressForTitle } from '../memory/memory.service.js';

function resolveSafeMediaPath(rootPath: string, relativePath: string): string {
  const base = path.resolve(rootPath);
  const full = path.resolve(base, relativePath);
  if (!full.startsWith(base + path.sep) && full !== base) {
    throw new AppError(403, 'InvalidMediaPath', 'Ruta de archivo inválida');
  }
  return full;
}

function parseByteRange(
  rangeHeader: string,
  totalSize: number,
): { start: number; end: number } | null {
  const match = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader.trim());
  if (!match) return null;

  const [, startStr, endStr] = match;
  if (!startStr && !endStr) return null;

  let start: number;
  let end: number;

  if (!startStr) {
    const suffixLength = Number(endStr);
    if (!Number.isFinite(suffixLength) || suffixLength <= 0) return null;
    start = Math.max(0, totalSize - suffixLength);
    end = totalSize - 1;
  } else {
    start = Number(startStr);
    end = endStr ? Number(endStr) : totalSize - 1;
  }

  if (
    !Number.isInteger(start) ||
    !Number.isInteger(end) ||
    start < 0 ||
    end >= totalSize ||
    start > end
  ) {
    return null;
  }

  return { start, end };
}

export async function playbackRoutes(app: FastifyInstance): Promise<void> {
  app.post('/api/playback/ticket', { preHandler: requireProfile }, async (request) => {
    const body = parseOrThrow(CreatePlaybackTicketRequestSchema, request.body);
    const profileId = request.activeProfile!.id;

    const file = db.select().from(mediaFiles).where(eq(mediaFiles.id, body.mediaFileId)).get();
    if (!file || file.status !== 'AVAILABLE') {
      throw new AppError(404, 'MediaFileNotFound', 'El archivo de video no está disponible');
    }

    const titleRow = db.select().from(titles).where(eq(titles.id, file.titleId)).get();
    if (!titleRow) {
      throw new AppError(404, 'TitleNotFound', 'Título no encontrado');
    }

    let episodeRow: typeof episodes.$inferSelect | undefined;
    let nextEpisode: PlaybackContextDto['nextEpisode'] = null;

    if (file.episodeId) {
      episodeRow = db.select().from(episodes).where(eq(episodes.id, file.episodeId)).get();

      const allEps = db
        .select()
        .from(episodes)
        .where(eq(episodes.titleId, titleRow.id))
        .orderBy(asc(episodes.seasonNumber), asc(episodes.episodeNumber))
        .all();

      const availableFiles = db
        .select()
        .from(mediaFiles)
        .where(and(eq(mediaFiles.titleId, titleRow.id), eq(mediaFiles.status, 'AVAILABLE')))
        .all();
      const fileByEpId = new Map(
        availableFiles.filter((f) => f.episodeId).map((f) => [f.episodeId!, f]),
      );

      const currentIdx = allEps.findIndex((e) => e.id === file.episodeId);
      if (currentIdx !== -1) {
        for (let i = currentIdx + 1; i < allEps.length; i++) {
          const candidate = allEps[i]!;
          const candidateFile = fileByEpId.get(candidate.id);
          if (candidateFile) {
            nextEpisode = {
              mediaFileId: candidateFile.id,
              episodeId: candidate.id,
              seasonNumber: candidate.seasonNumber,
              episodeNumber: candidate.episodeNumber,
              name: candidate.name,
            };
            break;
          }
        }
      }
    }

    const { movieProgress, episodeProgressMap } = getProfileProgressForTitle(profileId, titleRow.id);
    const savedProgress = file.episodeId ? episodeProgressMap.get(file.episodeId) : movieProgress;
    const resumePositionSec =
      savedProgress && !savedProgress.isCompleted && savedProgress.positionSec >= 5
        ? savedProgress.positionSec
        : 0;

    const { token, expiresAt } = await signStreamTicket(profileId, file.id);

    const context: PlaybackContextDto = {
      ticket: token,
      streamPath: `/api/stream/${file.id}?ticket=${encodeURIComponent(token)}`,
      expiresAt,
      mediaFileId: file.id,
      titleId: titleRow.id,
      titleType: titleRow.type,
      titleName: titleRow.title,
      backdropUrl: titleRow.backdropPath,
      episodeId: episodeRow?.id ?? null,
      seasonNumber: episodeRow?.seasonNumber ?? null,
      episodeNumber: episodeRow?.episodeNumber ?? null,
      episodeName: episodeRow?.name ?? null,
      resumePositionSec,
      durationSec: file.durationSec,
      nextEpisode,
    };

    return context;
  });

  // Allow <video> element Range requests authenticated via signed ticket query param
  app.get<{ Params: { fileId: string }; Querystring: { ticket?: string } }>(
    '/api/stream/:fileId',
    async (request, reply) => {
      const ticket = request.query.ticket;
      if (!ticket) {
        return reply.code(401).send({ error: 'TicketRequired', message: 'Falta stream ticket' });
      }

      let payload: { profileId: string; mediaFileId: string };
      try {
        payload = await verifyStreamTicket(ticket);
      } catch {
        return reply
          .code(401)
          .send({ error: 'InvalidStreamTicket', message: 'Ticket inválido o expirado' });
      }

      if (payload.mediaFileId !== request.params.fileId) {
        return reply.code(403).send({ error: 'TicketMismatch', message: 'Ticket no autorizado' });
      }

      const file = db.select().from(mediaFiles).where(eq(mediaFiles.id, request.params.fileId)).get();
      if (!file || file.status !== 'AVAILABLE') {
        return reply.code(404).send({ error: 'NotFound', message: 'Archivo no disponible' });
      }

      const root = db
        .select()
        .from(libraryRoots)
        .where(eq(libraryRoots.id, file.libraryRootId))
        .get();
      if (!root) {
        return reply.code(404).send({ error: 'NotFound', message: 'Raíz de biblioteca ausente' });
      }

      const fullPath = resolveSafeMediaPath(root.path, file.relativePath);
      let stat: fs.Stats;
      try {
        stat = await fsp.stat(fullPath);
      } catch {
        return reply.code(404).send({ error: 'FileMissingOnDisk', message: 'Archivo ausente en disco' });
      }

      const totalSize = stat.size;
      const rangeHeader = request.headers.range;

      reply.header('Accept-Ranges', 'bytes');
      reply.header('Content-Type', 'video/mp4');
      reply.header('Cache-Control', 'private, max-age=0');

      if (!rangeHeader) {
        reply.code(200);
        reply.header('Content-Length', totalSize);
        return reply.send(fs.createReadStream(fullPath));
      }

      const parsed = parseByteRange(rangeHeader, totalSize);
      if (!parsed) {
        reply.code(416);
        reply.header('Content-Range', `bytes */${totalSize}`);
        return reply.send();
      }

      const chunkSize = parsed.end - parsed.start + 1;
      reply.code(206);
      reply.header('Content-Range', `bytes ${parsed.start}-${parsed.end}/${totalSize}`);
      reply.header('Content-Length', chunkSize);

      return reply.send(fs.createReadStream(fullPath, { start: parsed.start, end: parsed.end }));
    },
  );
}
