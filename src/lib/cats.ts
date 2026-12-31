import { getGetApiV1CatCareCatsQueryKey, useGetApiV1CatCareCats } from '@/api/generated/cat-care/cat-care';
import { queryClient } from '@/api/queryClient';
import { CATS_CACHE_NAME } from '@/lib/catsCacheName';
import type { GetApiV1CatCareCats200Item } from '@/api/generated/model';

export function useListedCat(catId: string) {
  const catsQuery = useGetApiV1CatCareCats();
  const cat = catsQuery.data?.find((listed) => listed.id === catId && !listed.archivedAt);
  return { catsQuery, cat };
}

export async function clearCatsCache() {
  if ('caches' in window) await window.caches.delete(CATS_CACHE_NAME);
}

type CatList = GetApiV1CatCareCats200Item[];

export async function syncCats(update?: (cats: CatList) => CatList) {
  await clearCatsCache();
  if (update) {
    queryClient.setQueryData<CatList>(getGetApiV1CatCareCatsQueryKey(), (cats) => cats && update(cats));
  }
  void queryClient.invalidateQueries();
}
