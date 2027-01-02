import { toDayNumber, toTaipeiDateParam } from '@/lib/date';
import { averageGap } from '@/lib/visitSummary';

const RECENT_DAYS = 30;
const HALF_YEAR_AGO = { from: 181, to: 210 };
const PAST_WEIGHT = { target: 90, tolerance: 15 };

export function recentStatus(
  records: {
    bowels: { recordedAt: string }[];
    weights: { measuredAt: string; weightGrams: number }[];
    vomits: { recordedAt: string }[];
  },
  today: string,
) {
  const ago = (instant: string) => toDayNumber(today) - toDayNumber(toTaipeiDateParam(instant));
  const bowelDays = records.bowels.map((record) => ago(record.recordedAt));
  const weights = records.weights
    .map((record) => ({
      kg: Math.round(record.weightGrams / 10) / 100,
      date: toTaipeiDateParam(record.measuredAt),
      measuredAt: record.measuredAt,
      daysAgo: ago(record.measuredAt),
    }))
    .sort((a, b) => Date.parse(b.measuredAt) - Date.parse(a.measuredAt));
  const distance = (daysAgo: number) => Math.abs(daysAgo - PAST_WEIGHT.target);
  const past = weights
    .filter((weight) => distance(weight.daysAgo) <= PAST_WEIGHT.tolerance)
    .sort((a, b) => distance(a.daysAgo) - distance(b.daysAgo))[0];
  const latest = weights[0];

  return {
    bowel: bowelDays.length
      ? {
          daysAgo: Math.min(...bowelDays),
          recentGap: averageGap(bowelDays.filter((day) => day < RECENT_DAYS)),
          pastGap: averageGap(bowelDays.filter((day) => day >= HALF_YEAR_AGO.from && day <= HALF_YEAR_AGO.to)),
        }
      : null,
    weight: latest
      ? { kg: latest.kg, daysAgo: latest.daysAgo, past: past ? { kg: past.kg, date: past.date } : null }
      : null,
    vomit: records.vomits.length
      ? { recentCount: records.vomits.filter((record) => ago(record.recordedAt) < RECENT_DAYS).length }
      : null,
  };
}
