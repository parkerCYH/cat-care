import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  useGetApiV1CatCareCatsCatIdBloodworkRecords,
  useGetApiV1CatCareCatsCatIdTimeline,
  useGetApiV1CatCareCatsCatIdVisitRecords,
} from '@/api/generated/cat-care/cat-care';
import { RetryButton } from '@/components/RetryState/RetryButton';
import { useCurrentCat } from '@/hooks/useCurrentCat';
import { useMessages } from '@/i18n/language';
import { todayInTaipei } from '@/lib/date';
import { recentBloodworks, summarize, summaryPeriod } from '@/lib/visitSummary';
import { SummaryBloodwork } from './SummaryBloodwork';
import { Card } from './SummaryCard';
import { SummaryFeeding } from './SummaryFeeding';
import { SummaryNumbers } from './SummaryNumbers';

export function VisitSummary() {
  const m = useMessages();
  const { catId, isLoading, isError, refetch } = useCurrentCat();
  if (isLoading) return <p className="px-4 py-6 text-sm text-gray-500">{m.common.loading}</p>;
  if (isError) {
    return (
      <div className="flex flex-col items-center gap-2 px-4 py-8">
        <p className="text-sm font-medium text-red-600">{m.history.loadFailed}</p>
        <RetryButton onRetry={() => refetch()} />
      </div>
    );
  }
  if (!catId) return <p className="px-4 py-6 text-sm text-gray-500">{m.history.noCats}</p>;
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
  const lastVisit = list[0];
  const stats = timeline.data && summarize(timeline.data.items, today);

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
      ) : !visits.data ? (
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
                <option key={item.id} value={item.id}>{m.summary.sinceVisit(item.visitDate)}</option>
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

          {!stats || !bloodworks.data ? (
            <p className="py-8 text-center text-sm text-gray-400">{m.common.loading}</p>
          ) : (
            <>
              <SummaryNumbers stats={stats} />
              <SummaryFeeding feeding={stats.feeding} />
              <SummaryBloodwork records={recentBloodworks(bloodworks.data, period.from, period.to)} />
              {lastVisit && (
                <Card title={`${m.summary.lastVisit} ${lastVisit.visitDate}`}>
                  <p className="text-xs text-gray-500">{m.summary.advice}</p>
                  <p className="whitespace-pre-wrap text-sm text-gray-900">{lastVisit.vetAdvice || m.summary.empty}</p>
                  <p className="mt-2 text-xs text-gray-500">{m.summary.medication}</p>
                  <p className="whitespace-pre-wrap text-sm text-gray-900">{lastVisit.medication || m.summary.empty}</p>
                </Card>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}
