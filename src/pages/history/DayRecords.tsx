import { useMessages } from '@/i18n/language';
import { RetryButton } from '@/components/RetryState/RetryButton';
import { TimelineRow } from '@/components/TimelineRow';
import type { GetApiV1CatCareCatsCatIdTimeline200ItemsItem as TimelineItem } from '@/api/generated/model';
import { toTaipeiDateParam } from '@/lib/date';

interface DayRecordsProps {
  day: string;
  period: { from: string; to: string };
  items: TimelineItem[];
  isError: boolean;
  isFetching: boolean;
  onRetry: () => void;
}

export function DayRecords({ day, period, items, isError, isFetching, onRetry }: DayRecordsProps) {
  const m = useMessages();

  if (!isError && (day < period.from || day > period.to)) return null;

  const records = items.filter((item) => toTaipeiDateParam(item.occurredAt) === day);

  return (
    <section aria-label={m.history.dayRecords} className="flex flex-col gap-2">
      <h2 className="text-xs font-medium text-gray-500">{day.replaceAll('-', '/')}</h2>
      {isError ? (
        <div className="flex flex-col items-center gap-2 py-4">
          <p className="text-sm font-medium text-red-600">{m.history.loadFailed}</p>
          <RetryButton onRetry={onRetry} isPending={isFetching} />
        </div>
      ) : records.length > 0 ? (
        <ul className="flex flex-col gap-2">
          {records.map((item) => (
            <li key={`${item.type}-${item.id}`}>
              <TimelineRow item={item} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="py-4 text-center text-sm text-gray-400">
          {isFetching ? m.common.loading : m.history.noneThisDay}
        </p>
      )}
    </section>
  );
}
