import { useSession } from '@/lib/session';
import { useGetApiV1CatCareCats } from '@/api/generated/cat-care/cat-care';

export interface AppReadyState {
  ready: boolean;
  progress: number;
  stageText: string;
}

export function useAppReady(): AppReadyState {
  const session = useSession();
  const isAuthenticated = Boolean(session.data);

  const catsQuery = useGetApiV1CatCareCats({
    query: { enabled: isAuthenticated },
  });

  if (session.isPending) {
    return { ready: false, progress: 0, stageText: '驗證登入中…' };
  }

  if (!isAuthenticated) {
    return { ready: true, progress: 100, stageText: '' };
  }

  const catsSettled = catsQuery.isSuccess || catsQuery.isError;
  if (!catsSettled) {
    return { ready: false, progress: 50, stageText: '載入貓咪資料中…' };
  }

  return { ready: true, progress: 100, stageText: '' };
}
