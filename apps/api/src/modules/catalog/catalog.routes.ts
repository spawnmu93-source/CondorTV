import fs from 'node:fs';
import type { FastifyInstance } from 'fastify';
import { MediaTypeSchema } from '@condortv/shared';
import { requireAuth, resolveOptionalProfileId } from '../auth/auth.middleware.js';
import { resolveCachedImagePath } from '../tmdb/image-cache.js';
import { getCatalogHome, getTitleDetail, searchCatalogTitles } from './catalog.service.js';

export async function catalogRoutes(app: FastifyInstance): Promise<void> {
  // Public cached TMDB images (posters, backdrops, stills) so <img> tags work without Bearer headers
  app.get<{ Params: { category: string; filename: string } }>(
    '/api/images/:category/:filename',
    async (request, reply) => {
      const fullPath = resolveCachedImagePath(request.params.category, request.params.filename);
      if (!fullPath) {
        return reply.code(404).send({ error: 'NotFound', message: 'Imagen no encontrada' });
      }
      reply.header('Cache-Control', 'public, max-age=2592000, immutable');
      reply.type('image/jpeg');
      return reply.send(fs.createReadStream(fullPath));
    },
  );

  app.get('/api/catalog/home', { preHandler: requireAuth }, async (request) => {
    const profileId = resolveOptionalProfileId(request);
    return getCatalogHome(profileId);
  });

  app.get<{ Querystring: { type?: string; genre?: string; q?: string } }>(
    '/api/catalog/titles',
    { preHandler: requireAuth },
    async (request) => {
      const parsedType = request.query.type
        ? MediaTypeSchema.safeParse(request.query.type)
        : null;
      const items = searchCatalogTitles({
        type: parsedType?.success ? parsedType.data : undefined,
        genre: request.query.genre,
        q: request.query.q,
      });
      return { items };
    },
  );

  app.get<{ Params: { id: string } }>(
    '/api/catalog/titles/:id',
    { preHandler: requireAuth },
    async (request) => {
      const profileId = resolveOptionalProfileId(request);
      return { title: getTitleDetail(request.params.id, profileId) };
    },
  );
}
