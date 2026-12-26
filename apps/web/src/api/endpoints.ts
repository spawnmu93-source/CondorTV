import type {
  AdminUserUpdateRequest,
  AuthMeResponse,
  AuthResponse,
  AuthStatusResponse,
  CreateInvitationRequest,
  CreateInvitationResponse,
  CreateProfileRequest,
  InvitationDto,
  LoginRequest,
  ProfileDto,
  RegisterWithInviteRequest,
  SetupAdminRequest,
  UpdateProfileRequest,
  UserDto,
} from '@condortv/shared';
import { apiFetch } from './client';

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
};
