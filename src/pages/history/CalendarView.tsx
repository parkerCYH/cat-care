import { useMessages } from '@/i18n/language';
import { keepPreviousData } from '@tanstack/react-query';
import { useGetApiV1CatCareCatsCatIdTimeline } from '@/api/generated/cat-care/cat-care';
import { addMonths, endOfMonth, toDateParam, toTaipeiDateParam } from '@/lib/date';
import { TIMELINE_TYPES, type TimelineType } from '@/lib/timeline';
import { DayRecords } from './DayRecords';
import { Legend } from './Legend';
import { useHistoryParams } from './useHistoryParams';

const TYPES = Object.keys(TIMELINE_TYPES) as TimelineType[];

export function CalendarView({ catId, filter }: { catId: string; filter: TimelineType | null }) {
  const m = useMessages();
  const { searchParams, updateParams } = useHistoryParams();
  const today = toTaipeiDateParam(new Date().toISOString());
  const thisMonth = today.slice(0, 7);
  const requested = searchParams.get('month');
  const month =
    requested && /^\d{4}-(0[1-9]|1[0-2])$/.test(requested) && requested < thisMonth
      ? requested
      : thisMonth;
  const first = new Date(`${month}-01T00:00:00`);
  const lastDate = toDateParam(endOfMonth(first));
  const selected = searchParams.get('day') ?? today;
  const period = { from: `${month}-01`, to: lastDate < today ? lastDate : today };

  const { data, isError, isFetching, isPlaceholderData, refetch } = useGetApiV1CatCareCatsCatIdTimeline(
    catId,
    period,
    { query: { placeholderData: keepPreviousData } },
  );
  const items = (data?.items ?? []).filter((item) => !filter || item.type === filter);

  const loaded = isPlaceholderData ? undefined : data;
  const reachedStart = loaded?.previousDate === null;
  const firstRecordDay = reachedStart
    ? loaded.items.map((item) => toTaipeiDateParam(item.occurredAt)).sort()[0]
    : undefined;
  const isBeforeAnyRecord = reachedStart && !firstRecordDay && month < thisMonth;

  function showMonth(delta: number) {
    const target = addMonths(first, delta);
    const targetMonth = toDateParam(target).slice(0, 7);
    const day = targetMonth === thisMonth ? today : toDateParam(endOfMonth(target));
    updateParams({ month: targetMonth, day });
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <button
          type="button"
          aria-label={m.history.previousMonth}
          className="h-10 w-10 disabled:text-gray-300"
          disabled={!loaded || reachedStart}
          onClick={() => showMonth(-1)}
        >
          ‹
        </button>
        <span className="text-sm font-semibold">
          {m.history.monthTitle(first)}
        </span>
        <button
          type="button"
          aria-label={m.history.nextMonth}
          className="h-10 w-10 disabled:text-gray-300"
          disabled={month >= thisMonth}
          onClick={() => showMonth(1)}
        >
          ›
        </button>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center">
        {m.history.weekdays.map((weekday) => (
          <span key={weekday} className="text-xs text-gray-400">
            {weekday}
          </span>
        ))}
        {Array.from({ length: first.getDay() }, (_, index) => (
          <span key={`blank-${index}`} />
        ))}
        {Array.from({ length: Number(lastDate.slice(8)) }, (_, index) => {
          const day = `${month}-${String(index + 1).padStart(2, '0')}`;
          const records = items.filter((item) => toTaipeiDateParam(item.occurredAt) === day);
          const isAbnormal = records.some((item) => item.type === 'bowel' && item.isAbnormal);
          return (
            <button
              key={day}
              type="button"
              data-day={day}
              data-abnormal={isAbnormal}
              aria-pressed={selected === day}
              disabled={
                day > today || isBeforeAnyRecord || (!!firstRecordDay && day < firstRecordDay)
              }
              onClick={() => updateParams({ day })}
              className={`flex h-12 flex-col items-center justify-center rounded-lg border text-sm disabled:text-gray-300 ${
                isAbnormal ? 'bg-red-100 font-bold text-red-700' : ''
              } ${selected === day ? 'border-gray-900' : 'border-transparent'}`}
            >
              {index + 1}
              <span className="flex h-2 gap-0.5">
                {TYPES.filter((type) => records.some((item) => item.type === type)).map((type) => (
                  <span
                    key={type}
                    data-type={type}
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: TIMELINE_TYPES[type].color }}
                  />
                ))}
              </span>
            </button>
          );
        })}
      </div>

      <Legend types={TYPES} />
      <p className="text-xs text-gray-500">{m.history.abnormalHint}</p>

      <DayRecords
        day={selected}
        period={period}
        items={items}
        isError={isError}
        isFetching={isFetching}
        onRetry={() => void refetch()}
      />
    </div>
  );
}
