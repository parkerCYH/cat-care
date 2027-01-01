import type { ReactNode } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  getApiV1CatCareCatsCatIdVisitRecords,
  useGetApiV1CatCareCatsCatIdVisitRecords,
} from '@/api/generated/cat-care/cat-care';
import { RetryButton } from '@/components/RetryState/RetryButton';
import { useCurrentCat } from '@/hooks/useCurrentCat';
import { useMessages } from '@/i18n/language';

export type VisitRecord = Awaited<ReturnType<typeof getApiV1CatCareCatsCatIdVisitRecords>>[number];

export function VisitRecordGate({ children }: { children: (record: VisitRecord, catId: string) => ReactNode }) {
  const { id } = useParams<{ id: string }>();
  const { common, visit } = useMessages();
  const { catId, isLoading: isCatLoading } = useCurrentCat();
  const query = useGetApiV1CatCareCatsCatIdVisitRecords(catId ?? '', { query: { enabled: !!catId } });
  const record = query.data?.find((item) => item.id === id);

  if (isCatLoading || query.isLoading) {
    return <div className="px-4 py-6 text-sm text-gray-500">{common.loading}</div>;
  }

  if (record && catId) return children(record, catId);

  return (
    <div className="flex flex-col items-center gap-3 px-6 py-16 text-center">
      {query.isError ? (
        <>
          <p className="text-sm text-gray-500">{visit.loadFailed}</p>
          <RetryButton onRetry={() => query.refetch()} isPending={query.isFetching} />
        </>
      ) : (
        <p className="text-sm text-gray-500">{visit.notFound}</p>
      )}
      <Link to="/history?type=visit" className="text-sm font-medium text-gray-900 underline">
        {visit.backToHistory}
      </Link>
    </div>
  );
}
