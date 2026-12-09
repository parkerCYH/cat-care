import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

export const API_BASE_URL = import.meta.env?.VITE_API_BASE_URL ?? 'http://localhost:3001';

export interface AuthSession {
  sessionToken: string;
  playerId: string;
}

interface AuthState {
  sessionToken: string | null;
  playerId: string | null;
  isAuthenticated: boolean;
  login: (session: AuthSession) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      sessionToken: null,
      playerId: null,
      isAuthenticated: false,

      login: ({ sessionToken, playerId }) => {
        set({ sessionToken, playerId, isAuthenticated: true });
      },

      logout: () => {
        set({ sessionToken: null, playerId: null, isAuthenticated: false });
      },
    }),
    {
      name: 'cat-care-auth',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({ sessionToken: state.sessionToken, playerId: state.playerId }),
      onRehydrateStorage: () => (state) => {
        if (state) {
          state.isAuthenticated = Boolean(state.sessionToken && state.playerId);
        }
      },
    },
  ),
);
