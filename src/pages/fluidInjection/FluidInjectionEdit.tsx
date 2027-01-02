import { useMessages } from '@/i18n/language';
import type { FluidError } from '@/i18n/messages/fluid';
import { useMemo } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  getGetApiV1CatCareCatsCatIdFluidInjectionsQueryKey,
  usePatchApiV1CatCareCatsCatIdFluidInjectionsId,
  useGetApiV1CatCareCatsCatIdFluidInjections,
} from '@/api/generated/cat-care/cat-care';
import { useCurrentCat } from '@/hooks/useCurrentCat';
import { useCurrentUserId } from '@/lib/currentUser';
import { RetryButton } from '@/components/RetryState/RetryButton';
import { FLUID_TYPE_OPTIONS, SITE_OPTIONS } from '@/lib/fluidInjection';
import { fromDateTimeLocalValue, toDateTimeLocalValue, dateTimeLocalSchema } from '@/lib/date';
import { TextLimitMessage } from '@/components/TextLimitMessage';
import { isTextTooLong, SHORT_TEXT_MAX_LENGTH } from '../../../server/shared/text-limit';
import { TIMELINE_TYPES } from '@/lib/timeline';

const formSchema = z
  .object({
    injectedAt: dateTimeLocalSchema('timeRequired'),
    site: z.enum(SITE_OPTIONS as [string, ...string[]], {
      errorMap: () => ({ message: 'siteRequired' satisfies FluidError }),
    }),
    siteOther: z.string().optional(),
    volumeMl: z.coerce
      .number({ invalid_type_error: 'volumeRequired' satisfies FluidError })
      .int('volumeInteger' satisfies FluidError)
      .positive('volumePositive' satisfies FluidError),
    fluidType: z.enum(FLUID_TYPE_OPTIONS as [string, ...string[]], {
      errorMap: () => ({ message: 'fluidRequired' satisfies FluidError }),
    }),
    fluidTypeOther: z.string().optional(),
    notes: z.string().optional(),
  })
  .refine((data) => data.site !== 'other' || !!data.siteOther?.trim(), {
    message: 'siteOtherRequired' satisfies FluidError,
    path: ['siteOther'],
  })
  .refine((data) => data.fluidType !== 'other' || !!data.fluidTypeOther?.trim(), {
    message: 'fluidOtherRequired' satisfies FluidError,
    path: ['fluidTypeOther'],
  });

type FormValues = z.infer<typeof formSchema>;

/**
 * `/fluid-injection/:id/edit` — 同 `WeightEditPage`/`BowelEdit` 的「無單筆 GET」限制，從列表快取找
 * 出紀錄回填；非本人直接導回 detail 頁(後端 PATCH 也會 403,這裡只是防禦性 UI 導向)。
 */
