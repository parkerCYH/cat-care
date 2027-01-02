import { Link } from 'react-router-dom';
import { EmptyState } from '@/components/EmptyState';
import { RetryButton } from '@/components/RetryState/RetryButton';
import { useCurrentCat } from '@/hooks/useCurrentCat';
import { useMessages } from '@/i18n/language';
import { TIMELINE_TYPES } from '@/lib/timeline';
import { TimelineList } from './history/TimelineList';

export function RecordTypePage({ type }: { type: 'vomit' | 'fluid' | 'feeding' }) {
  const m = useMessages();
  const { catId, isLoading, isError, refetch } = useCurrentCat();
  const { icon, path } = TIMELINE_TYPES[type];

  if (isLoading) {
    return <div className="px-4 py-6 text-sm text-gray-500">{m.common.loading}</div>;
  }

  if (isError) {
    return (
      <div className="flex flex-col items-center gap-2 px-4 py-8">
        <p className="text-sm font-medium text-red-600">{m.history.loadFailed}</p>
        <RetryButton onRetry={() => refetch()} />
      </div>
    );
  }

  if (!catId) {
    return <div className="px-4 py-6 text-sm text-gray-500">{m.history.noCats}</div>;
  }

  return (
    <div className="flex flex-col gap-4 px-4 py-4">
      <h1 className="text-base font-semibold text-gray-900">{m.timeline[type]}</h1>
      <Link
        to={`${path}/new`}
        className="rounded-xl bg-gray-900 py-3 text-center text-sm font-semibold text-white"
      >
        {m[type].newTitle}
      </Link>
      <TimelineList
        key={`${type}-${catId}`}
        catId={catId}
        filter={type}
        renderEmpty={() => <EmptyState icon={icon} text={m[type].empty} />}
      />
    </div>
  );
}
