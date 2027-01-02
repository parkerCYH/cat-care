import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { feedingTexts, type FeedingRecord } from '@/lib/feeding';
import { formatDateTime } from '@/lib/date';
import { useMessages } from '@/i18n/language';

export function FeedingDetail() {
  const { id } = useParams<{ id: string }>();
  const { common } = useMessages();
  const t = feedingTexts();
  const { data: record } = useQuery({
    queryKey: ['feeding', id],
    queryFn: async () => (await (await fetch(`/api/v1/cat-care/feeding-records/${id}`)).json()) as FeedingRecord,
  });

  if (!record) return <div className="px-4 py-6 text-sm text-gray-500">{common.loading}</div>;

  const rows = [
    [common.time, formatDateTime(record.recordedAt)],
    [t.food, record.food === 'other' ? `${t.foods.other}:${record.foodOther}` : t.foods[record.food]],
    [t.amount, t.amounts[record.amount]],
    [t.grams, record.grams === null ? '—' : `${record.grams} g`],
    [common.notes, record.notes || '—'],
  ];

  return (
    <div className="flex flex-col gap-5 px-4 py-4">
      <h1 className="text-base font-semibold text-gray-900">{t.detailTitle}</h1>
      <dl className="flex flex-col divide-y divide-gray-100 rounded-xl border border-gray-100">
        {rows.map(([term, value]) => (
          <div key={term} className="flex justify-between gap-4 px-4 py-3">
            <dt className="text-sm text-gray-500">{term}</dt>
            <dd className="text-sm text-gray-900">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="flex gap-3">
        <button type="button" className="flex-1 rounded-full bg-gray-900 px-4 py-3 text-sm font-medium text-white">
          {common.edit}
        </button>
        <button type="button" className="flex-1 rounded-full border border-red-200 px-4 py-3 text-sm font-medium text-red-600">
          {common.delete}
        </button>
      </div>
    </div>
  );
}
