import {
  useGetApiV1CatCareCatsCatIdBowelMovements,
  useGetApiV1CatCareCatsCatIdVomitRecords,
  useGetApiV1CatCareCatsCatIdWeightRecords,
} from '@/api/generated/cat-care/cat-care';
import { useMessages } from '@/i18n/language';
import { todayInTaipei } from '@/lib/date';
import { recentStatus } from '@/lib/recentStatus';
import { TIMELINE_TYPES } from '@/lib/timeline';

const formatGap = (gap: number) => String(Math.round(gap * 10) / 10);
const formatShortDate = (date: string) => date.slice(5).split('-').map(Number).join('/');

function StatusRow({
  type,
  caption,
  value,
  suffix,
  details = [],
}: {
  type: 'bowel' | 'weight' | 'vomit';
  caption: string;
  value: string;
  suffix?: string;
  details?: string[];
}) {
  const m = useMessages();

  return (
    <div className="flex gap-3 py-2">
      <h2 className="w-20 shrink-0 text-sm text-gray-500">
        <span aria-hidden="true">{TIMELINE_TYPES[type].icon}</span> {m.timeline[type]}
      </h2>
      <div className="flex flex-col">
        <p className="text-sm text-gray-900">
          <span className="text-gray-500">{caption}</span> <span className="font-semibold">{value}</span>
          {suffix && <span className="text-gray-500">{suffix}</span>}
        </p>
        {details.map((detail) => (
          <p key={detail} className="text-xs text-gray-700">
            {detail}
          </p>
        ))}
      </div>
    </div>
  );
}

export function RecentStatus({ catId }: { catId: string }) {
  const m = useMessages();
  const bowels = useGetApiV1CatCareCatsCatIdBowelMovements(catId).data;
  const weights = useGetApiV1CatCareCatsCatIdWeightRecords(catId).data;
  const vomits = useGetApiV1CatCareCatsCatIdVomitRecords(catId).data;
  if (!bowels || !weights || !vomits) return null;

  const { bowel, weight, vomit } = recentStatus({ bowels, weights, vomits }, todayInTaipei());
  if (!bowel && !weight && !vomit) return null;

  return (
    <section aria-label={m.home.statusTitle} className="flex flex-col divide-y divide-gray-200 rounded-xl bg-gray-100 px-3">
      {bowel && (
        <StatusRow
          type="bowel"
          caption={m.home.statusLast}
          value={m.home.statusDaysAgo(bowel.daysAgo)}
          details={[
            bowel.recentGap === null ? null : m.home.statusRecentGap(formatGap(bowel.recentGap)),
            bowel.pastGap === null ? null : m.home.statusPastGap(formatGap(bowel.pastGap)),
          ].filter((detail) => detail !== null)}
        />
      )}
      {weight && (
        <StatusRow
          type="weight"
          caption={m.home.statusLast}
          value={m.home.statusKg(weight.kg)}
          suffix={m.home.statusWeightAge(m.home.statusDaysAgo(weight.daysAgo))}
          details={weight.past ? [m.home.statusPastWeight(weight.past.kg, formatShortDate(weight.past.date))] : []}
        />
      )}
      {vomit && (
        <StatusRow type="vomit" caption={m.home.statusVomitPeriod} value={m.home.statusTimes(vomit.recentCount)} />
      )}
    </section>
  );
}
