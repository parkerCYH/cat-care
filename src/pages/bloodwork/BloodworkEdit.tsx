import { useMemo } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  getGetApiV1CatCareCatsCatIdBloodworkRecordsQueryKey,
  useGetApiV1CatCareCatsCatIdBloodworkRecords,
  usePatchApiV1CatCareCatsCatIdBloodworkRecordsId,
} from '@/api/generated/cat-care/cat-care';
import { RetryButton } from '@/components/RetryState/RetryButton';
import { useCurrentCat } from '@/hooks/useCurrentCat';
import { useMessages } from '@/i18n/language';
import { BIOCHEM_FIELDS, BLOODWORK_FIELDS, CBC_FIELDS } from '@/lib/bloodwork';
import { useCurrentUserId } from '@/lib/currentUser';
import { fromDateTimeLocalValue, toDateTimeLocalValue, isFutureDateTimeLocal } from '@/lib/date';
import { FieldGroup } from '@/pages/bloodwork/BloodworkFieldGroup';
import { bloodworkValuesSchema, type BloodworkValues } from '@/pages/bloodwork/bloodworkForm';

const editFormSchema = bloodworkValuesSchema.extend({
  recordedAt: z.string().min(1, 'timeRequired').refine((value) => !isFutureDateTimeLocal(value), 'timeInFuture'),
});

type EditFormValues = z.infer<typeof editFormSchema>;

export function BloodworkEdit() {
  const m = useMessages();
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { catId, isLoading: isCatLoading } = useCurrentCat();
  const currentUserId = useCurrentUserId();

  const { data: records, isLoading } = useGetApiV1CatCareCatsCatIdBloodworkRecords(catId ?? '', undefined, {
    query: { enabled: !!catId },
  });

  const record = useMemo(() => records?.find((item) => item.id === id), [records, id]);
  const isOwner = !!currentUserId && !!record && record.recordedBy === currentUserId;

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<EditFormValues>({
    resolver: zodResolver(editFormSchema),
    values: record
      ? {
          ...(Object.fromEntries(
            BLOODWORK_FIELDS.map((field) => [
              field.key,
              (record as unknown as Record<string, number | null | undefined>)[field.key],
            ]),
          ) as BloodworkValues),
          recordedAt: toDateTimeLocalValue(record.recordedAt),
        }
      : undefined,
  });

  const patchMutation = usePatchApiV1CatCareCatsCatIdBloodworkRecordsId({
    mutation: {
      onSuccess: () => {
        if (catId) {
          queryClient.invalidateQueries({
            queryKey: getGetApiV1CatCareCatsCatIdBloodworkRecordsQueryKey(catId),
          });
        }
        navigate('/', { replace: true });
      },
    },
  });

  if (isCatLoading || isLoading) {
    return <div className="px-4 py-6 text-sm text-gray-500">{m.common.loading}</div>;
  }

  if (!record) {
    return (
      <div className="flex flex-col items-center gap-3 px-6 py-16 text-center">
        <p className="text-sm text-gray-500">{m.blood.notFound}</p>
        <Link to="/" className="text-sm font-medium text-gray-900 underline">
          {m.blood.backHome}
        </Link>
      </div>
    );
  }

  if (!isOwner || record.status !== 'confirmed') {
    return <Navigate to={`/bloodwork/${record.id}`} replace />;
  }

  const onSubmit = handleSubmit((values) => {
    if (!catId || !id) return;
    patchMutation.mutate({
      catId,
      id,
      data: {
        ...Object.fromEntries(
          BLOODWORK_FIELDS.map((field) => [field.key, values[field.key] ?? null]),
        ),
        recordedAt: fromDateTimeLocalValue(values.recordedAt),
      },
    });
  });

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-5 px-4 py-6">
      <h1 className="text-base font-semibold text-gray-900">{m.blood.editTitle}</h1>

      <div className="flex flex-col gap-1">
        <label htmlFor="recordedAt" className="text-sm font-medium text-gray-700">
          {m.blood.testDate}
        </label>
        <input
          id="recordedAt"
          type="datetime-local"
          {...register('recordedAt')}
          className="min-h-[44px] rounded-lg border border-gray-300 px-3 text-base"
        />
        {errors.recordedAt && <p className="text-sm text-red-600">{errors.recordedAt.message === 'timeInFuture' ? m.blood.timeInFuture : m.blood.timeRequired}</p>}
      </div>

      <FieldGroup
        title={m.blood.biochem}
        fields={BIOCHEM_FIELDS}
        record={record}
        mode="edit"
        register={register}
        errors={errors}
      />
      <FieldGroup
        title={m.blood.cbc}
        fields={CBC_FIELDS}
        record={record}
        mode="edit"
        register={register}
        errors={errors}
      />

      {patchMutation.isError && (
        <div className="flex items-center justify-between">
          <p className="text-sm font-medium text-red-600">{m.blood.saveFailed}</p>
          <RetryButton onRetry={() => onSubmit()} isPending={patchMutation.isPending} />
        </div>
      )}

      <div className="flex gap-3">
        <Link
          to={`/bloodwork/${record.id}`}
          className="flex-1 rounded-full border border-gray-200 px-4 py-3 text-center text-sm font-medium text-gray-700"
        >
          {m.blood.cancel}
        </Link>
        <button
          type="submit"
          disabled={patchMutation.isPending}
          className="flex-1 rounded-full bg-gray-900 px-4 py-3 text-sm font-medium text-white disabled:opacity-50"
        >
          {patchMutation.isPending ? m.common.saving : m.common.save}
        </button>
      </div>
    </form>
  );
}
