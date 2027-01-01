import { useMemo } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMessages } from '@/i18n/language';
import type { WeightError } from '@/i18n/messages/weight';
import { WEIGHT_METHOD_OPTIONS } from '@/lib/weightMethod';
import {
  getGetApiV1CatCareCatsCatIdWeightRecordsQueryKey,
  usePatchApiV1CatCareCatsCatIdWeightRecordsId,
  useGetApiV1CatCareCatsCatIdWeightRecords,
} from '@/api/generated/cat-care/cat-care';
import { patchApiV1CatCareCatsCatIdWeightRecordsIdBodyWeightGramsMin } from '@/api/generated-zod/cat-care/cat-care';
import {
  fromDatetimeLocalValue,
  gramsFromKgInput,
  toDatetimeLocalValue,
} from './weightShared';
import { useCurrentCat } from '@/hooks/useCurrentCat';
import { useCurrentUserId } from '@/lib/currentUser';
import { dateTimeLocalSchema } from '@/lib/date';
import { TextLimitMessage } from '@/components/TextLimitMessage';
import { isTextTooLong } from '../../../server/shared/text-limit';

/**
 * Form-level schema mirrors the generated PATCH body (src/api/generated-zod/cat-care/cat-care.ts
 * `patchApiV1CatCareCatsCatIdWeightRecordsIdBody`), but the weight field is expressed in kg —
 * the displayed unit (issue #8 decision) — instead of the raw `weightGrams` the API stores and
 * validates. The kg minimum reuses the generated grams-min constant so the two stay in sync;
 * the kg value is converted back to whole grams right before the PATCH call.
 */
const editSchema = z.object({
  measuredAt: dateTimeLocalSchema('measuredAtRequired'),
  weightKg: z.coerce
    .number()
    .gt(patchApiV1CatCareCatsCatIdWeightRecordsIdBodyWeightGramsMin / 1000, 'weightPositive' satisfies WeightError)
    .multipleOf(0.01, 'weightDecimals' satisfies WeightError),
  method: z.enum(['catScale', 'holdAndSubtract', 'other']),
  notes: z.string().optional(),
});

type EditFormValues = z.infer<typeof editSchema>;

export function WeightEditPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { common, weight } = useMessages();
  const queryClient = useQueryClient();
  const { catId, isLoading: isCatLoading } = useCurrentCat();
  const currentUserId = useCurrentUserId();

  const { data: records, isLoading } = useGetApiV1CatCareCatsCatIdWeightRecords(catId ?? '', undefined, {
    query: { enabled: !!catId },
  });

  const record = useMemo(() => records?.find((item) => item.id === id), [records, id]);
  const isOwner = !!currentUserId && !!record && record.measuredBy === currentUserId;

  const {
    control,
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<EditFormValues>({
    resolver: zodResolver(editSchema),
    values: record
      ? {
          measuredAt: toDatetimeLocalValue(record.measuredAt),
          weightKg: Number((record.weightGrams / 1000).toFixed(2)),
          method: record.method ?? 'other',
          notes: record.notes ?? '',
        }
      : undefined,
  });
  const notes = useWatch({ control, name: 'notes' }) ?? '';

  const patchMutation = usePatchApiV1CatCareCatsCatIdWeightRecordsId({
    mutation: {
      onSuccess: () => {
        if (catId) {
          queryClient.invalidateQueries({
            queryKey: getGetApiV1CatCareCatsCatIdWeightRecordsQueryKey(catId),
          });
        }
        navigate(`/weight/${id}`, { replace: true });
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

  // Backend 403s a non-owner PATCH anyway; this is a defensive UI redirect so a non-owner
  // never even sees the form (mirrors the hidden edit/delete entry points on the detail page).
  if (!isOwner) {
    navigate(`/weight/${record.id}`, { replace: true });
    return null;
  }

  const onSubmit = (values: EditFormValues) => {
    if (!catId || !id) return;
    patchMutation.mutate({
      catId,
      id,
      data: {
        measuredAt: fromDatetimeLocalValue(values.measuredAt),
        weightGrams: gramsFromKgInput(values.weightKg),
        method: values.method,
        notes: values.notes?.trim() || null,
      },
    });
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-5 px-4 py-6">
      <div className="flex flex-col gap-1">
        <label htmlFor="measuredAt" className="text-sm font-medium text-gray-700">
          {weight.measuredAt}
        </label>
        <input
          id="measuredAt"
          type="datetime-local"
          className="min-h-[44px] rounded-lg border border-gray-300 px-3 text-base"
          {...register('measuredAt')}
        />
        {errors.measuredAt && <p className="text-sm text-red-600">{weight.errors[errors.measuredAt.message as WeightError]}</p>}
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="weightKg" className="text-sm font-medium text-gray-700">
          {weight.weightKilograms}
        </label>
        <input
          id="weightKg"
          type="number"
          inputMode="decimal"
          step="0.01"
          className="min-h-[44px] rounded-lg border border-gray-300 px-3 text-base"
          {...register('weightKg')}
        />
        {errors.weightKg && <p className="text-sm text-red-600">{weight.errors[errors.weightKg.message as WeightError]}</p>}
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="method" className="text-sm font-medium text-gray-700">
          {weight.method}
        </label>
        <select
          id="method"
          className="min-h-[44px] rounded-lg border border-gray-300 px-3 text-base"
          {...register('method')}
        >
          {WEIGHT_METHOD_OPTIONS.map((option) => (
            <option key={option} value={option}>
              {weight.methodLong[option]}
            </option>
          ))}
        </select>
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="notes" className="text-sm font-medium text-gray-700">
          {common.notes}
        </label>
        <textarea
          id="notes"
          rows={3}
          className="rounded-lg border border-gray-300 px-3 py-2 text-base"
          {...register('notes')}
        />
        <TextLimitMessage text={notes} />
      </div>

      {patchMutation.isError && <p className="text-sm font-medium text-red-600">{common.saveFailed}</p>}

      <button
        type="submit"
        disabled={patchMutation.isPending || isTextTooLong(notes)}
        className="min-h-[44px] rounded-full bg-gray-900 px-4 text-sm font-medium text-white disabled:opacity-50"
      >
        {patchMutation.isPending ? common.saving : common.save}
      </button>
    </form>
  );
}
