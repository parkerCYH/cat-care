import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useGetApiV1CatCareCatsCatIdPlayers } from '@/api/generated/cat-care/cat-care';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { useCurrentCat } from '@/hooks/useCurrentCat';
import { useMessages } from '@/i18n/language';
import { useVisitRecords } from '@/lib/visit';

export function VisitDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { common, visit } = useMessages();
  const { catId } = useCurrentCat();
  const { data: records, isLoading } = useVisitRecords(catId);
  const { data: players } = useGetApiV1CatCareCatsCatIdPlayers(catId ?? '', { query: { enabled: !!catId } });
  const [confirmOpen, setConfirmOpen] = useState(false);
  const record = records?.find((item) => item.id === id);

  if (isLoading || !catId) return <div className="px-4 py-6 text-sm text-gray-500">{common.loading}</div>;
  if (!record) return <div className="px-4 py-6 text-sm text-gray-500">{visit.notFound}</div>;

  const rows = [
    { label: visit.hospital, value: record.hospital },
    { label: visit.reason, value: record.reason },
    { label: visit.advice, value: record.vetAdvice },
    { label: visit.medication, value: record.medication },
    { label: visit.nextVisit, value: record.nextVisitDate },
    { label: visit.recordedBy, value: players?.find((player) => player.id === record.recordedBy)?.name },
  ];

  return (
    <div className="flex flex-col gap-6 px-4 py-6">
      <dl className="flex flex-col gap-4">
        <div>
          <dt className="text-xs text-gray-500">{visit.date}</dt>
          <dd className="text-2xl font-semibold text-gray-900">{record.visitDate}</dd>
        </div>
        {rows.map((row) => (
          <div key={row.label}>
            <dt className="text-xs text-gray-500">{row.label}</dt>
            <dd className={`whitespace-pre-wrap text-base ${row.value ? 'text-gray-900' : 'text-gray-400'}`}>
              {row.value || visit.empty}
            </dd>
          </div>
        ))}
      </dl>
      <div className="rounded-xl border border-dashed border-gray-300 px-3 py-3 text-sm text-gray-400">
        🩸 {visit.bloodworkLink} ({visit.bloodworkLater})
      </div>
      <div className="flex gap-3">
        <Link
          to="/visit/new"
          className="flex min-h-[44px] flex-1 items-center justify-center rounded-full bg-gray-900 px-4 text-sm font-medium text-white"
        >
          {common.edit}
        </Link>
        <button
          type="button"
          onClick={() => setConfirmOpen(true)}
          className="flex min-h-[44px] flex-1 items-center justify-center rounded-full border border-red-300 px-4 text-sm font-medium text-red-600"
        >
          {common.delete}
        </button>
      </div>
      <ConfirmDialog
        open={confirmOpen}
        title={visit.deleteTitle}
        description={common.irreversible}
        confirmLabel={common.delete}
        danger
        onConfirm={() => navigate('/history?type=visit', { replace: true })}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
}
