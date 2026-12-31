import { useQuery } from '@tanstack/react-query';
import { getGetApiV1CatCareCatsQueryKey, useGetApiV1CatCareCats } from '@/api/generated/cat-care/cat-care';
import { customInstance } from '@/api/mutator';
import { queryClient } from '@/api/queryClient';
import { clearCatsCache } from '@/lib/catsCacheName';
import type { GetApiV1CatCareCats200Item } from '@/api/generated/model';

type CatList = GetApiV1CatCareCats200Item[];

export async function syncCats(update: (cats: CatList) => CatList) {
  await clearCatsCache();
  queryClient.setQueryData<CatList>(getGetApiV1CatCareCatsQueryKey(), (cats) => cats && update(cats));
  void queryClient.invalidateQueries();
}

async function readLatestCats(signal: AbortSignal) {
  const queryKey = getGetApiV1CatCareCatsQueryKey();
  const latest = await customInstance<CatList>({ url: queryKey[0], method: 'GET', params: { fresh: 1 }, signal });
  await queryClient.cancelQueries({ queryKey, exact: true });
  queryClient.setQueryData<CatList>(queryKey, latest);
  return latest;
}

export function useListedCat(catId: string) {
  const catsQuery = useGetApiV1CatCareCats();
  const cat = catsQuery.data?.find((listed) => listed.id === catId && !listed.archivedAt);
  const latestQuery = useQuery({
    queryKey: [...getGetApiV1CatCareCatsQueryKey(), 'latest', catId],
    queryFn: ({ signal }) => readLatestCats(signal),
    enabled: Boolean(catsQuery.data) && !cat,
    networkMode: 'always',
    gcTime: 0,
  });
  const readingQuery = catsQuery.data ? latestQuery : catsQuery;

  return {
    cat,
    isLoading: !cat && (catsQuery.isLoading || (Boolean(catsQuery.data) && (latestQuery.isPending || latestQuery.isFetching))),
    isFailed: !cat && (!catsQuery.data || latestQuery.isError),
    retry: () => void readingQuery.refetch(),
    isRetrying: readingQuery.isFetching,
  };
}
