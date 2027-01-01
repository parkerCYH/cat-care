import type { GetApiV1CatCareCatsCatIdTimeline200ItemsItem as TimelineItem } from '@/api/generated/model';
import { fromDayNumber, toDayNumber, toTaipeiDateParam } from '@/lib/date';

export const MAX_SUMMARY_DAYS = 366;
const DEFAULT_DAYS = 90;

export function summaryPeriod(start: string | null, today: string) {
  const earliest = fromDayNumber(toDayNumber(today) - MAX_SUMMARY_DAYS + 1);
  const wanted = start ?? fromDayNumber(toDayNumber(today) - DEFAULT_DAYS + 1);
  return { from: wanted < earliest ? earliest : wanted, to: today, clipped: wanted < earliest };
}

export function summarize(items: TimelineItem[]) {
  const sorted = [...items].sort((a, b) => a.occurredAt.localeCompare(b.occurredAt));
  const weights = sorted.flatMap((item) => (item.type === 'weight' ? [item.weightGrams / 1000] : []));
  const bowels = sorted.flatMap((item) => (item.type === 'bowel' ? [item] : []));
  const vomits = sorted.flatMap((item) => (item.type === 'vomit' ? [item] : []));
  const fluids = sorted.flatMap((item) => (item.type === 'fluid' ? [item] : []));
  const bowelDays = bowels.map((item) => toDayNumber(toTaipeiDateParam(item.occurredAt)));
  const gaps = bowelDays.slice(1).map((day, index) => day - bowelDays[index]!);

  return {
    weights,
    bowel: {
      count: bowels.length,
      abnormal: bowels.filter((item) => item.isAbnormal).length,
      averageGap: gaps.length ? gaps.reduce((sum, gap) => sum + gap, 0) / gaps.length : null,
      longestGap: gaps.length ? Math.max(...gaps) : null,
    },
    vomits,
    fluid: { count: fluids.length, totalMl: fluids.reduce((sum, item) => sum + item.volumeMl, 0) },
  };
}
