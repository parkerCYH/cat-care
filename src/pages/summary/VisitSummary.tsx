import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { variant } from '../../../mockup/settings';
import {
  useGetApiV1CatCareCatsCatIdBloodworkRecords,
  useGetApiV1CatCareCatsCatIdTimeline,
  useGetApiV1CatCareCatsCatIdVisitRecords,
} from '@/api/generated/cat-care/cat-care';
import type { GetApiV1CatCareCatsCatIdBloodworkRecords200Item as BloodworkRecord } from '@/api/generated/model';
import { RetryButton } from '@/components/RetryState/RetryButton';
import { useCurrentCat } from '@/hooks/useCurrentCat';
import { useMessages } from '@/i18n/language';
import { BIOCHEM_FIELDS, CBC_FIELDS } from '@/lib/bloodwork';
import { todayInTaipei, toTaipeiDateParam } from '@/lib/date';
import { summarize, summaryPeriod } from '@/lib/visitSummary';
import { formatVomitType } from '@/lib/vomit';

const fill = (text: string, value: string | number) => text.replace(/\{\w+\}/, String(value));

export function VisitSummary() {
  const m = useMessages();
  const { catId, isLoading } = useCurrentCat();
  if (isLoading || !catId) return <p className="px-4 py-6 text-sm text-gray-500">{m.common.loading}</p>;
  return <SummaryOfCat key={catId} catId={catId} />;
}

function SummaryOfCat({ catId }: { catId: string }) {
  const m = useMessages();
  const visits = useGetApiV1CatCareCatsCatIdVisitRecords(catId);
  const [choice, setChoice] = useState<string | null>(null);
  const [customDate, setCustomDate] = useState('');
  const today = todayInTaipei();
  const list = [...(visits.data ?? [])].sort((a, b) => b.visitDate.localeCompare(a.visitDate));
  const selected = choice ?? list[0]?.id ?? 'recent';
  const visit = list.find((item) => item.id === selected);
  const start = selected === 'custom' ? customDate || null : (visit?.visitDate ?? null);
  const period = summaryPeriod(start, today);
  const timeline = useGetApiV1CatCareCatsCatIdTimeline(catId, { from: period.from, to: period.to });
  const bloodworks = useGetApiV1CatCareCatsCatIdBloodworkRecords(catId);
  const queries = [visits, timeline, bloodworks];
  const failed = queries.some((query) => query.isError);
  const shownVisit = visit ?? list[0];

  return (
    <div className="flex flex-col gap-3 px-4 py-4">
      <div className="flex items-center justify-between">
        <h1 className="text-base font-semibold text-gray-900">{m.summary.title}</h1>
        <Link to="/history" className="text-sm text-gray-500 underline">{m.summary.back}</Link>
      </div>

      {failed ? (
        <div className="flex flex-col items-center gap-2 py-8">
          <p className="text-sm font-medium text-red-600">{m.summary.loadFailed}</p>
          <RetryButton onRetry={() => queries.forEach((query) => void query.refetch())} />
        </div>
      ) : !visits.data || !timeline.data || !bloodworks.data ? (
        <p className="py-8 text-center text-sm text-gray-400">{m.common.loading}</p>
      ) : (
        <>
          <label className="flex items-center gap-2 text-sm text-gray-600">
            <span className="shrink-0">{m.summary.since}</span>
            <select
              value={selected}
              onChange={(event) => setChoice(event.target.value)}
              className="min-h-10 min-w-0 flex-1 rounded-lg border border-gray-200 bg-white px-2"
            >
              {list.map((item) => (
                <option key={item.id} value={item.id}>{fill(m.summary.sinceVisit, item.visitDate)}</option>
              ))}
              {list.length === 0 && <option value="recent">{m.summary.recent}</option>}
              <option value="custom">{m.summary.custom}</option>
            </select>
          </label>
          {selected === 'custom' && (
            <input
              type="date"
              aria-label={m.summary.custom}
              value={customDate}
              max={today}
              onChange={(event) => setCustomDate(event.target.value)}
              className="min-h-10 rounded-lg border border-gray-200 px-2 text-sm"
            />
          )}
          <p className="text-sm font-semibold text-gray-900">{period.from} ~ {period.to}</p>
          {period.clipped && <p className="text-sm text-amber-700">{m.summary.clipped}</p>}

          <Numbers stats={summarize(timeline.data.items)} />

          <Bloodwork
            records={bloodworks.data
              .filter((record) => record.status === 'confirmed')
              .filter((record) => {
                const date = toTaipeiDateParam(record.recordedAt);
                return date >= period.from && date <= period.to;
              })
              .sort((a, b) => a.recordedAt.localeCompare(b.recordedAt))
              .slice(-2)}
          />

          {shownVisit && (
            <Card title={`${m.summary.lastVisit} ${list[0]!.visitDate}`}>
              <p className="text-xs text-gray-500">{m.summary.advice}</p>
              <p className="whitespace-pre-wrap text-sm text-gray-900">{list[0]!.vetAdvice || m.summary.empty}</p>
              <p className="mt-2 text-xs text-gray-500">{m.summary.medication}</p>
              <p className="whitespace-pre-wrap text-sm text-gray-900">{list[0]!.medication || m.summary.empty}</p>
            </Card>
          )}
        </>
      )}
    </div>
  );
}

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-gray-200 p-3">
      <h2 className="mb-1 text-sm font-semibold text-gray-500">{title}</h2>
      {children}
    </section>
  );
}

