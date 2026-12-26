import { HealthResponseSchema, type HealthResponse } from '@condortv/shared';

export const DEFAULT_API_URL =
  import.meta.env.VITE_API_URL?.replace(/\/$/, '') || 'http://localhost:4000';

export interface HealthCheckResult {
  data: HealthResponse;
  latencyMs: number;
}

export async function fetchApiHealth(baseUrl: string): Promise<HealthCheckResult> {
  const cleanBase = baseUrl.trim().replace(/\/$/, '');
  const startedAt = performance.now();

  const response = await fetch(`${cleanBase}/api/health`, {
    method: 'GET',
    headers: {
      Accept: 'application/json',
    },
  });

  if (!response.ok) {
    throw new Error(`HTTP ${response.status} ${response.statusText}`);
  }

  const raw = await response.json();
  const data = HealthResponseSchema.parse(raw);

  return {
    data,
    latencyMs: Math.round(performance.now() - startedAt),
  };
}
