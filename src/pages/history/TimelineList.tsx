import { useCallback, type ReactNode } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import {
  getApiV1CatCareCatsCatIdTimeline,
  getGetApiV1CatCareCatsCatIdTimelineQueryKey,
} from '@/api/generated/cat-care/cat-care';
import type { GetApiV1CatCareCatsCatIdTimeline200ItemsItem as TimelineItem } from '@/api/generated/model';
import { RetryButton } from '@/components/RetryState/RetryButton';
import { TimelineRow } from '@/components/TimelineRow';
import { useMessages } from '@/i18n/language';
import { addDays, formatGroupLabel, toDateParam, toTaipeiDateParam } from '@/lib/date';
import type { TimelineType } from '@/lib/timeline';

const WINDOW_DAYS = 30;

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

export function TimelineList({
  catId,
  filter,
  renderEmpty,
}: {
  catId: string;
  filter: TimelineType | null;
  renderEmpty: (totalCount: number) => ReactNode;
}) {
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
  const empty = reachedEnd && visible.length === 0 && renderEmpty(items.length);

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
      ) : empty ? (
        empty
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
