import { useMessages } from '@/i18n/language';
import { Link } from 'react-router-dom';
import { useGetApiV1CatCareCatsCatIdTimeline } from '@/api/generated/cat-care/cat-care';
import { EmptyState } from '@/components/EmptyState';
import { RetryButton } from '@/components/RetryState/RetryButton';
import { TimelineRow } from '@/components/TimelineRow';
import { useCurrentCat } from '@/hooks/useCurrentCat';
import { RecentStatus } from '@/pages/home/RecentStatus';
import { VisitCard } from '@/pages/visit/VisitCard';
import { addDays, toDateParam, toTaipeiDateParam } from '@/lib/date';

const QUICK_ACTIONS = [
  { to: '/bowel/new', icon: '💩', key: 'bowel' },
  { to: '/vomit/new', icon: '🤮', key: 'vomit' },
  { to: '/fluid-injection/new', icon: '💉', key: 'fluid' },
  { to: '/weight/new', icon: '⚖️', key: 'weight' },
  { to: '/bloodwork/photo', icon: '📷', key: 'photo' },
  { to: '/bloodwork/new', icon: '✍️', key: 'manual' },
] as const;

export function Home() {
  const m = useMessages();
  const currentCat = useCurrentCat();

  if (currentCat.isLoading) {
    return (
      <div className="px-4 py-6">
        <p className="text-sm text-gray-400">{m.common.loading}</p>
      </div>
    );
  }

  if (currentCat.isError) {
    return (
      <div className="px-4 py-6">
        <p className="mb-2 text-sm text-gray-500">{m.home.catsFailed}</p>
        <RetryButton onRetry={() => currentCat.refetch()} label={m.home.tapRetry} />
      </div>
    );
  }

  if (!currentCat.catId) {
    return (
      <EmptyState
        icon="🐱"
        text={m.home.noCats}
        ctaLabel={m.home.addCat}
        ctaHref="/cats/new"
      />
    );
  }

  return <HomeContent catId={currentCat.catId} />;
}

function HomeContent({ catId }: { catId: string }) {
  const m = useMessages();
  return (
    <div className="flex flex-col gap-4 px-4 py-4">
      <RecentStatus catId={catId} />

      <div className="grid grid-cols-3 gap-2">
        {QUICK_ACTIONS.map((action) => (
          <Link
            key={action.to}
            to={action.to}
            className="flex min-h-14 items-center justify-center gap-1 rounded-xl border border-gray-900 px-2 text-center text-sm font-semibold text-gray-900"
          >
            <span aria-hidden="true">{action.icon}</span>
            {action.key === 'photo' || action.key === 'manual' ? m.home[action.key] : m.timeline[action.key]}
          </Link>
        ))}
      </div>

      <VisitCard catId={catId} />

      <RecentRecords catId={catId} />

      <Link
        to="/history"
        className="flex min-h-12 items-center justify-center text-sm text-gray-600 underline"
      >
        {m.home.allHistory}
      </Link>
    </div>
  );
}

function RecentRecords({ catId }: { catId: string }) {
  const m = useMessages();
  const to = toTaipeiDateParam(new Date().toISOString());
  const from = toDateParam(addDays(new Date(`${to}T00:00:00`), -1));
  const { data, isError, isFetching, refetch } = useGetApiV1CatCareCatsCatIdTimeline(catId, {
    from,
    to,
  });

  if (isError) {
    return (
      <div className="flex flex-col items-center gap-2 py-8">
        <p className="text-sm font-medium text-red-600">{m.history.loadFailed}</p>
        <RetryButton onRetry={() => refetch()} isPending={isFetching} />
      </div>
    );
  }

  if (!data) {
    return <p className="py-6 text-center text-sm text-gray-400">{m.common.loading}</p>;
  }

  const days = [
    { label: m.common.today, date: to },
    { label: m.common.yesterday, date: from },
  ].map((day) => ({
    ...day,
    items: data.items.filter((item) => toTaipeiDateParam(item.occurredAt) === day.date),
  }));

  if (days.every((day) => day.items.length === 0)) {
    return <p className="py-6 text-center text-sm text-gray-400">{m.home.noRecent}</p>;
  }

  return (
    <>
      {days.map((day) => (
        <section key={day.date} className="flex flex-col gap-2">
          <h2 className="text-xs font-medium text-gray-500">
            {day.label} {day.date}
          </h2>
          {day.items.length === 0 ? (
            <p className="py-2 text-center text-sm text-gray-400">{m.home.noneThatDay}</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {day.items.map((item) => (
                <li key={`${item.type}-${item.id}`}>
                  <TimelineRow item={item} />
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}
    </>
  );
}
