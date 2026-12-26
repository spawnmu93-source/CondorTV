import type { FastifyInstance } from 'fastify';
import { BeaconProgressRequestSchema, UpdateProgressRequestSchema } from '@condortv/shared';
import { verifyStreamTicket } from '../../utils/crypto.js';
import { parseOrThrow } from '../../utils/validation.js';
import { requireProfile } from '../auth/auth.middleware.js';
import { AppError } from '../auth/auth.service.js';
import {
  addToWatchlist,
  clearTitleProgress,
  removeFromWatchlist,
  upsertWatchProgress,
} from './memory.service.js';

export async function memoryRoutes(app: FastifyInstance): Promise<void> {
  app.put('/api/progress', { preHandler: requireProfile }, async (request) => {
    const body = parseOrThrow(UpdateProgressRequestSchema, request.body);
    const progress = upsertWatchProgress({
      profileId: request.activeProfile!.id,
      titleId: body.titleId,
      episodeId: body.episodeId,
      positionSec: body.positionSec,
      durationSec: body.durationSec,
    });
    return { progress };
  });

  // Used by navigator.sendBeacon on tab close/navigation (cannot send Authorization header)
  app.post('/api/progress/beacon', async (request) => {
    const rawBody =
      typeof request.body === 'string' ? (JSON.parse(request.body) as unknown) : request.body;
    const body = parseOrThrow(BeaconProgressRequestSchema, rawBody);

    let payload: { profileId: string; mediaFileId: string };
    try {
      payload = await verifyStreamTicket(body.ticket);
    } catch {
      throw new AppError(401, 'InvalidStreamTicket', 'Ticket de stream inválido o expirado');
    }

    const progress = upsertWatchProgress({
      profileId: payload.profileId,
      titleId: body.titleId,
      episodeId: body.episodeId,
      positionSec: body.positionSec,
      durationSec: body.durationSec,
    });
    return { progress };
  });

  app.delete<{ Params: { titleId: string } }>(
    '/api/progress/:titleId',
    { preHandler: requireProfile },
    async (request) => {
      clearTitleProgress(request.activeProfile!.id, request.params.titleId);
      return { ok: true };
    },
  );

  app.post<{ Params: { titleId: string } }>(
    '/api/watchlist/:titleId',
    { preHandler: requireProfile },
    async (request) => {
      addToWatchlist(request.activeProfile!.id, request.params.titleId);
      return { inWatchlist: true };
    },
  );

  app.delete<{ Params: { titleId: string } }>(
    '/api/watchlist/:titleId',
    { preHandler: requireProfile },
    async (request) => {
      removeFromWatchlist(request.activeProfile!.id, request.params.titleId);
      return { inWatchlist: false };
    },
  );
}