function Line({ values }: { values: number[] }) {
  const min = Math.min(...values);
  const range = Math.max(...values) - min || 1;
  const points = values
    .map((value, index) => `${4 + (index / (values.length - 1)) * 112},${36 - ((value - min) / range) * 32}`)
    .join(' ');
  return (
    <svg viewBox="0 0 120 40" className="h-12 w-32 shrink-0" aria-hidden="true">
      <polyline points={points} fill="none" stroke="#111827" strokeWidth="2" />
    </svg>
  );
}

function Numbers({ stats }: { stats: ReturnType<typeof summarize> }) {
  const m = useMessages();
  const { weights, bowel, vomits, fluid } = stats;
  const none = <p className="text-sm text-gray-400">{m.summary.none}</p>;
  const now = weights.at(-1);
  const change = weights.length > 1 ? now! - weights[0]! : null;
  const kinds = [...new Set(vomits.map((item) => formatVomitType(item.vomitType, item.vomitTypeOther)))].map(
    (kind) =>
      `${kind} ${fill(m.summary.times, vomits.filter((item) => formatVomitType(item.vomitType, item.vomitTypeOther) === kind).length)}`,
  );
  const gapText = [
    bowel.averageGap !== null && fill(m.summary.averageGap, bowel.averageGap.toFixed(1)),
    bowel.longestGap !== null && fill(m.summary.longestGap, bowel.longestGap),
  ].filter((text): text is string => !!text);

  const weightCard = (
    <Card title={m.summary.weight}>
      {now === undefined ? none : (
        <div className="flex items-end justify-between gap-2">
          <div>
            <p className="text-4xl font-bold text-gray-900">{now.toFixed(2)}<span className="text-base font-normal"> kg</span></p>
            {change !== null && (
              <p className="text-sm text-gray-600">
                {fill(m.summary.weightFrom, weights[0]!.toFixed(2))} · <b>{change > 0 ? '+' : ''}{change.toFixed(2)} kg</b>
              </p>
            )}
          </div>
          {weights.length > 1 && <Line values={weights} />}
        </div>
      )}
    </Card>
  );
  const rows = [
    {
      title: m.summary.bowel,
      count: bowel.count,
      main: fill(m.summary.times, bowel.count),
      details: [fill(m.summary.abnormal, bowel.abnormal), ...gapText],
    },
    { title: m.summary.vomit, count: vomits.length, main: fill(m.summary.times, vomits.length), details: kinds },
    { title: m.summary.fluid, count: fluid.count, main: fill(m.summary.times, fluid.count), details: [fill(m.summary.totalMl, fluid.totalMl)] },
  ];

  if (variant === 'b') {
    return (
      <>
        {weightCard}
        <section className="divide-y divide-gray-100 rounded-2xl border border-gray-200 px-3">
          {rows.map((row) => (
            <div key={row.title} className="flex items-center gap-3 py-3">
              <h2 className="w-16 shrink-0 text-sm font-semibold text-gray-500">{row.title}</h2>
              {row.count ? (
                <>
                  <p className="w-14 shrink-0 text-2xl font-bold text-gray-900">{row.main}</p>
                  <p className="text-sm text-gray-600">{row.details.join(' · ')}</p>
                </>
              ) : none}
            </div>
          ))}
        </section>
      </>
    );
  }

  return (
    <>
      {weightCard}
      <div className="grid grid-cols-2 gap-3">
        {rows.map((row, index) => (
          <div key={row.title} className={index === 0 ? 'col-span-2' : ''}>
            <Card title={row.title}>
              {row.count ? (
                <>
                  <p className="text-3xl font-bold text-gray-900">{row.main}</p>
                  {row.details.map((detail) => (
                    <p key={detail} className="text-sm text-gray-600">{detail}</p>
                  ))}
                </>
              ) : none}
            </Card>
          </div>
        ))}
      </div>
    </>
  );
}

function Bloodwork({ records }: { records: BloodworkRecord[] }) {
  const m = useMessages();
  const fields = [...BIOCHEM_FIELDS, ...CBC_FIELDS].filter((field) =>
    records.some((record) => record[field.key] != null),
  );
  return (
    <Card title={m.summary.blood}>
      {records.length === 0 ? (
        <p className="text-sm text-gray-400">{m.summary.none}</p>
      ) : (
        <table className="w-full text-sm">
          <thead>
            <tr className="text-xs text-gray-500">
              <th className="text-left font-normal">{m.summary.item}</th>
              {records.map((record) => (
                <th key={record.id} className="text-right font-normal">{toTaipeiDateParam(record.recordedAt).slice(5)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {fields.map((field) => (
              <tr key={field.key} className="border-t border-gray-100">
                <td className="py-1 text-gray-600">{m.blood.fields[field.key]} <span className="text-xs text-gray-400">{field.unit}</span></td>
                {records.map((record) => (
                  <td key={record.id} className="text-right text-base font-semibold text-gray-900">{record[field.key] ?? '-'}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Card>
  );
}
