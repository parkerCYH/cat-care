import { useMessages } from '@/i18n/language';
import { useCallback } from 'react';
import { Link } from 'react-router-dom';
import { useInfiniteQuery } from '@tanstack/react-query';
import {
  getApiV1CatCareCatsCatIdTimeline,
  getGetApiV1CatCareCatsCatIdTimelineQueryKey,
} from '@/api/generated/cat-care/cat-care';
import type { GetApiV1CatCareCatsCatIdTimeline200ItemsItem as TimelineItem } from '@/api/generated/model';
import { EmptyState } from '@/components/EmptyState';
import { RetryButton } from '@/components/RetryState/RetryButton';
import { TimelineRow } from '@/components/TimelineRow';
import { useCurrentCat } from '@/hooks/useCurrentCat';
import { addDays, formatGroupLabel, toDateParam, toTaipeiDateParam } from '@/lib/date';
import { TIMELINE_TYPES, type TimelineType } from '@/lib/timeline';
import { CalendarView } from './history/CalendarView';
import { ChartView } from './history/ChartView';
import { useHistoryParams } from './history/useHistoryParams';

const WINDOW_DAYS = 30;

const FILTERS: (TimelineType | null)[] = [null, ...(Object.keys(TIMELINE_TYPES) as TimelineType[])];

function windowEndingAt(to: string) {
  return { from: toDateParam(addDays(new Date(`${to}T00:00:00`), 1 - WINDOW_DAYS)), to };
}

function groupByDate(items: TimelineItem[]) {
  const groups: { label: string; items: TimelineItem[] }[] = [];
  for (const item of items) {
    const label = formatGroupLabel(item.occurredAt);
    const last = groups[groups.length - 1];
    if (last?.label === label) {
      last.items.push(item);
    } else {
      groups.push({ label, items: [item] });
    }
  }
  return groups;
}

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
        <ListView catId={catId} filter={filter} />
      )}
    </div>
  );
}

function ListView({ catId, filter }: { catId: string; filter: TimelineType | null }) {
  const m = useMessages();
  const today = toTaipeiDateParam(new Date().toISOString());

  const { data, isError, isFetching, hasNextPage, fetchNextPage, refetch, isFetchNextPageError } =
    useInfiniteQuery({
      queryKey: [...getGetApiV1CatCareCatsCatIdTimelineQueryKey(catId), 'infinite', today],
      queryFn: ({ pageParam, signal }) =>
        getApiV1CatCareCatsCatIdTimeline(catId, windowEndingAt(pageParam), signal),
      initialPageParam: today,
      getNextPageParam: (lastPage) => lastPage.previousDate,
    });

  const sentinelRef = useCallback(
    (sentinel: HTMLDivElement | null) => {
      if (!sentinel) return;
      const observer = new IntersectionObserver((entries) => {
        if (entries[0]?.isIntersecting) {
          observer.disconnect();
          void fetchNextPage({ cancelRefetch: false });
        }
      });
      observer.observe(sentinel);
      return () => observer.disconnect();
    },
    [fetchNextPage],
  );

  const items = data?.pages.flatMap((page) => page.items) ?? [];
  const visible = filter ? items.filter((item) => item.type === filter) : items;
  const reachedEnd = !!data && !hasNextPage;

  return (
    <div className="flex flex-col gap-4">
      {groupByDate(visible).map((group) => (
        <section key={group.label} className="flex flex-col gap-2">
          <h2 className="text-xs font-medium text-gray-500">{group.label}</h2>
          <ul className="flex flex-col gap-2">
            {group.items.map((item) => (
              <li key={`${item.type}-${item.id}`}>
                <TimelineRow item={item} />
              </li>
            ))}
          </ul>
        </section>
      ))}

      {isError ? (
        <div className="flex flex-col items-center gap-2 py-8">
          <p className="text-sm font-medium text-red-600">{m.history.loadFailed}</p>
          <RetryButton
            onRetry={() => (isFetchNextPageError ? fetchNextPage() : refetch())}
            isPending={isFetching}
          />
        </div>
      ) : reachedEnd && items.length === 0 ? (
        <EmptyState icon="🐾" text={m.history.empty} ctaLabel={m.history.emptyCta} ctaHref="/" />
      ) : reachedEnd ? (
        <p className="py-6 text-center text-sm text-gray-400">{m.history.noEarlier}</p>
      ) : isFetching ? (
        <p className="py-6 text-center text-sm text-gray-400">{m.common.loading}</p>
      ) : (
        <div key={data?.pages.length} ref={sentinelRef} className="h-4" />
      )}
    </div>
  );
}
