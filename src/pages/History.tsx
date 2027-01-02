import { useMessages } from '@/i18n/language';
import { Link } from 'react-router-dom';
import { EmptyState } from '@/components/EmptyState';
import { RetryButton } from '@/components/RetryState/RetryButton';
import { useCurrentCat } from '@/hooks/useCurrentCat';
import { TIMELINE_TYPES, type TimelineType } from '@/lib/timeline';
import { CalendarView } from './history/CalendarView';
import { ChartView } from './history/ChartView';
import { TimelineList } from './history/TimelineList';
import { useHistoryParams } from './history/useHistoryParams';

const FILTERS: (TimelineType | null)[] = [null, ...(Object.keys(TIMELINE_TYPES) as TimelineType[])];

export function History() {
  const m = useMessages();
  const { catId, isLoading, isError, refetch } = useCurrentCat();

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

  return <HistoryViews key={catId} catId={catId} />;
}

const VIEWS = [
  { value: 'list' },
  { value: 'chart' },
  { value: 'calendar' },
] as const;

function HistoryViews({ catId }: { catId: string }) {
  const m = useMessages();
  const { searchParams, updateParams } = useHistoryParams();
  const filter = FILTERS.find((value) => value === searchParams.get('type')) ?? null;
  const view = VIEWS.find((v) => v.value === searchParams.get('view'))?.value ?? 'list';

  return (
    <div className="flex flex-col gap-4 px-4 py-4">
      <h1 className="text-base font-semibold text-gray-900">{m.history.title}</h1>

      <Link
        to="/summary"
        className="rounded-xl bg-gray-900 py-3 text-center text-sm font-semibold text-white"
      >
        🩺 {m.summary.button}
      </Link>

      <div className="flex gap-1 rounded-xl bg-gray-100 p-1">
        {VIEWS.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={view === option.value}
            onClick={() => updateParams({ view: option.value === 'list' ? null : option.value })}
            className={`min-h-10 flex-1 rounded-lg text-sm ${
              view === option.value ? 'bg-white font-semibold text-gray-900 shadow' : 'text-gray-500'
            }`}
          >
            {m.history[option.value]}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap gap-1">
        {FILTERS.map((option) => (
          <button
            key={option ?? 'all'}
            type="button"
            aria-pressed={filter === option}
            onClick={() => updateParams({ type: option })}
            className={`min-h-9 grow whitespace-nowrap rounded-full border px-3 text-[13px] ${
              filter === option
                ? 'border-gray-900 bg-gray-900 text-white'
                : 'border-gray-200 text-gray-700'
            }`}
          >
            {option ? m.timeline[option] : m.history.all}
          </button>
        ))}
      </div>

      {filter === 'bloodwork' && (
        <Link
          to="/health-checks"
          className="rounded-xl border border-gray-900 py-3 text-center text-sm font-semibold text-gray-900"
        >
          {m.history.askAi}
        </Link>
      )}

      {view === 'chart' ? (
        <ChartView catId={catId} filter={filter} />
      ) : view === 'calendar' ? (
        <CalendarView catId={catId} filter={filter} />
      ) : (
        <TimelineList
          catId={catId}
          filter={filter}
          renderEmpty={(totalCount) =>
            totalCount === 0 && (
              <EmptyState icon="🐾" text={m.history.empty} ctaLabel={m.history.emptyCta} ctaHref="/" />
            )
          }
        />
      )}
    </div>
  );
}
