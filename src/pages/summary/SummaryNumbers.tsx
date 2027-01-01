import { useMessages } from '@/i18n/language';
import { fill, linePositions, type summarize } from '@/lib/visitSummary';
import { Card } from './SummaryCard';

export function SummaryNumbers({ stats }: { stats: ReturnType<typeof summarize> }) {
  const m = useMessages();
  const { weights, bowel, vomit, fluid } = stats;
  const none = <p className="text-sm text-gray-400">{m.summary.none}</p>;
  const now = weights.at(-1)?.kg;
  const first = weights[0]?.kg;
  const change = weights.length > 1 ? now! - first! : null;
  const kinds = vomit.kinds.map(([kind, count]) => `${kind} ${fill(m.summary.times, count)}`);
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
                {fill(m.summary.weightFrom, first!.toFixed(2))} · <b>{change > 0 ? '+' : ''}{change.toFixed(2)} kg</b>
              </p>
            )}
          </div>
          {weights.length > 1 && <Line weights={weights} />}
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
    { title: m.summary.vomit, count: vomit.count, main: fill(m.summary.times, vomit.count), details: kinds },
    { title: m.summary.fluid, count: fluid.count, main: fill(m.summary.times, fluid.count), details: [fill(m.summary.totalMl, fluid.totalMl)] },
  ];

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

function Line({ weights }: { weights: { day: number; kg: number }[] }) {
  const values = weights.map((weight) => weight.kg);
  const positions = linePositions(weights.map((weight) => weight.day));
  const min = Math.min(...values);
  const range = Math.max(...values) - min || 1;
  const points = values
    .map((value, index) => `${4 + positions[index]! * 112},${36 - ((value - min) / range) * 32}`)
    .join(' ');
  return (
    <svg viewBox="0 0 120 40" className="h-12 w-32 shrink-0" aria-hidden="true">
      <polyline points={points} fill="none" stroke="#111827" strokeWidth="2" />
    </svg>
  );
}
