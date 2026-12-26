import { AuthResponseSchema } from '@condortv/shared';
import { useAuthStore } from '../stores/authStore';

const API_URL_STORAGE_KEY = 'condortv-api-url';

export const DEFAULT_API_URL =
  import.meta.env.VITE_API_URL?.replace(/\/$/, '') || 'http://localhost:4000';

export function getApiBaseUrl(): string {
  try {
    const saved = localStorage.getItem(API_URL_STORAGE_KEY);
    if (saved) return saved.replace(/\/$/, '');
  } catch {
    // Ignore storage access errors
  }
  return DEFAULT_API_URL;
}

export function setApiBaseUrlOverride(url: string): void {
  try {
    localStorage.setItem(API_URL_STORAGE_KEY, url.trim().replace(/\/$/, ''));
  } catch {
    // Ignore storage access errors
  }
}

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

let refreshInFlight: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
  if (refreshInFlight) {
    return refreshInFlight;
  }

  refreshInFlight = (async () => {
    const { refreshToken, setSession, clearSession } = useAuthStore.getState();
    if (!refreshToken) {
      clearSession();
      return null;
    }

    try {
      const response = await fetch(`${getApiBaseUrl()}/api/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken }),
      });

      if (!response.ok) {
        clearSession();
        return null;
      }

      const data = AuthResponseSchema.parse(await response.json());
      setSession(data);
      return data.accessToken;
    } catch {
      return null;
    } finally {
      refreshInFlight = null;
    }
  })();

  return refreshInFlight;
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit & { skipAuth?: boolean; retryOn401?: boolean } = {},
): Promise<T> {
  const { skipAuth = false, retryOn401 = true, headers: customHeaders, ...rest } = options;
  const state = useAuthStore.getState();

  const headers = new Headers(customHeaders);
  if (!headers.has('Accept')) {
    headers.set('Accept', 'application/json');
  }
  if (rest.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  if (!skipAuth && state.accessToken) {
    headers.set('Authorization', `Bearer ${state.accessToken}`);
  }
  if (!skipAuth && state.activeProfile) {
    headers.set('X-Profile-Id', state.activeProfile.id);
  }

  const response = await fetch(`${getApiBaseUrl()}${path}`, {
    ...rest,
    headers,
  });

  if (response.status === 401 && !skipAuth && retryOn401 && state.refreshToken) {
    const nextToken = await refreshAccessToken();
    if (nextToken) {
      return apiFetch<T>(path, { ...options, retryOn401: false });
    }
  }

  if (!response.ok) {
    let code = 'HttpError';
    let message = `Error HTTP ${response.status}`;
    try {
      const errBody = (await response.json()) as { error?: string; message?: string };
      if (errBody.error) code = errBody.error;
      if (errBody.message) message = errBody.message;
    } catch {
      // Ignore non-JSON error body
    }
    throw new ApiError(response.status, code, message);
  }

  return (await response.json()) as T;
}
