import { useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useInfiniteQuery } from '@tanstack/react-query';
import {
  getApiV1CatCareCatsCatIdTimeline,
  getGetApiV1CatCareCatsCatIdTimelineQueryKey,
} from '@/api/generated/cat-care/cat-care';
import type { GetApiV1CatCareCatsCatIdTimeline200ItemsItem as TimelineItem } from '@/api/generated/model';
import { EmptyState } from '@/components/EmptyState';
import { RetryButton } from '@/components/RetryState/RetryButton';
import { useCurrentCat } from '@/hooks/useCurrentCat';
import { addDays, formatGroupLabel, formatTime, toDateParam, toTaipeiDateParam } from '@/lib/date';
import { formatSite, formatVolume } from '@/lib/fluidInjection';
import { formatStoolType } from '@/lib/stoolType';
import { formatVomitType } from '@/lib/vomit';
import { WEIGHT_METHOD_LABELS } from '@/lib/weightMethod';
import { formatKg } from '@/pages/weight/weightShared';

const WINDOW_DAYS = 30;

const TYPES = {
  bowel: { label: '排便', icon: '💩', path: '/bowel' },
  vomit: { label: '嘔吐', icon: '🤮', path: '/vomit' },
  fluid: { label: '點滴', icon: '💉', path: '/fluid-injection' },
  weight: { label: '體重', icon: '⚖️', path: '/weight' },
  bloodwork: { label: '驗血', icon: '🩸', path: '/bloodwork' },
} as const;

type RecordType = keyof typeof TYPES;

const FILTERS: { value: RecordType | null; label: string }[] = [
  { value: null, label: '全部' },
  ...(Object.keys(TYPES) as RecordType[]).map((value) => ({ value, label: TYPES[value].label })),
];

function windowEndingAt(to: string) {
  return { from: toDateParam(addDays(new Date(`${to}T00:00:00`), 1 - WINDOW_DAYS)), to };
}

function summarize(item: TimelineItem): string {
  switch (item.type) {
    case 'bowel':
      return formatStoolType(item.stoolType);
    case 'vomit':
      return formatVomitType(item.vomitType, item.vomitTypeOther);
    case 'fluid':
      return `${formatSite(item.site, item.siteOther)} · ${formatVolume(item.volumeMl)}`;
    case 'weight':
      return [formatKg(item.weightGrams), item.method && WEIGHT_METHOD_LABELS[item.method]]
        .filter(Boolean)
        .join(' · ');
    case 'bloodwork':
      return item.status === 'draft' ? '拍照辨識結果' : '驗血紀錄';
  }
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
  const { catId, isLoading, isError, refetch } = useCurrentCat();

  if (isLoading) {
    return <div className="px-4 py-6 text-sm text-gray-500">載入中…</div>;
  }

  if (isError) {
    return (
      <div className="flex flex-col items-center gap-2 px-4 py-8">
        <p className="text-sm font-medium text-red-600">載入失敗</p>
        <RetryButton onRetry={() => refetch()} />
      </div>
    );
  }

  if (!catId) {
    return <div className="px-4 py-6 text-sm text-gray-500">尚未加入任何貓咪</div>;
  }

  return <Timeline key={catId} catId={catId} />;
}

function Timeline({ catId }: { catId: string }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const filter = FILTERS.find((f) => f.value === searchParams.get('type'))?.value ?? null;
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
    <div className="flex flex-col gap-4 px-4 py-4">
      <h1 className="text-base font-semibold text-gray-900">歷史紀錄</h1>

      <div className="flex gap-1">
        {FILTERS.map((option) => (
          <button
            key={option.label}
            type="button"
            aria-pressed={filter === option.value}
            onClick={() =>
              setSearchParams(option.value ? { type: option.value } : {}, { replace: true })
            }
            className={`min-h-9 flex-1 whitespace-nowrap rounded-full border text-[13px] ${
              filter === option.value
                ? 'border-gray-900 bg-gray-900 text-white'
                : 'border-gray-200 text-gray-700'
            }`}
          >
            {option.label}
          </button>
        ))}
      </div>

      {filter === 'bloodwork' && (
        <Link
          to="/bloodwork/table"
          className="rounded-xl border border-gray-900 py-3 text-center text-sm font-semibold text-gray-900"
        >
          請 AI 給建議
        </Link>
      )}

      {groupByDate(visible).map((group) => (
        <section key={group.label} className="flex flex-col gap-2">
          <h2 className="text-xs font-medium text-gray-500">{group.label}</h2>
          <ul className="flex flex-col gap-2">
            {group.items.map((item) => (
              <li key={`${item.type}-${item.id}`}>
                <Link
                  to={`${TYPES[item.type].path}/${item.id}`}
                  className="flex min-h-12 items-center gap-2 rounded-xl border border-gray-100 bg-gray-50 px-3 py-2"
                >
                  <span role="img" aria-label={TYPES[item.type].label}>
                    {TYPES[item.type].icon}
                  </span>
                  <span className="text-sm tabular-nums text-gray-500">
                    {formatTime(item.occurredAt)}
                  </span>
                  <span
                    className={`min-w-0 flex-1 truncate text-sm ${
                      item.type === 'bowel' && item.isAbnormal
                        ? 'font-semibold text-red-600'
                        : 'text-gray-900'
                    }`}
                  >
                    {summarize(item)}
                  </span>
                  {item.type === 'bloodwork' && item.status === 'draft' && (
                    <span className="shrink-0 rounded-md bg-amber-100 px-1.5 text-xs text-amber-800">
                      待確認
                    </span>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}

      {isError ? (
        <div className="flex flex-col items-center gap-2 py-8">
          <p className="text-sm font-medium text-red-600">載入失敗</p>
          <RetryButton
            onRetry={() => (isFetchNextPageError ? fetchNextPage() : refetch())}
            isPending={isFetching}
          />
        </div>
      ) : reachedEnd && items.length === 0 ? (
        <EmptyState icon="🐾" text="還沒有任何紀錄" ctaLabel="回首頁記一筆" ctaHref="/" />
      ) : reachedEnd ? (
        <p className="py-6 text-center text-sm text-gray-400">沒有更早的紀錄</p>
      ) : isFetching ? (
        <p className="py-6 text-center text-sm text-gray-400">載入中…</p>
      ) : (
        <div key={data?.pages.length} ref={sentinelRef} className="h-4" />
      )}
    </div>
  );
}
