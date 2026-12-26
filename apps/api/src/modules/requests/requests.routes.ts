import type { FastifyInstance } from 'fastify';
import { CreateMediaRequestSchema, MediaTypeSchema } from '@condortv/shared';
import { parseOrThrow } from '../../utils/validation.js';
import { requireProfile } from '../auth/auth.middleware.js';
import {
  createMediaRequest,
  deleteMediaRequest,
  listMediaRequests,
  searchTmdbCandidates,
  toggleRequestVote,
} from './requests.service.js';

export async function requestsRoutes(app: FastifyInstance): Promise<void> {
  app.addHook('preHandler', requireProfile);

  app.get<{ Querystring: { q?: string; type?: string } }>(
    '/api/requests/tmdb-search',
    async (request) => {
      const q = request.query.q ?? '';
      const parsedType = request.query.type
        ? MediaTypeSchema.safeParse(request.query.type)
        : null;
      const results = await searchTmdbCandidates(
        q,
        parsedType?.success ? parsedType.data : undefined,
      );
      return { results };
    },
  );

  app.get('/api/requests', async (request) => {
    return { requests: listMediaRequests(request.activeProfile!.id) };
  });

  app.post('/api/requests', async (request, reply) => {
    const body = parseOrThrow(CreateMediaRequestSchema, request.body);
    const created = await createMediaRequest(request.activeProfile!.id, body);
    return reply.code(201).send({ request: created });
  });

  app.post<{ Params: { id: string } }>('/api/requests/:id/vote', async (request) => {
    const updated = toggleRequestVote(request.params.id, request.activeProfile!.id);
    return { request: updated };
  });

  app.delete<{ Params: { id: string } }>('/api/requests/:id', async (request) => {
    deleteMediaRequest(
      request.params.id,
      request.activeProfile!.id,
      request.authUser!.role === 'ADMIN',
    );
    return { ok: true };
  });
}