export function FluidInjectionEdit() {
  const m = useMessages();
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { catId, isLoading: isCatLoading } = useCurrentCat();
  const currentUserId = useCurrentUserId();

  const { data: records, isLoading } = useGetApiV1CatCareCatsCatIdFluidInjections(catId ?? '', undefined, {
    query: { enabled: !!catId },
  });

  const record = useMemo(() => records?.find((item) => item.id === id), [records, id]);
  const isOwner = !!currentUserId && !!record && record.injectedBy === currentUserId;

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
          injectedAt: toDateTimeLocalValue(record.injectedAt),
          site: record.site,
          siteOther: record.siteOther ?? '',
          volumeMl: record.volumeMl,
          fluidType: record.fluidType,
          fluidTypeOther: record.fluidTypeOther ?? '',
          notes: record.notes ?? '',
        }
      : undefined,
  });
  const notes = useWatch({ control, name: 'notes' }) ?? '';
  const otherFluid = (useWatch({ control, name: 'fluidTypeOther' }) ?? '').trim();
  const otherSite = (useWatch({ control, name: 'siteOther' }) ?? '').trim();

  const site = watch('site');
  const fluidType = watch('fluidType');


  const patchMutation = usePatchApiV1CatCareCatsCatIdFluidInjectionsId({
    mutation: {
      onSuccess: () => {
        if (catId) {
          queryClient.invalidateQueries({
            queryKey: getGetApiV1CatCareCatsCatIdFluidInjectionsQueryKey(catId),
          });
        }
        navigate(TIMELINE_TYPES.fluid.path, { replace: true });
      },
    },
  });

  if (isCatLoading || isLoading) {
    return <div className="px-4 py-6 text-sm text-gray-500">{m.common.loading}</div>;
  }

  if (!record) {
    return (
      <div className="flex flex-col items-center gap-3 px-6 py-16 text-center">
        <p className="text-sm text-gray-500">{m.fluid.notFound}</p>
        <Link to="/history?type=fluid" className="text-sm font-medium text-gray-900 underline">
          {m.fluid.backToHistory}
        </Link>
      </div>
    );
  }

  if (!isOwner) {
    navigate(`/fluid-injection/${record.id}`, { replace: true });
    return null;
  }

  const onSubmit = handleSubmit((values) => {
    if (!catId || !id) return;
    patchMutation.mutate({
      catId,
      id,
      data: {
        injectedAt: fromDateTimeLocalValue(values.injectedAt),
        site: values.site as (typeof SITE_OPTIONS)[number],
        siteOther: values.site === 'other' ? values.siteOther?.trim() : undefined,
        volumeMl: values.volumeMl,
        fluidType: values.fluidType as (typeof FLUID_TYPE_OPTIONS)[number],
        fluidTypeOther: values.fluidType === 'other' ? values.fluidTypeOther?.trim() : undefined,
        notes: values.notes?.trim() || null,
      },
    });
  });

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5 px-4 py-6">
      <h1 className="text-base font-semibold text-gray-900">{m.fluid.editTitle}</h1>

      <div className="flex flex-col gap-1">
        <label htmlFor="injectedAt" className="text-sm font-medium text-gray-700">
          {m.common.time}
        </label>
        <input
          id="injectedAt"
          type="datetime-local"
          {...register('injectedAt')}
          className="min-h-[44px] rounded-lg border border-gray-300 px-3 text-base"
        />
        {errors.injectedAt && (
          <p className="text-sm text-red-600">{m.fluid.errors[errors.injectedAt.message as FluidError]}</p>
        )}
      </div>

      <div className="flex flex-col gap-1.5">
        <span className="text-sm font-medium text-gray-700">{m.fluid.site}</span>
        <div className="flex flex-wrap gap-2">
          {SITE_OPTIONS.map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => {
                setValue('site', option, { shouldValidate: true });
                if (option !== 'other') setValue('siteOther', '');
              }}
              aria-pressed={site === option}
              className={`rounded-full border px-4 py-2 text-sm font-medium ${
                site === option ? 'border-gray-900 bg-gray-900 text-white' : 'border-gray-300 text-gray-700'
              }`}
            >
              {m.fluid.sites[option]}
            </button>
          ))}
        </div>
        {errors.site && <p className="text-sm text-red-600">{m.fluid.errors[errors.site.message as FluidError]}</p>}
        {site === 'other' && (
          <input
            type="text"
            placeholder={m.fluid.siteOtherPlaceholder}
            {...register('siteOther')}
            className="mt-1 rounded-lg border border-gray-300 px-3 py-2.5 text-base"
          />
        )}
        {errors.siteOther && (
          <p className="text-sm text-red-600">{m.fluid.errors[errors.siteOther.message as FluidError]}</p>
        )}
        <TextLimitMessage text={otherSite} short />
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="volumeMl" className="text-sm font-medium text-gray-700">
          {m.fluid.volume}
        </label>
        <div className="flex items-center gap-2">
          <input
            id="volumeMl"
            type="number"
            inputMode="numeric"
            step="1"
            {...register('volumeMl')}
            className="min-h-[44px] min-w-0 flex-1 rounded-lg border border-gray-300 px-3 text-base"
          />
          <span className="text-sm text-gray-500">ml</span>
        </div>
        {errors.volumeMl && (
          <p className="text-sm text-red-600">{m.fluid.errors[errors.volumeMl.message as FluidError]}</p>
        )}
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="fluidType" className="text-sm font-medium text-gray-700">
          {m.fluid.fluidType}
        </label>
        <select
          id="fluidType"
          {...register('fluidType', {
              onChange: (event) => {
                if (event.target.value !== 'other') setValue('fluidTypeOther', '');
              },
            })}
          className="min-h-[44px] rounded-lg border border-gray-300 px-3 text-base"
        >
          {FLUID_TYPE_OPTIONS.map((option) => (
            <option key={option} value={option}>
              {m.fluid.fluidTypes[option]}
            </option>
          ))}
        </select>
        {errors.fluidType && (
          <p className="text-sm text-red-600">{m.fluid.errors[errors.fluidType.message as FluidError]}</p>
        )}
        {fluidType === 'other' && (
          <input
            type="text"
            placeholder={m.fluid.fluidOtherPlaceholder}
            {...register('fluidTypeOther')}
            className="mt-1 rounded-lg border border-gray-300 px-3 py-2.5 text-base"
          />
        )}
        {errors.fluidTypeOther && (
          <p className="text-sm text-red-600">{m.fluid.errors[errors.fluidTypeOther.message as FluidError]}</p>
        )}
        <TextLimitMessage text={otherFluid} short />
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="notes" className="text-sm font-medium text-gray-700">
          {m.common.notes}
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
          <p className="text-sm font-medium text-red-600">{m.fluid.saveError}</p>
          <RetryButton onRetry={() => onSubmit()} isPending={patchMutation.isPending} />
        </div>
      )}

      <div className="flex gap-3">
        <Link
          to={`/fluid-injection/${record.id}`}
          className="flex-1 rounded-full border border-gray-200 px-4 py-3 text-center text-sm font-medium text-gray-700"
        >
          {m.fluid.cancel}
        </Link>
        <button
          type="submit"
          disabled={patchMutation.isPending || isTextTooLong(notes) || isTextTooLong(otherSite, SHORT_TEXT_MAX_LENGTH) || isTextTooLong(otherFluid, SHORT_TEXT_MAX_LENGTH)}
          className="flex-1 rounded-full bg-gray-900 px-4 py-3 text-sm font-medium text-white disabled:opacity-50"
        >
          {patchMutation.isPending ? m.common.saving : m.common.save}
        </button>
      </div>
    </form>
  );
}
