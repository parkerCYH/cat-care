import { useSession } from '@/lib/session';

export function useCurrentUserId(): string | null {
  return useSession().data?.id ?? null;
}
