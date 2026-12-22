import { Link } from 'react-router-dom';
import { useGetApiV1CatCareCatsCatIdTimeline } from '@/api/generated/cat-care/cat-care';
import { EmptyState } from '@/components/EmptyState';
import { RetryButton } from '@/components/RetryState/RetryButton';
import { TimelineRow } from '@/components/TimelineRow';
import { useCurrentCat } from '@/hooks/useCurrentCat';
import { addDays, toDateParam, toTaipeiDateParam } from '@/lib/date';

const QUICK_ACTIONS = [
  { to: '/bowel/new', icon: '💩', label: '排便' },
  { to: '/vomit/new', icon: '🤮', label: '嘔吐' },
  { to: '/fluid-injection/new', icon: '💉', label: '點滴' },
  { to: '/weight/new', icon: '⚖️', label: '體重' },
  { to: '/bloodwork/photo', icon: '📷', label: '驗血拍照' },
  { to: '/bloodwork/new', icon: '✍️', label: '驗血手動' },
];

export function Home() {
  const currentCat = useCurrentCat();

  if (currentCat.isLoading) {
    return (
      <div className="px-4 py-6">
        <p className="text-sm text-gray-400">載入中…</p>
      </div>
    );
  }

  if (currentCat.isError) {
    return (
      <div className="px-4 py-6">
        <p className="mb-2 text-sm text-gray-500">貓咪資料載入失敗</p>
        <RetryButton onRetry={() => currentCat.refetch()} label="點擊重試" />
      </div>
    );
  }

  if (!currentCat.catId) {
    return (
      <EmptyState
        icon="🐱"
        text="還沒有任何貓咪"
        ctaLabel="+ 新增貓咪"
        ctaHref="/cats/new"
      />
    );
  }

  return <HomeContent catId={currentCat.catId} />;
}

function HomeContent({ catId }: { catId: string }) {
  return (
    <div className="flex flex-col gap-4 px-4 py-4">
      <div className="grid grid-cols-3 gap-2">
        {QUICK_ACTIONS.map((action) => (
          <Link
            key={action.to}
            to={action.to}
            className="flex min-h-14 items-center justify-center gap-1 whitespace-nowrap rounded-xl border border-gray-900 text-sm font-semibold text-gray-900"
          >
            <span aria-hidden="true">{action.icon}</span>
            {action.label}
          </Link>
        ))}
      </div>

      <RecentRecords catId={catId} />

      <Link
        to="/history"
        className="flex min-h-12 items-center justify-center text-sm text-gray-600 underline"
      >
        看全部歷史
      </Link>
    </div>
  );
}

function RecentRecords({ catId }: { catId: string }) {
  const to = toTaipeiDateParam(new Date().toISOString());
  const from = toDateParam(addDays(new Date(`${to}T00:00:00`), -1));
  const { data, isError, isFetching, refetch } = useGetApiV1CatCareCatsCatIdTimeline(catId, {
    from,
    to,
  });

  if (isError) {
    return (
      <div className="flex flex-col items-center gap-2 py-8">
        <p className="text-sm font-medium text-red-600">載入失敗</p>
        <RetryButton onRetry={() => refetch()} isPending={isFetching} />
      </div>
    );
  }

  if (!data) {
    return <p className="py-6 text-center text-sm text-gray-400">載入中…</p>;
  }

  const days = [
    { label: '今天', date: to },
    { label: '昨天', date: from },
  ].map((day) => ({
    ...day,
    items: data.items.filter((item) => toTaipeiDateParam(item.occurredAt) === day.date),
  }));

  if (days.every((day) => day.items.length === 0)) {
    return <p className="py-6 text-center text-sm text-gray-400">今天和昨天還沒有紀錄</p>;
  }

  return (
    <>
      {days.map((day) => (
        <section key={day.label} className="flex flex-col gap-2">
          <h2 className="text-xs font-medium text-gray-500">
            {day.label} {day.date}
          </h2>
          {day.items.length === 0 ? (
            <p className="py-2 text-center text-sm text-gray-400">當天無紀錄</p>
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
