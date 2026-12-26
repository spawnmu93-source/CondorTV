import crypto from 'node:crypto';
import { and, desc, eq } from 'drizzle-orm';
import {
  AvatarKeySchema,
  type RatingDto,
  type TitleRatingsResponse,
  type UpsertRatingRequest,
} from '@condortv/shared';
import { db } from '../../db/index.js';
import { profiles, ratings, titles } from '../../db/schema.js';
import { AppError } from '../auth/auth.service.js';

export function getTitleRatings(titleId: string, activeProfileId: string): TitleRatingsResponse {
  const titleRow = db.select({ id: titles.id }).from(titles).where(eq(titles.id, titleId)).get();
  if (!titleRow) {
    throw new AppError(404, 'TitleNotFound', 'Título no encontrado');
  }

  const rows = db
    .select({
      id: ratings.id,
      titleId: ratings.titleId,
      profileId: ratings.profileId,
      score: ratings.score,
      comment: ratings.comment,
      hasSpoiler: ratings.hasSpoiler,
      updatedAt: ratings.updatedAt,
      profileName: profiles.name,
      profileAvatarKey: profiles.avatarKey,
    })
    .from(ratings)
    .innerJoin(profiles, eq(ratings.profileId, profiles.id))
    .where(eq(ratings.titleId, titleId))
    .orderBy(desc(ratings.updatedAt))
    .all();

  const reviews: RatingDto[] = rows.map((r) => {
    const parsedAvatar = AvatarKeySchema.safeParse(r.profileAvatarKey);
    return {
      id: r.id,
      titleId: r.titleId,
      profileId: r.profileId,
      profileName: r.profileName,
      profileAvatarKey: parsedAvatar.success ? parsedAvatar.data : 'condor-arena',
      score: r.score,
      comment: r.comment,
      hasSpoiler: r.hasSpoiler,
      updatedAt: r.updatedAt,
    };
  });

  const totalCount = reviews.length;
  const averageScore =
    totalCount > 0
      ? Number((reviews.reduce((acc, r) => acc + r.score, 0) / totalCount).toFixed(1))
      : null;

  const myRating = reviews.find((r) => r.profileId === activeProfileId) ?? null;

  return {
    averageScore,
    totalCount,
    myRating,
    reviews,
  };
}

export function upsertTitleRating(
  titleId: string,
  profileId: string,
  input: UpsertRatingRequest,
): TitleRatingsResponse {
  const titleRow = db.select({ id: titles.id }).from(titles).where(eq(titles.id, titleId)).get();
  if (!titleRow) {
    throw new AppError(404, 'TitleNotFound', 'Título no encontrado');
  }

  const cleanComment = input.comment?.trim() ? input.comment.trim() : null;
  const nowIso = new Date().toISOString();

  const existing = db
    .select()
    .from(ratings)
    .where(and(eq(ratings.titleId, titleId), eq(ratings.profileId, profileId)))
    .get();

  if (existing) {
    db.update(ratings)
      .set({
        score: input.score,
        comment: cleanComment,
        hasSpoiler: input.hasSpoiler,
        updatedAt: nowIso,
      })
      .where(eq(ratings.id, existing.id))
      .run();
  } else {
    db.insert(ratings)
      .values({
        id: crypto.randomUUID(),
        profileId,
        titleId,
        score: input.score,
        comment: cleanComment,
        hasSpoiler: input.hasSpoiler,
        updatedAt: nowIso,
      })
      .run();
  }

  return getTitleRatings(titleId, profileId);
}

export function deleteTitleRating(titleId: string, profileId: string): TitleRatingsResponse {
  db.delete(ratings)
    .where(and(eq(ratings.titleId, titleId), eq(ratings.profileId, profileId)))
    .run();
  return getTitleRatings(titleId, profileId);
}
