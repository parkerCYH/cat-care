import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import {
  getGetApiV1CatCareCatsCatIdVisitRecordsQueryKey,
  useDeleteApiV1CatCareCatsCatIdVisitRecordsId,
} from '@/api/generated/cat-care/cat-care';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { RetryButton } from '@/components/RetryState/RetryButton';
import { useMessages } from '@/i18n/language';
import { LinkedBloodwork } from './BloodworkLink';
import { VisitRecordGate } from './VisitRecordGate';
import type { VisitRecord } from '@/api/generated/model';

export function VisitDetail() {
  return <VisitRecordGate>{(record, catId) => <VisitSummary record={record} catId={catId} />}</VisitRecordGate>;
}

function VisitSummary({ record, catId }: { record: VisitRecord; catId: string }) {
  const navigate = useNavigate();
  const { common, visit } = useMessages();
  const queryClient = useQueryClient();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const deleteMutation = useDeleteApiV1CatCareCatsCatIdVisitRecordsId({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetApiV1CatCareCatsCatIdVisitRecordsQueryKey(catId) });
        navigate('/history?type=visit', { replace: true });
      },
    },
  });

  const rows = [
    { label: visit.hospital, value: record.hospital },
    { label: visit.reason, value: record.reason },
    { label: visit.advice, value: record.vetAdvice },
    { label: visit.medication, value: record.medication },
    { label: visit.nextVisit, value: record.nextVisitDate },
    { label: visit.recordedBy, value: record.recordedByName },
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
      <LinkedBloodwork bloodworkRecordId={record.bloodworkRecordId} />
      <div className="flex gap-3">
        <Link
          to={`/visit/${record.id}/edit`}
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
      {deleteMutation.isError && (
        <div className="flex items-center justify-between">
          <p className="text-sm font-medium text-red-600">{common.deleteFailed}</p>
          <RetryButton
            onRetry={() => deleteMutation.mutate({ catId, id: record.id })}
            isPending={deleteMutation.isPending}
          />
        </div>
      )}
      <ConfirmDialog
        open={confirmOpen}
        title={visit.deleteTitle}
        description={common.irreversible}
        confirmLabel={common.delete}
        danger
        onConfirm={() => {
          setConfirmOpen(false);
          deleteMutation.mutate({ catId, id: record.id });
        }}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
}
