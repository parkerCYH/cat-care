import {
  useGetApiV1CatCareCatsCatIdBowelMovements,
  useGetApiV1CatCareCatsCatIdVomitRecords,
  useGetApiV1CatCareCatsCatIdWeightRecords,
} from '@/api/generated/cat-care/cat-care';
import { useMessages } from '@/i18n/language';
import { todayInTaipei, toDayNumber, toTaipeiDateParam } from '@/lib/date';
import { variant } from '../../../mockup/settings';

const dayOf = (instant: string) => toDayNumber(toTaipeiDateParam(instant));

function averageGap(days: number[]) {
  if (days.length < 2) return null;
  const gap = (Math.max(...days) - Math.min(...days)) / (days.length - 1);
  return String(Math.round(gap * 10) / 10);
}

export function RecentStatus({ catId }: { catId: string }) {
  const m = useMessages();
  const bowels = useGetApiV1CatCareCatsCatIdBowelMovements(catId).data;
  const weights = useGetApiV1CatCareCatsCatIdWeightRecords(catId).data;
  const vomits = useGetApiV1CatCareCatsCatIdVomitRecords(catId).data;
  if (!bowels || !weights || !vomits) return null;

  const today = toDayNumber(todayInTaipei());
  const ago = (instant: string) => today - dayOf(instant);
  const rows: { key: string; icon: string; label: string; caption: string; value: string; details: string[] }[] = [];

  if (bowels.length) {
    const days = bowels.map((record) => ago(record.recordedAt));
    const recent = averageGap(days.filter((day) => day < 30));
    const past = averageGap(days.filter((day) => day >= 181 && day <= 210));
    rows.push({
      key: 'bowel',
      icon: '💩',
      label: m.timeline.bowel,
      caption: m.home.statusBowelLast,
      value: m.home.statusDaysAgo(Math.min(...days)),
      details: [
        ...(recent ? [m.home.statusRecentGap(recent)] : []),
        ...(past ? [m.home.statusPastGap(past)] : []),
      ],
    });
  }

  if (weights.length) {
    const sorted = [...weights].sort((a, b) => b.measuredAt.localeCompare(a.measuredAt));
    const latest = sorted[0]!;
    const past = sorted
      .filter((record) => Math.abs(ago(record.measuredAt) - 90) <= 15)
      .sort((a, b) => Math.abs(ago(a.measuredAt) - 90) - Math.abs(ago(b.measuredAt) - 90))[0];
    const kg = (grams: number) => Math.round(grams / 10) / 100;
    const shortDate = (instant: string) =>
      toTaipeiDateParam(instant).slice(5).split('-').map(Number).join('/');
    rows.push({
      key: 'weight',
      icon: '⚖️',
      label: m.timeline.weight,
      caption: `${m.home.statusWeightLast} · ${m.home.statusDaysAgo(ago(latest.measuredAt))}`,
      value: m.home.statusKg(kg(latest.weightGrams)),
      details: past ? [m.home.statusPastWeight(kg(past.weightGrams), shortDate(past.measuredAt))] : [],
    });
  }

  if (vomits.length) {
    rows.push({
      key: 'vomit',
      icon: '🤮',
      label: m.timeline.vomit,
      caption: m.home.statusVomitPeriod,
      value: m.home.statusTimes(vomits.filter((record) => ago(record.recordedAt) < 30).length),
      details: [],
    });
  }

  if (!rows.length) return null;

  if (variant === 'b') {
    return (
      <section aria-label={m.home.statusTitle} className="grid grid-cols-3 gap-2">
        {rows.map((row) => (
          <div key={row.key} className="flex flex-col gap-0.5 rounded-xl bg-gray-100 p-2">
            <h2 className="text-xs text-gray-500">
              <span aria-hidden="true">{row.icon}</span> {row.label}
            </h2>
            <p className="text-lg font-semibold text-gray-900">{row.value}</p>
            <p className="text-xs text-gray-500">{row.caption}</p>
            {row.details.map((detail) => (
              <p key={detail} className="mt-1 text-xs text-gray-700">
                {detail}
              </p>
            ))}
          </div>
        ))}
      </section>
    );
  }

  return (
    <section aria-label={m.home.statusTitle} className="flex flex-col divide-y divide-gray-200 rounded-xl bg-gray-100 px-3">
      {rows.map((row) => (
        <div key={row.key} className="flex gap-3 py-2">
          <h2 className="w-20 shrink-0 text-sm text-gray-500">
            <span aria-hidden="true">{row.icon}</span> {row.label}
          </h2>
          <div className="flex flex-col">
            <p className="text-sm text-gray-900">
              <span className="text-gray-500">{row.caption}</span> <span className="font-semibold">{row.value}</span>
            </p>
            {row.details.map((detail) => (
              <p key={detail} className="text-xs text-gray-700">
                {detail}
              </p>
            ))}
          </div>
        </div>
      ))}
    </section>
  );
}
