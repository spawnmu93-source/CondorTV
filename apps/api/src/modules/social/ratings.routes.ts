import type { FastifyInstance } from 'fastify';
import { UpsertRatingRequestSchema } from '@condortv/shared';
import { parseOrThrow } from '../../utils/validation.js';
import { requireProfile } from '../auth/auth.middleware.js';
import { deleteTitleRating, getTitleRatings, upsertTitleRating } from './ratings.service.js';

export async function ratingsRoutes(app: FastifyInstance): Promise<void> {
  app.addHook('preHandler', requireProfile);

  app.get<{ Params: { titleId: string } }>('/api/titles/:titleId/ratings', async (request) => {
    return getTitleRatings(request.params.titleId, request.activeProfile!.id);
  });

  app.put<{ Params: { titleId: string } }>('/api/titles/:titleId/ratings', async (request) => {
    const body = parseOrThrow(UpsertRatingRequestSchema, request.body);
    return upsertTitleRating(request.params.titleId, request.activeProfile!.id, body);
  });

  app.delete<{ Params: { titleId: string } }>('/api/titles/:titleId/ratings', async (request) => {
    return deleteTitleRating(request.params.titleId, request.activeProfile!.id);
  });
}
