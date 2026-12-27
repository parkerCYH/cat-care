import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import {
  getGetApiV1CatCareCatsCatIdWeightRecordsQueryKey,
  useDeleteApiV1CatCareCatsCatIdWeightRecordsId,
  useGetApiV1CatCareCatsCatIdWeightRecords,
} from '@/api/generated/cat-care/cat-care';
import { useMessages } from '@/i18n/language';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { RetryButton } from '@/components/RetryState/RetryButton';
import { formatDateTime } from '@/lib/date';
import { formatKg, methodLabel } from './weightShared';
import { useCurrentCat } from '@/hooks/useCurrentCat';
import { useCurrentUserId } from '@/lib/currentUser';

/**
 * /weight/:id — there is no GET-by-id endpoint on the backend for weight records (only
 * list/POST/PATCH/DELETE), so the record is looked up from the same cached full-list query
 * the chart/table pages already populate. Edit/delete are fully hidden (not just disabled)
 * when `measuredBy` isn't the current player — same rule as issue #7's bowel history.
 */
export function WeightDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { common, weight } = useMessages();
  const queryClient = useQueryClient();
  const { catId, isLoading: isCatLoading } = useCurrentCat();
  const currentUserId = useCurrentUserId();
  const [confirmOpen, setConfirmOpen] = useState(false);

  const { data: records, isLoading } = useGetApiV1CatCareCatsCatIdWeightRecords(catId ?? '', undefined, {
    query: { enabled: !!catId },
  });

  const record = useMemo(() => records?.find((item) => item.id === id), [records, id]);

  const deleteMutation = useDeleteApiV1CatCareCatsCatIdWeightRecordsId({
    mutation: {
      onSuccess: () => {
        if (catId) {
          queryClient.invalidateQueries({
            queryKey: getGetApiV1CatCareCatsCatIdWeightRecordsQueryKey(catId),
          });
        }
        navigate('/history?type=weight', { replace: true });
      },
    },
  });

  if (isCatLoading || isLoading) {
    return <div className="px-4 py-6 text-sm text-gray-500">{common.loading}</div>;
  }

  if (!record) {
    return (
      <div className="flex flex-col items-center gap-3 px-6 py-16 text-center">
        <p className="text-sm text-gray-500">{weight.notFound}</p>
        <Link to="/history?type=weight" className="text-sm font-medium text-gray-900 underline">
          {weight.backToHistory}
        </Link>
      </div>
    );
  }

  const isOwner = !!currentUserId && record.measuredBy === currentUserId;

  return (
    <div className="flex flex-col gap-6 px-4 py-6">
      <dl className="flex flex-col gap-4">
        <div>
          <dt className="text-xs text-gray-500">{weight.measuredAt}</dt>
          <dd className="text-base text-gray-900">{formatDateTime(record.measuredAt)}</dd>
        </div>
        <div>
          <dt className="text-xs text-gray-500">{weight.weight}</dt>
          <dd className="text-2xl font-semibold text-gray-900">{formatKg(record.weightGrams)}</dd>
        </div>
        <div>
          <dt className="text-xs text-gray-500">{weight.method}</dt>
          <dd className="text-base text-gray-900">{methodLabel(record.method)}</dd>
        </div>
        {record.notes && (
          <div>
            <dt className="text-xs text-gray-500">{common.notes}</dt>
            <dd className="text-base text-gray-900 whitespace-pre-wrap">{record.notes}</dd>
          </div>
        )}
      </dl>

      {isOwner && (
        <div className="flex flex-col gap-3">
          <div className="flex gap-3">
            <Link
              to={`/weight/${record.id}/edit`}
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
                onRetry={() => catId && id && deleteMutation.mutate({ catId, id })}
                isPending={deleteMutation.isPending}
              />
            </div>
          )}
        </div>
      )}

      <ConfirmDialog
        open={confirmOpen}
        title={weight.deleteTitle}
        description={common.irreversible}
        confirmLabel={common.delete}
        danger
        onConfirm={() => {
          setConfirmOpen(false);
          if (catId && id) deleteMutation.mutate({ catId, id });
        }}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
}
