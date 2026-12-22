import { keepPreviousData } from '@tanstack/react-query';
import { useGetApiV1CatCareCatsCatIdTimeline } from '@/api/generated/cat-care/cat-care';
import { fromDayNumber, toDayNumber, toTaipeiDateParam } from '@/lib/date';
import type { TimelineType } from '@/lib/timeline';
import { ChartSvg, DOT_TYPES } from './ChartSvg';
import { DayRecords } from './DayRecords';
import { Legend } from './Legend';
import { useChartRange } from './useChartRange';
import { useHistoryParams } from './useHistoryParams';

const RANGES = [
  { span: 30, label: '1 個月' },
  { span: 90, label: '3 個月' },
  { span: 365, label: '1 年' },
];

export function ChartView({ catId, filter }: { catId: string; filter: TimelineType | null }) {
  const { searchParams } = useHistoryParams();
  const today = toTaipeiDateParam(new Date().toISOString());
  const selected = searchParams.get('day') ?? today;
  const { range, period, syncRef, showSpan, svgProps } = useChartRange(today);

  const { data, isError, isFetching, refetch } = useGetApiV1CatCareCatsCatIdTimeline(
    catId,
    period,
    { query: { placeholderData: keepPreviousData } },
  );
  const items = data?.items ?? [];
  const dated = items.map((item) => ({
    item,
    day: toDayNumber(toTaipeiDateParam(item.occurredAt)),
  }));
  const earliest =
    data && data.previousDate === null
      ? Math.min(toDayNumber(today) + 1, ...dated.map((entry) => entry.day))
      : -Infinity;
  const fromLabel = fromDayNumber(Math.floor(range.end - range.span));
  const toLabel = fromDayNumber(Math.ceil(range.end) - 1);

  return (
    <div ref={syncRef(earliest)} className="flex flex-col gap-3">
      <div className="flex gap-1">
        {RANGES.map((option) => (
          <button
            key={option.span}
            type="button"
            aria-pressed={Math.round(range.span) === option.span}
            onClick={() => showSpan(option.span)}
            className="min-h-9 flex-1 rounded-full border border-gray-200 text-[13px] aria-pressed:border-gray-900 aria-pressed:bg-gray-900 aria-pressed:text-white"
          >
            {option.label}
          </button>
        ))}
      </div>

      <p data-testid="chart-range" className="text-center text-xs tabular-nums text-gray-500">
        {fromLabel} 至 {toLabel}
      </p>

      <ChartSvg
        dated={dated}
        filter={filter}
        range={range}
        selected={selected}
        fromLabel={fromLabel}
        toLabel={toLabel}
        svgProps={svgProps}
      />

      <Legend types={['weight', ...DOT_TYPES]} />

      {selected >= period.from && selected <= period.to && (
        <DayRecords
          day={selected}
          items={items.filter((item) => !filter || item.type === filter)}
          isError={isError}
          isFetching={isFetching}
          onRetry={() => void refetch()}
        />
      )}
    </div>
  );
}
