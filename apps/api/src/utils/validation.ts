import type { z } from 'zod';
import { AppError } from '../modules/auth/auth.service.js';

export function parseOrThrow<S extends z.ZodTypeAny>(schema: S, data: unknown): z.output<S> {
  const result = schema.safeParse(data);
  if (!result.success) {
    const firstIssue = result.error.issues[0];
    throw new AppError(
      400,
      'ValidationError',
      firstIssue?.message ?? 'Datos de entrada inválidos',
    );
  }
  return result.data as z.output<S>;
}
