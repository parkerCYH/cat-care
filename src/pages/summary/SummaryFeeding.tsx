import { useMessages } from '@/i18n/language';
import type { summarize } from '@/lib/visitSummary';
import { Card } from './SummaryCard';

export function SummaryFeeding({ feeding }: { feeding: ReturnType<typeof summarize>['feeding'] }) {
  const m = useMessages();
  const { dry, portions } = feeding;
  const rows = [
    ...(dry.count ? [{ food: 'dry' as const, text: m.summary.dryGiven(dry.count, dry.grams) }] : []),
    ...portions.map(({ food, total }) => ({ food, text: m.summary.portionsGiven(m.feeding.portionCount(total)) })),
  ];

  return (
    <Card title={m.timeline.feeding}>
      {rows.length === 0 ? (
        <p className="text-sm text-gray-400">{m.summary.none}</p>
      ) : (
        <dl className="flex flex-col gap-1">
          {rows.map((row) => (
            <div key={row.food} className="flex gap-3 text-sm">
              <dt className="w-24 shrink-0 text-gray-500">{m.feeding.foods[row.food]}</dt>
              <dd className="text-gray-900">{row.text}</dd>
            </div>
          ))}
        </dl>
      )}
    </Card>
  );
}
