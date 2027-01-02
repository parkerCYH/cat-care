import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import {
  getGetApiV1CatCareCatsCatIdFeedingRecordsQueryKey,
  useDeleteApiV1CatCareCatsCatIdFeedingRecordsId,
  useGetApiV1CatCareCatsCatIdFeedingRecords,
} from '@/api/generated/cat-care/cat-care';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { RetryButton } from '@/components/RetryState/RetryButton';
import { useMessages } from '@/i18n/language';
import { useCurrentCat } from '@/hooks/useCurrentCat';
import { useCurrentUserId } from '@/lib/currentUser';
import { formatFeedingAmount, formatFoodName } from '@/lib/feeding';
import { formatDateTime } from '@/lib/date';
import { TIMELINE_TYPES } from '@/lib/timeline';

export function FeedingDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const currentUserId = useCurrentUserId();
  const { common, feeding: t } = useMessages();
  const [confirmOpen, setConfirmOpen] = useState(false);

  const { catId, isLoading: isCatLoading } = useCurrentCat();
  const { data: records, isLoading } = useGetApiV1CatCareCatsCatIdFeedingRecords(catId ?? '', undefined, {
    query: { enabled: !!catId },
  });
  const record = records?.find((item) => item.id === id);

  const deleteMutation = useDeleteApiV1CatCareCatsCatIdFeedingRecordsId({
    mutation: {
      onSuccess: () => {
        if (catId) {
          queryClient.invalidateQueries({
            queryKey: getGetApiV1CatCareCatsCatIdFeedingRecordsQueryKey(catId),
          });
        }
        navigate(TIMELINE_TYPES.feeding.path, { replace: true });
      },
    },
  });

  if (isCatLoading || isLoading) {
    return <div className="px-4 py-6 text-sm text-gray-500">{common.loading}</div>;
  }

  if (!record) {
    return (
      <div className="flex flex-col items-center gap-3 px-6 py-16 text-center">
        <p className="text-sm text-gray-500">{t.notFound}</p>
        <Link to="/" className="text-sm font-medium text-gray-900 underline">
          {t.backHome}
        </Link>
      </div>
    );
  }

  const isOwner = !!currentUserId && record.recordedBy === currentUserId;

  return (
    <div className="flex flex-col gap-6 px-4 py-6">
      <dl className="flex flex-col gap-4">
        <div>
          <dt className="text-xs text-gray-500">{t.food}</dt>
          <dd className="break-words text-base text-gray-900">{formatFoodName(record.food, record.foodOther)}</dd>
        </div>
        <div>
          <dt className="text-xs text-gray-500">{t.amount}</dt>
          <dd className="text-base text-gray-900">{formatFeedingAmount(record)}</dd>
        </div>
        <div>
          <dt className="text-xs text-gray-500">{common.time}</dt>
          <dd className="text-base text-gray-900">
            {formatDateTime(record.recordedAt)}
          </dd>
        </div>
        {record.notes && (
          <div>
            <dt className="text-xs text-gray-500">{common.notes}</dt>
            <dd className="whitespace-pre-wrap break-words text-base text-gray-900">{record.notes}</dd>
          </div>
        )}
      </dl>

      {isOwner && (
        <div className="flex flex-col gap-3">
          <div className="flex gap-3">
            <Link
              to={`/feeding/${record.id}/edit`}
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
        title={t.deleteTitle}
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
