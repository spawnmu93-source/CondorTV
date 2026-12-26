import type {
  AdminUpdateMediaRequest,
  AdminUserUpdateRequest,
  AuthMeResponse,
  AuthResponse,
  AuthStatusResponse,
  BeaconProgressRequest,
  CatalogHomeResponse,
  CreateInvitationRequest,
  CreateInvitationResponse,
  CreateLibraryRootRequest,
  CreateMediaRequest,
  CreateProfileRequest,
  InvitationDto,
  LibraryRootDto,
  LoginRequest,
  MediaRequestDto,
  MediaType,
  PlaybackContextDto,
  ProfileDto,
  RegisterWithInviteRequest,
  ScanResultDto,
  SetupAdminRequest,
  TitleCardDto,
  TitleDetailDto,
  TitleRatingsResponse,
  TmdbSearchCandidateDto,
  UpdateLibraryRootRequest,
  UpdateProfileRequest,
  UpdateProgressRequest,
  UpsertRatingRequest,
  UserDto,
  WatchProgressDto,
} from '@condortv/shared';
import { apiFetch, getApiBaseUrl } from './client';

export function resolveMediaImageUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  if (path.startsWith('http://') || path.startsWith('https://')) {
    return path;
  }
  return `${getApiBaseUrl()}${path.startsWith('/') ? path : `/${path}`}`;
}

export const authApi = {
  status: () => apiFetch<AuthStatusResponse>('/api/auth/status', { skipAuth: true }),

  setup: (body: SetupAdminRequest) =>
    apiFetch<AuthResponse>('/api/auth/setup', {
      method: 'POST',
      body: JSON.stringify(body),
      skipAuth: true,
    }),

  login: (body: LoginRequest) =>
    apiFetch<AuthResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(body),
      skipAuth: true,
    }),

  register: (body: RegisterWithInviteRequest) =>
    apiFetch<AuthResponse>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(body),
      skipAuth: true,
    }),

  logout: (refreshToken: string) =>
    apiFetch<{ ok: boolean }>('/api/auth/logout', {
      method: 'POST',
      body: JSON.stringify({ refreshToken }),
      skipAuth: true,
    }),

  me: () => apiFetch<AuthMeResponse>('/api/auth/me'),
};

