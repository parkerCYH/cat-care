import { useMessages } from "@/i18n/language";
import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import {
  getGetApiV1CatCareCatsCatIdFluidInjectionsQueryKey,
  useDeleteApiV1CatCareCatsCatIdFluidInjectionsId,
  useGetApiV1CatCareCatsCatIdFluidInjections,
} from "@/api/generated/cat-care/cat-care";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { RetryButton } from "@/components/RetryState/RetryButton";
import { useCurrentCat } from "@/hooks/useCurrentCat";
import { useCurrentUserId } from "@/lib/currentUser";
import {
  formatFluidType,
  formatSite,
  formatVolume,
} from "@/lib/fluidInjection";
import { formatDateTime } from "@/lib/date";

/**
 * `/fluid-injection/:id` — 沒有單筆 GET 端點(比照 weight/bowel),從列表查詢的快取結果中找出對應紀錄。
 * 編輯/刪除只在 `injectedBy` 是本人時顯示(比照票 01「僅本人」的權限規則)。
 */
export function FluidInjectionDetail() {
  const m = useMessages();
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { catId, isLoading: isCatLoading } = useCurrentCat();
  const currentUserId = useCurrentUserId();
  const [confirmOpen, setConfirmOpen] = useState(false);

  const { data: records, isLoading } =
    useGetApiV1CatCareCatsCatIdFluidInjections(catId ?? "", undefined, {
      query: { enabled: !!catId },
    });

  const record = useMemo(
    () => records?.find((item) => item.id === id),
    [records, id],
  );

  const deleteMutation = useDeleteApiV1CatCareCatsCatIdFluidInjectionsId({
    mutation: {
      onSuccess: () => {
        if (catId) {
          queryClient.invalidateQueries({
            queryKey: getGetApiV1CatCareCatsCatIdFluidInjectionsQueryKey(catId),
          });
        }
        navigate("/history?type=fluid", { replace: true });
      },
    },
  });

  if (isCatLoading || isLoading) {
    return (
      <div className="px-4 py-6 text-sm text-gray-500">{m.common.loading}</div>
    );
  }

  if (!record) {
    return (
      <div className="flex flex-col items-center gap-3 px-6 py-16 text-center">
        <p className="text-sm text-gray-500">{m.fluid.notFound}</p>
        <Link
          to="/history?type=fluid"
          className="text-sm font-medium text-gray-900 underline"
        >
          {m.fluid.backToHistory}
        </Link>
      </div>
    );
  }

  const isOwner = !!currentUserId && record.injectedBy === currentUserId;

  return (
    <div className="flex flex-col gap-6 px-4 py-6">
      <dl className="flex flex-col gap-4">
        <div>
          <dt className="text-xs text-gray-500">{m.common.time}</dt>
          <dd className="text-base text-gray-900">
            {formatDateTime(record.injectedAt)}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-gray-500">{m.fluid.site}</dt>
          <dd className="text-base text-gray-900">
            {formatSite(record.site, record.siteOther)}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-gray-500">{m.fluid.volume}</dt>
          <dd className="text-2xl font-semibold text-gray-900">
            {formatVolume(record.volumeMl)}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-gray-500">{m.fluid.fluidType}</dt>
          <dd className="text-base text-gray-900">
            {formatFluidType(record.fluidType, record.fluidTypeOther)}
          </dd>
        </div>
        {record.notes && (
          <div>
            <dt className="text-xs text-gray-500">{m.common.notes}</dt>
            <dd className="whitespace-pre-wrap text-base text-gray-900">
              {record.notes}
            </dd>
          </div>
        )}
      </dl>

      {isOwner && (
        <div className="flex flex-col gap-3">
          <div className="flex gap-3">
            <Link
              to={`/fluid-injection/${record.id}/edit`}
              className="flex min-h-[44px] flex-1 items-center justify-center rounded-full bg-gray-900 px-4 text-sm font-medium text-white"
            >
              {m.common.edit}
            </Link>
            <button
              type="button"
              onClick={() => setConfirmOpen(true)}
              className="flex min-h-[44px] flex-1 items-center justify-center rounded-full border border-red-300 px-4 text-sm font-medium text-red-600"
            >
              {m.common.delete}
            </button>
          </div>
          {deleteMutation.isError && (
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-red-600">
                {m.common.deleteFailed}
              </p>
              <RetryButton
                onRetry={() =>
                  catId && id && deleteMutation.mutate({ catId, id })
                }
                isPending={deleteMutation.isPending}
              />
            </div>
          )}
        </div>
      )}

      <ConfirmDialog
        open={confirmOpen}
        title={m.fluid.deleteTitle}
        description={m.common.irreversible}
        confirmLabel={m.common.delete}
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
