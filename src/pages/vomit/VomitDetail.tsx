import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import {
  getGetApiV1CatCareCatsCatIdVomitRecordsQueryKey,
  useDeleteApiV1CatCareCatsCatIdVomitRecordsId,
  useGetApiV1CatCareCatsCatIdVomitRecords,
} from '@/api/generated/cat-care/cat-care';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { RetryButton } from '@/components/RetryState/RetryButton';
import { useCurrentCat } from '@/hooks/useCurrentCat';
import { useCurrentUserId } from '@/lib/currentUser';
import { formatVomitType } from '@/lib/vomit';

export function VomitDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { catId, isLoading: isCatLoading } = useCurrentCat();
  const currentUserId = useCurrentUserId();
  const [confirmOpen, setConfirmOpen] = useState(false);

  const { data: records, isLoading } = useGetApiV1CatCareCatsCatIdVomitRecords(catId ?? '', undefined, {
    query: { enabled: !!catId },
  });

  const record = useMemo(() => records?.find((item) => item.id === id), [records, id]);

  const deleteMutation = useDeleteApiV1CatCareCatsCatIdVomitRecordsId({
    mutation: {
      onSuccess: () => {
        if (catId) {
          queryClient.invalidateQueries({
            queryKey: getGetApiV1CatCareCatsCatIdVomitRecordsQueryKey(catId),
          });
        }
        navigate('/', { replace: true });
      },
    },
  });

  if (isCatLoading || isLoading) {
    return <div className="px-4 py-6 text-sm text-gray-500">載入中…</div>;
  }

  if (!record) {
    return (
      <div className="flex flex-col items-center gap-3 px-6 py-16 text-center">
        <p className="text-sm text-gray-500">找不到這筆嘔吐紀錄</p>
        <Link to="/" className="text-sm font-medium text-gray-900 underline">
          回首頁
        </Link>
      </div>
    );
  }

  const isOwner = !!currentUserId && record.recordedBy === currentUserId;
  const recordedAt = new Date(record.recordedAt);

  return (
    <div className="flex flex-col gap-6 px-4 py-6">
      <dl className="flex flex-col gap-4">
        <div>
          <dt className="text-xs text-gray-500">型態</dt>
          <dd className="break-words text-base text-gray-900">
            {formatVomitType(record.vomitType, record.vomitTypeOther)}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-gray-500">時間</dt>
          <dd className="text-base text-gray-900">
            {recordedAt.getFullYear()}/{String(recordedAt.getMonth() + 1).padStart(2, '0')}/
            {String(recordedAt.getDate()).padStart(2, '0')} {String(recordedAt.getHours()).padStart(2, '0')}:
            {String(recordedAt.getMinutes()).padStart(2, '0')}
          </dd>
        </div>
        {record.notes && (
          <div>
            <dt className="text-xs text-gray-500">備註</dt>
            <dd className="whitespace-pre-wrap break-words text-base text-gray-900">{record.notes}</dd>
          </div>
        )}
      </dl>

      {isOwner && (
        <div className="flex flex-col gap-3">
          <div className="flex gap-3">
            <Link
              to={`/vomit/${record.id}/edit`}
              className="flex min-h-[44px] flex-1 items-center justify-center rounded-full bg-gray-900 px-4 text-sm font-medium text-white"
            >
              編輯
            </Link>
            <button
              type="button"
              onClick={() => setConfirmOpen(true)}
              className="flex min-h-[44px] flex-1 items-center justify-center rounded-full border border-red-300 px-4 text-sm font-medium text-red-600"
            >
              刪除
            </button>
          </div>
          {deleteMutation.isError && (
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-red-600">刪除失敗</p>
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
        title="刪除這筆嘔吐紀錄?"
        description="刪除後無法復原。"
        confirmLabel="刪除"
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