export const profilesApi = {
  list: () => apiFetch<{ profiles: ProfileDto[] }>('/api/profiles'),

  create: (body: CreateProfileRequest) =>
    apiFetch<{ profile: ProfileDto }>('/api/profiles', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  update: (id: string, body: UpdateProfileRequest) =>
    apiFetch<{ profile: ProfileDto }>(`/api/profiles/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),

  remove: (id: string) =>
    apiFetch<{ ok: boolean }>(`/api/profiles/${id}`, {
      method: 'DELETE',
    }),

  verifyPin: (id: string, pin: string) =>
    apiFetch<{ valid: boolean }>(`/api/profiles/${id}/verify-pin`, {
      method: 'POST',
      body: JSON.stringify({ pin }),
    }),
};

export const catalogApi = {
  home: () => apiFetch<CatalogHomeResponse>('/api/catalog/home'),

  titles: (params?: { type?: MediaType; genre?: string; q?: string }) => {
    const search = new URLSearchParams();
    if (params?.type) search.set('type', params.type);
    if (params?.genre) search.set('genre', params.genre);
    if (params?.q) search.set('q', params.q);
    const qs = search.toString();
    return apiFetch<{ items: TitleCardDto[] }>(`/api/catalog/titles${qs ? `?${qs}` : ''}`);
  },

  detail: (id: string) => apiFetch<{ title: TitleDetailDto }>(`/api/catalog/titles/${id}`),
};

export const playbackApi = {
  createTicket: (mediaFileId: string) =>
    apiFetch<PlaybackContextDto>('/api/playback/ticket', {
      method: 'POST',
      body: JSON.stringify({ mediaFileId }),
    }),
};

export const memoryApi = {
  saveProgress: (body: UpdateProgressRequest) =>
    apiFetch<{ progress: WatchProgressDto }>('/api/progress', {
      method: 'PUT',
      body: JSON.stringify(body),
    }),

  sendProgressBeacon: (body: BeaconProgressRequest) => {
    const url = `${getApiBaseUrl()}/api/progress/beacon`;
    const blob = new Blob([JSON.stringify(body)], { type: 'application/json' });
    if (typeof navigator !== 'undefined' && navigator.sendBeacon) {
      navigator.sendBeacon(url, blob);
    }
  },

  clearProgress: (titleId: string) =>
    apiFetch<{ ok: boolean }>(`/api/progress/${titleId}`, {
      method: 'DELETE',
    }),

  addToWatchlist: (titleId: string) =>
    apiFetch<{ inWatchlist: boolean }>(`/api/watchlist/${titleId}`, {
      method: 'POST',
    }),

  removeFromWatchlist: (titleId: string) =>
    apiFetch<{ inWatchlist: boolean }>(`/api/watchlist/${titleId}`, {
      method: 'DELETE',
    }),
};

export const adminApi = {
  listInvitations: () => apiFetch<{ invitations: InvitationDto[] }>('/api/admin/invitations'),

  createInvitation: (body: CreateInvitationRequest) =>
    apiFetch<CreateInvitationResponse>('/api/admin/invitations', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  deleteInvitation: (id: string) =>
    apiFetch<{ ok: boolean }>(`/api/admin/invitations/${id}`, {
      method: 'DELETE',
    }),

  listUsers: () => apiFetch<{ users: UserDto[] }>('/api/admin/users'),

  updateUser: (id: string, body: AdminUserUpdateRequest) =>
    apiFetch<{ user: UserDto }>(`/api/admin/users/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),

  listLibraryRoots: () => apiFetch<{ roots: LibraryRootDto[] }>('/api/admin/library-roots'),

  createLibraryRoot: (body: CreateLibraryRootRequest) =>
    apiFetch<{ root: LibraryRootDto }>('/api/admin/library-roots', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  updateLibraryRoot: (id: string, body: UpdateLibraryRootRequest) =>
    apiFetch<{ root: LibraryRootDto }>(`/api/admin/library-roots/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),

  deleteLibraryRoot: (id: string) =>
    apiFetch<{ ok: boolean }>(`/api/admin/library-roots/${id}`, {
      method: 'DELETE',
    }),

  scanLibrary: (rootId?: string) =>
    apiFetch<{ result: ScanResultDto }>('/api/admin/scan', {
      method: 'POST',
      body: JSON.stringify(rootId ? { rootId } : {}),
    }),

  rematchTitle: (titleId: string, tmdbId: number) =>
    apiFetch<{ title: TitleDetailDto }>(`/api/admin/titles/${titleId}/rematch`, {
      method: 'POST',
      body: JSON.stringify({ tmdbId }),
    }),

  updateRequest: (requestId: string, body: AdminUpdateMediaRequest) =>
    apiFetch<{ request: MediaRequestDto }>(`/api/admin/requests/${requestId}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
};

export const ratingsApi = {
  list: (titleId: string) => apiFetch<TitleRatingsResponse>(`/api/titles/${titleId}/ratings`),

  upsert: (titleId: string, body: UpsertRatingRequest) =>
    apiFetch<TitleRatingsResponse>(`/api/titles/${titleId}/ratings`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),

  remove: (titleId: string) =>
    apiFetch<TitleRatingsResponse>(`/api/titles/${titleId}/ratings`, {
      method: 'DELETE',
    }),
};

export const requestsApi = {
  searchTmdb: (q: string, type?: MediaType) => {
    const search = new URLSearchParams({ q });
    if (type) search.set('type', type);
    return apiFetch<{ results: TmdbSearchCandidateDto[] }>(
      `/api/requests/tmdb-search?${search.toString()}`,
    );
  },

  list: () => apiFetch<{ requests: MediaRequestDto[] }>('/api/requests'),

  create: (body: CreateMediaRequest) =>
    apiFetch<{ request: MediaRequestDto }>('/api/requests', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  toggleVote: (requestId: string) =>
    apiFetch<{ request: MediaRequestDto }>(`/api/requests/${requestId}/vote`, {
      method: 'POST',
    }),

  remove: (requestId: string) =>
    apiFetch<{ ok: boolean }>(`/api/requests/${requestId}`, {
      method: 'DELETE',
    }),
};
