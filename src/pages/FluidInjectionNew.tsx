import { useMessages } from '@/i18n/language';
import type { FluidError } from '@/i18n/messages/fluid';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useNavigate } from 'react-router-dom';
import { useGetApiV1CatCareCats, usePostApiV1CatCareCatsCatIdFluidInjections } from '@/api/generated/cat-care/cat-care';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { useConfirmBackNavigation } from '@/hooks/useConfirmBackNavigation';
import { FLUID_TYPE_OPTIONS, SITE_OPTIONS } from '@/lib/fluidInjection';
import { dateTimeLocalSchema } from '@/lib/date';
import { TextLimitMessage } from '@/components/TextLimitMessage';
import { isTextTooLong, SHORT_TEXT_MAX_LENGTH } from '../../server/shared/text-limit';
import { TIMELINE_TYPES } from '@/lib/timeline';

// 票 01 的驗證規則（site/fluidType 選 other 時對應自由文字欄位必填）在前端先擋一次，避免使用者送出後
// 才從 400 得知漏填；後端仍是最終防線。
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
 * `/fluid-injection/new` — reached via Home's 記一筆點滴 button (票 04). 比照 `BowelNew` 的送出方式
 * (等待 mutation、顯示 pending/error 狀態) 而非 `WeightNew` 的樂觀導航——部位、cc 數量、輸液種類皆為
 * 必填,使用者需要看到驗證結果才知道有沒有漏填。
 */
export function FluidInjectionNew() {
  const m = useMessages();
  const navigate = useNavigate();
  const catsQuery = useGetApiV1CatCareCats();
  const catId = catsQuery.data?.find((cat) => !cat.archivedAt)?.id;

  const {
    control,
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      injectedAt: toLocalInputValue(new Date()),
      notes: '',
    },
  });
  const notes = useWatch({ control, name: 'notes' }) ?? '';
  const otherFluid = (useWatch({ control, name: 'fluidTypeOther' }) ?? '').trim();
  const otherSite = (useWatch({ control, name: 'siteOther' }) ?? '').trim();

  const site = watch('site');
  const fluidType = watch('fluidType');

  const { pendingLeave, confirmLeave, cancelLeave } = useConfirmBackNavigation();

  const mutation = usePostApiV1CatCareCatsCatIdFluidInjections({
    mutation: {
      onSuccess: () => navigate(TIMELINE_TYPES.fluid.path, { replace: true }),
    },
  });

  const onSubmit = handleSubmit((values) => {
    if (!catId) return;
    mutation.mutate({
      catId,
      data: {
        injectedAt: new Date(values.injectedAt).toISOString(),
        site: values.site as (typeof SITE_OPTIONS)[number],
        siteOther: values.site === 'other' ? values.siteOther?.trim() : undefined,
        volumeMl: values.volumeMl,
        fluidType: values.fluidType as (typeof FLUID_TYPE_OPTIONS)[number],
        fluidTypeOther: values.fluidType === 'other' ? values.fluidTypeOther?.trim() : undefined,
        notes: values.notes?.trim() || undefined,
      },
    });
  });

  return (
    <div className="px-4 py-6">
      <h1 className="mb-5 text-lg font-semibold text-gray-900">{m.fluid.newTitle}</h1>

      <div className="mb-5 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">{m.fluid.chipHint}</div>

      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-6">
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-gray-700">{m.common.time}</span>
          <input
            type="datetime-local"
            {...register('injectedAt')}
            className="rounded-lg border border-gray-300 px-3 py-2.5 text-base"
          />
          {errors.injectedAt && (
            <p className="text-sm text-red-600">{m.fluid.errors[errors.injectedAt.message as FluidError]}</p>
          )}
        </label>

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

        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-gray-700">{m.fluid.volume}</span>
          <div className="flex items-center gap-2">
            <input
              type="number"
              inputMode="numeric"
              step="1"
              {...register('volumeMl')}
              className="min-w-0 flex-1 rounded-lg border border-gray-300 px-3 py-2.5 text-base"
            />
            <span className="text-sm text-gray-500">ml</span>
          </div>
          {errors.volumeMl && (
            <p className="text-sm text-red-600">{m.fluid.errors[errors.volumeMl.message as FluidError]}</p>
          )}
        </label>

        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-gray-700">{m.fluid.fluidType}</span>
          <select
            {...register('fluidType', {
              onChange: (event) => {
                if (event.target.value !== 'other') setValue('fluidTypeOther', '');
              },
            })}
            defaultValue=""
            className="rounded-lg border border-gray-300 px-3 py-2.5 text-base"
          >
            <option value="" disabled>
              {m.fluid.choose}
            </option>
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

        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-gray-700">{m.common.notes}</span>
          <textarea
            {...register('notes')}
            rows={3}
            className="rounded-lg border border-gray-300 px-3 py-2.5 text-base"
          />
          <TextLimitMessage text={notes} />
        </label>

        {mutation.isError && <p className="text-sm font-medium text-red-600">{m.fluid.createFailed}</p>}

        <button
          type="submit"
          disabled={!catId || mutation.isPending || isTextTooLong(notes) || isTextTooLong(otherSite, SHORT_TEXT_MAX_LENGTH) || isTextTooLong(otherFluid, SHORT_TEXT_MAX_LENGTH)}
          className="min-h-[48px] rounded-full bg-gray-900 text-base font-semibold text-white disabled:opacity-50"
        >
          {mutation.isPending ? m.fluid.sending : m.common.save}
        </button>
      </form>

      <ConfirmDialog
        open={pendingLeave}
        title={m.common.discardTitle}
        description={m.common.discardDescription}
        confirmLabel={m.common.leave}
        cancelLabel={m.common.keepEditing}
        danger
        onConfirm={confirmLeave}
        onCancel={cancelLeave}
      />
    </div>
  );
}

function toLocalInputValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
