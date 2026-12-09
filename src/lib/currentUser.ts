import { useAuthStore } from '@/stores/authStore';

export function useCurrentUserId(): string | null {
  return useAuthStore((state) => state.playerId);
}
