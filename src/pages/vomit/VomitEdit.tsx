import { useMemo } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { PostApiV1CatCareCatsCatIdVomitRecordsBodyVomitType } from '@/api/generated/model';
import {
  getGetApiV1CatCareCatsCatIdVomitRecordsQueryKey,
  usePatchApiV1CatCareCatsCatIdVomitRecordsId,
  useGetApiV1CatCareCatsCatIdVomitRecords,
} from '@/api/generated/cat-care/cat-care';
import { useMessages } from '@/i18n/language';
import type { VomitError } from '@/i18n/messages/vomit';
import { useCurrentCat } from '@/hooks/useCurrentCat';
import { useCurrentUserId } from '@/lib/currentUser';
import { RetryButton } from '@/components/RetryState/RetryButton';
import { VOMIT_TYPE_OPTIONS } from '@/lib/vomit';
import { fromDateTimeLocalValue, toDateTimeLocalValue, dateTimeLocalSchema } from '@/lib/date';
import { TextLimitMessage } from '@/components/TextLimitMessage';
import { isTextTooLong, SHORT_TEXT_MAX_LENGTH } from '../../../server/shared/text-limit';
import { TIMELINE_TYPES } from '@/lib/timeline';

const formSchema = z
  .object({
    recordedAt: dateTimeLocalSchema('timeRequired'),
    vomitType: z.nativeEnum(PostApiV1CatCareCatsCatIdVomitRecordsBodyVomitType, {
      errorMap: () => ({ message: 'typeRequired' satisfies VomitError }),
    }),
    vomitTypeOther: z.string().optional(),
    notes: z.string().optional(),
  })
  .refine((data) => data.vomitType !== 'other' || !!data.vomitTypeOther?.trim(), {
    message: 'typeOtherRequired' satisfies VomitError,
    path: ['vomitTypeOther'],
  });

type FormValues = z.infer<typeof formSchema>;

export function VomitEdit() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { common, vomit } = useMessages();
  const queryClient = useQueryClient();
  const { catId, isLoading: isCatLoading } = useCurrentCat();
  const currentUserId = useCurrentUserId();

  const { data: records, isLoading } = useGetApiV1CatCareCatsCatIdVomitRecords(catId ?? '', undefined, {
    query: { enabled: !!catId },
  });

  const record = useMemo(() => records?.find((item) => item.id === id), [records, id]);
  const isOwner = !!currentUserId && !!record && record.recordedBy === currentUserId;

  const {
    control,
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    values: record
      ? {
          recordedAt: toDateTimeLocalValue(record.recordedAt),
          vomitType: record.vomitType,
          vomitTypeOther: record.vomitTypeOther ?? '',
          notes: record.notes ?? '',
        }
      : undefined,
  });
  const notes = useWatch({ control, name: 'notes' }) ?? '';
  const typeOther = (useWatch({ control, name: 'vomitTypeOther' }) ?? '').trim();

  const vomitType = watch('vomitType');

  const patchMutation = usePatchApiV1CatCareCatsCatIdVomitRecordsId({
    mutation: {
      onSuccess: () => {
        if (catId) {
          queryClient.invalidateQueries({
            queryKey: getGetApiV1CatCareCatsCatIdVomitRecordsQueryKey(catId),
          });
        }
        navigate(TIMELINE_TYPES.vomit.path, { replace: true });
      },
    },
  });

  if (isCatLoading || isLoading) {
    return <div className="px-4 py-6 text-sm text-gray-500">{common.loading}</div>;
  }

  if (!record) {
    return (
      <div className="flex flex-col items-center gap-3 px-6 py-16 text-center">
        <p className="text-sm text-gray-500">{vomit.notFound}</p>
        <Link to="/" className="text-sm font-medium text-gray-900 underline">
          {vomit.backHome}
        </Link>
      </div>
    );
  }

  if (!isOwner) {
    return <Navigate to={`/vomit/${record.id}`} replace />;
  }

  const onSubmit = handleSubmit((values) => {
    if (!catId || !id) return;
    patchMutation.mutate({
      catId,
      id,
      data: {
        recordedAt: fromDateTimeLocalValue(values.recordedAt),
        vomitType: values.vomitType,
        vomitTypeOther: values.vomitType === 'other' ? values.vomitTypeOther?.trim() : undefined,
        notes: values.notes?.trim() ?? '',
      },
    });
  });

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-5 px-4 py-6">
      <h1 className="text-base font-semibold text-gray-900">{vomit.editTitle}</h1>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="vomitType" className="text-sm font-medium text-gray-700">
          {vomit.type}
        </label>
        <select
          id="vomitType"
          {...register('vomitType', {
            onChange: (event) => {
              if (event.target.value !== 'other') setValue('vomitTypeOther', '');
            },
          })}
          className="min-h-[44px] rounded-lg border border-gray-300 px-3 text-base"
        >
          <option value="" disabled>
            {vomit.choose}
          </option>
          {VOMIT_TYPE_OPTIONS.map((option) => (
            <option key={option} value={option}>
              {vomit.types[option]}
            </option>
          ))}
        </select>
        {errors.vomitType && <p className="text-sm text-red-600">{vomit.errors[errors.vomitType.message as VomitError]}</p>}
        {vomitType === 'other' && (
          <input
            type="text"
            placeholder={vomit.otherPlaceholder}
            {...register('vomitTypeOther')}
            className="mt-1 rounded-lg border border-gray-300 px-3 py-2.5 text-base"
          />
        )}
        {errors.vomitTypeOther && <p className="text-sm text-red-600">{vomit.errors[errors.vomitTypeOther.message as VomitError]}</p>}
        <TextLimitMessage text={typeOther} short />
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="recordedAt" className="text-sm font-medium text-gray-700">
          {common.time}
        </label>
        <input
          id="recordedAt"
          type="datetime-local"
          {...register('recordedAt')}
          className="min-h-[44px] rounded-lg border border-gray-300 px-3 text-base"
        />
        {errors.recordedAt && <p className="text-sm text-red-600">{vomit.errors[errors.recordedAt.message as VomitError]}</p>}
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="notes" className="text-sm font-medium text-gray-700">
          {common.notes}
        </label>
        <textarea
          id="notes"
          {...register('notes')}
          rows={3}
          className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
        />
        <TextLimitMessage text={notes} />
      </div>

      {patchMutation.isError && (
        <div className="flex items-center justify-between">
          <p className="text-sm font-medium text-red-600">{vomit.saveFailed}</p>
          <RetryButton onRetry={() => onSubmit()} isPending={patchMutation.isPending} />
        </div>
      )}

      <div className="flex gap-3">
        <Link
          to={`/vomit/${record.id}`}
          className="flex-1 rounded-full border border-gray-200 px-4 py-3 text-center text-sm font-medium text-gray-700"
        >
          {vomit.cancel}
        </Link>
        <button
          type="submit"
          disabled={patchMutation.isPending || isTextTooLong(notes) || isTextTooLong(typeOther, SHORT_TEXT_MAX_LENGTH)}
          className="flex-1 rounded-full bg-gray-900 px-4 py-3 text-sm font-medium text-white disabled:opacity-50"
        >
          {patchMutation.isPending ? common.saving : common.save}
        </button>
      </div>
    </form>
  );
}
