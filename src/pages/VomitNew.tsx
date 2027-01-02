import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { PostApiV1CatCareCatsCatIdVomitRecordsBodyVomitType } from '@/api/generated/model';
import { useNavigate } from 'react-router-dom';
import { usePostApiV1CatCareCatsCatIdVomitRecords } from '@/api/generated/cat-care/cat-care';
import { useMessages } from '@/i18n/language';
import type { VomitError } from '@/i18n/messages/vomit';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { useConfirmBackNavigation } from '@/hooks/useConfirmBackNavigation';
import { useCurrentCat } from '@/hooks/useCurrentCat';
import { VOMIT_TYPE_OPTIONS } from '@/lib/vomit';
import { toDateTimeLocalValue, fromDateTimeLocalValue, dateTimeLocalSchema } from '@/lib/date';
import { TextLimitMessage } from '@/components/TextLimitMessage';
import { isTextTooLong, SHORT_TEXT_MAX_LENGTH } from '../../server/shared/text-limit';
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

export function VomitNew() {
  const navigate = useNavigate();
  const { common, vomit } = useMessages();
  const { catId } = useCurrentCat();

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
      recordedAt: toDateTimeLocalValue(new Date().toISOString()),
      notes: '',
    },
  });
  const notes = useWatch({ control, name: 'notes' }) ?? '';
  const typeOther = (useWatch({ control, name: 'vomitTypeOther' }) ?? '').trim();

  const vomitType = watch('vomitType');

  const { pendingLeave, confirmLeave, cancelLeave } = useConfirmBackNavigation();

  const mutation = usePostApiV1CatCareCatsCatIdVomitRecords({
    mutation: {
      onSuccess: () => navigate(TIMELINE_TYPES.vomit.path, { replace: true }),
    },
  });

  const onSubmit = handleSubmit((values) => {
    if (!catId) return;
    mutation.mutate({
      catId,
      data: {
        recordedAt: fromDateTimeLocalValue(values.recordedAt),
        vomitType: values.vomitType,
        vomitTypeOther: values.vomitType === 'other' ? values.vomitTypeOther?.trim() : undefined,
        notes: values.notes?.trim() || undefined,
      },
    });
  });

  return (
    <div className="px-4 py-6">
      <h1 className="mb-5 text-lg font-semibold text-gray-900">{vomit.newTitle}</h1>

      <form onSubmit={onSubmit} className="flex flex-col gap-6">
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
            defaultValue=""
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

        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-gray-700">{common.time}</span>
          <input
            type="datetime-local"
            {...register('recordedAt')}
            className="rounded-lg border border-gray-300 px-3 py-2.5 text-base"
          />
          {errors.recordedAt && <p className="text-sm text-red-600">{vomit.errors[errors.recordedAt.message as VomitError]}</p>}
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-gray-700">{common.notes}</span>
          <textarea
            {...register('notes')}
            rows={3}
            className="rounded-lg border border-gray-300 px-3 py-2.5 text-base"
          />
          <TextLimitMessage text={notes} />
        </label>

        {mutation.isError && <p className="text-sm font-medium text-red-600">{vomit.createFailed}</p>}

        <button
          type="submit"
          disabled={!catId || mutation.isPending || isTextTooLong(notes) || isTextTooLong(typeOther, SHORT_TEXT_MAX_LENGTH)}
          className="min-h-[48px] rounded-full bg-gray-900 text-base font-semibold text-white disabled:opacity-50"
        >
          {mutation.isPending ? vomit.sending : common.save}
        </button>
      </form>

      <ConfirmDialog
        open={pendingLeave}
        title={common.discardTitle}
        description={common.discardDescription}
        confirmLabel={common.leave}
        cancelLabel={common.keepEditing}
        danger
        onConfirm={confirmLeave}
        onCancel={cancelLeave}
      />
    </div>
  );
}
