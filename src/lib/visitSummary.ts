import type {
  GetApiV1CatCareCatsCatIdBloodworkRecords200Item as BloodworkRecord,
  GetApiV1CatCareCatsCatIdTimeline200ItemsItem as TimelineItem,
} from '@/api/generated/model';
import { fromDayNumber, toDayNumber, toTaipeiDateParam } from '@/lib/date';
import { formatVomitType } from '@/lib/vomit';

export const MAX_SUMMARY_DAYS = 366;
const DEFAULT_DAYS = 90;

export const fill = (text: string, value: string | number) => text.replace(/\{\w+\}/, String(value));

export function summaryPeriod(start: string | null, today: string) {
  const earliest = fromDayNumber(toDayNumber(today) - MAX_SUMMARY_DAYS + 1);
  const wanted = start ?? fromDayNumber(toDayNumber(today) - DEFAULT_DAYS + 1);
  const from = wanted < earliest ? earliest : wanted > today ? today : wanted;
  return { from, to: today, clipped: wanted < earliest };
}

export function linePositions(days: number[]) {
  const first = Math.min(...days);
  const span = Math.max(...days) - first || 1;
  return days.map((day) => (day - first) / span);
}

export function recentBloodworks(records: BloodworkRecord[], from: string, to: string) {
  return records
    .filter((record) => {
      const date = toTaipeiDateParam(record.recordedAt);
      return record.status === 'confirmed' && date >= from && date <= to;
    })
    .sort((a, b) => a.recordedAt.localeCompare(b.recordedAt))
    .slice(-2);
}

export function summarize(items: TimelineItem[], today: string) {
  const sorted = [...items].sort((a, b) => a.occurredAt.localeCompare(b.occurredAt));
  const dayOf = (item: TimelineItem) => toDayNumber(toTaipeiDateParam(item.occurredAt));
  const weights = sorted.flatMap((item) =>
    item.type === 'weight' ? [{ day: dayOf(item), kg: item.weightGrams / 1000 }] : [],
  );
  const bowels = sorted.flatMap((item) => (item.type === 'bowel' ? [item] : []));
  const vomits = sorted.flatMap((item) => (item.type === 'vomit' ? [item] : []));
  const fluids = sorted.flatMap((item) => (item.type === 'fluid' ? [item] : []));
  const bowelDays = bowels.map(dayOf);
  const gaps = bowelDays.slice(1).map((day, index) => day - bowelDays[index]!);
  const lastBowelDay = bowelDays.at(-1);
  const longest = lastBowelDay === undefined ? 0 : Math.max(toDayNumber(today) - lastBowelDay, ...gaps);
  const vomitKinds = new Map<string, number>();
  for (const item of vomits) {
    const kind = formatVomitType(item.vomitType, item.vomitTypeOther);
    vomitKinds.set(kind, (vomitKinds.get(kind) ?? 0) + 1);
  }

  return {
    weights,
    bowel: {
      count: bowels.length,
      abnormal: bowels.filter((item) => item.isAbnormal).length,
      averageGap: gaps.length ? gaps.reduce((sum, gap) => sum + gap, 0) / gaps.length : null,
      longestGap: longest > 0 ? longest : null,
    },
    vomit: { count: vomits.length, kinds: [...vomitKinds] },
    fluid: { count: fluids.length, totalMl: fluids.reduce((sum, item) => sum + item.volumeMl, 0) },
  };
}
