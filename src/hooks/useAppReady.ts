import { useState } from 'react';
import { useSession } from '@/lib/session';
import { useGetApiV1CatCareCats } from '@/api/generated/cat-care/cat-care';

export interface AppReadyState {
  ready: boolean;
  progress: number;
  stageText: string;
}

export function useAppReady(): AppReadyState {
  const [hasBeenReady, setHasBeenReady] = useState(false);
  const session = useSession();
  const isAuthenticated = Boolean(session.data);

  const catsQuery = useGetApiV1CatCareCats({
    query: { enabled: isAuthenticated },
  });

  const catsSettled = catsQuery.isSuccess || catsQuery.isError;
  const isReady = !session.isPending && (!isAuthenticated || catsSettled);
  if (isReady && !hasBeenReady) setHasBeenReady(true);

  if (hasBeenReady || isReady) {
    return { ready: true, progress: 100, stageText: '' };
  }

  if (session.isPending) {
    return { ready: false, progress: 0, stageText: '驗證登入中…' };
  }

  return { ready: false, progress: 50, stageText: '載入貓咪資料中…' };
}
