import { z } from 'zod';

export const HealthResponseSchema = z.object({
  status: z.literal('ok'),
  service: z.literal('condortv-api'),
  version: z.string(),
  timestamp: z.string(),
  uptimeSec: z.number(),
  database: z.object({
    connected: z.boolean(),
    journalMode: z.string(),
  }),
  environment: z.object({
    nodeVersion: z.string(),
    ffmpegAvailable: z.boolean(),
  }),
});

export type HealthResponse = z.infer<typeof HealthResponseSchema>;

export const UserRoleSchema = z.enum(['ADMIN', 'USER']);
export type UserRole = z.infer<typeof UserRoleSchema>;

export const MediaTypeSchema = z.enum(['MOVIE', 'SERIES']);
export type MediaType = z.infer<typeof MediaTypeSchema>;

export const RequestStatusSchema = z.enum(['PENDING', 'APPROVED', 'AVAILABLE', 'REJECTED']);
export type RequestStatus = z.infer<typeof RequestStatusSchema>;
