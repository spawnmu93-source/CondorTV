import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { AuthResponse, ProfileDto, UserDto } from '@condortv/shared';

interface AuthState {
  accessToken: string | null;
  refreshToken: string | null;
  user: UserDto | null;
  profiles: ProfileDto[];
  activeProfile: ProfileDto | null;
  unlockedProfileIds: string[];
  setSession: (auth: AuthResponse) => void;
  setProfiles: (profiles: ProfileDto[]) => void;
  setUser: (user: UserDto) => void;
  selectProfile: (profile: ProfileDto) => void;
  markProfileUnlocked: (profileId: string) => void;
  clearActiveProfile: () => void;
  clearSession: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      accessToken: null,
      refreshToken: null,
      user: null,
      profiles: [],
      activeProfile: null,
      unlockedProfileIds: [],

      setSession: (auth) => {
        const currentActiveId = get().activeProfile?.id;
        const matchingActive = currentActiveId
          ? (auth.profiles.find((p) => p.id === currentActiveId) ?? null)
          : null;

        set({
          accessToken: auth.accessToken,
          refreshToken: auth.refreshToken,
          user: auth.user,
          profiles: auth.profiles,
          activeProfile: matchingActive,
        });
      },

      setProfiles: (profiles) => {
        const currentActiveId = get().activeProfile?.id;
        const updatedActive = currentActiveId
          ? (profiles.find((p) => p.id === currentActiveId) ?? null)
          : null;
        set({ profiles, activeProfile: updatedActive });
      },

      setUser: (user) => set({ user }),

      selectProfile: (profile) => set({ activeProfile: profile }),

      markProfileUnlocked: (profileId) =>
        set((state) => ({
          unlockedProfileIds: state.unlockedProfileIds.includes(profileId)
            ? state.unlockedProfileIds
            : [...state.unlockedProfileIds, profileId],
        })),

      clearActiveProfile: () => set({ activeProfile: null }),

      clearSession: () =>
        set({
          accessToken: null,
          refreshToken: null,
          user: null,
          profiles: [],
          activeProfile: null,
          unlockedProfileIds: [],
        }),
    }),
    {
      name: 'condortv-auth-v1',
      partialize: (state) => ({
        accessToken: state.accessToken,
        refreshToken: state.refreshToken,
        user: state.user,
        profiles: state.profiles,
        activeProfile: state.activeProfile,
      }),
    },
  ),
);
