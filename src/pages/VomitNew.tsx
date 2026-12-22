import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { PostApiV1CatCareCatsCatIdVomitRecordsBodyVomitType } from '@/api/generated/model';
import { useNavigate } from 'react-router-dom';
import { usePostApiV1CatCareCatsCatIdVomitRecords } from '@/api/generated/cat-care/cat-care';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { useConfirmBackNavigation } from '@/hooks/useConfirmBackNavigation';
import { useCurrentCat } from '@/hooks/useCurrentCat';
import { VOMIT_TYPE_LABELS, VOMIT_TYPE_OPTIONS } from '@/lib/vomit';
import { toDateTimeLocalValue, fromDateTimeLocalValue } from '@/lib/date';

const formSchema = z
  .object({
    recordedAt: z.string().min(1, '請選擇時間'),
    vomitType: z.nativeEnum(PostApiV1CatCareCatsCatIdVomitRecordsBodyVomitType, {
      errorMap: () => ({ message: '請選擇型態' }),
    }),
    vomitTypeOther: z.string().optional(),
    notes: z.string().optional(),
  })
  .refine((data) => data.vomitType !== 'other' || !!data.vomitTypeOther?.trim(), {
    message: '請填寫型態說明',
    path: ['vomitTypeOther'],
  });

type FormValues = z.infer<typeof formSchema>;

export function VomitNew() {
  const navigate = useNavigate();
  const { catId } = useCurrentCat();

  const {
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

  const vomitType = watch('vomitType');

  const { pendingLeave, confirmLeave, cancelLeave } = useConfirmBackNavigation();

  const mutation = usePostApiV1CatCareCatsCatIdVomitRecords({
    mutation: {
      onSuccess: () => navigate('/', { replace: true }),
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
      <h1 className="mb-5 text-lg font-semibold text-gray-900">記一筆嘔吐</h1>

      <form onSubmit={onSubmit} className="flex flex-col gap-6">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="vomitType" className="text-sm font-medium text-gray-700">
            型態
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
              請選擇
            </option>
            {VOMIT_TYPE_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {VOMIT_TYPE_LABELS[option]}
              </option>
            ))}
          </select>
          {errors.vomitType && <p className="text-sm text-red-600">{errors.vomitType.message}</p>}
          {vomitType === 'other' && (
            <input
              type="text"
              placeholder="請說明型態"
              {...register('vomitTypeOther')}
              className="mt-1 rounded-lg border border-gray-300 px-3 py-2.5 text-base"
            />
          )}
          {errors.vomitTypeOther && <p className="text-sm text-red-600">{errors.vomitTypeOther.message}</p>}
        </div>

        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-gray-700">時間</span>
          <input
            type="datetime-local"
            {...register('recordedAt')}
            className="rounded-lg border border-gray-300 px-3 py-2.5 text-base"
          />
          {errors.recordedAt && <p className="text-sm text-red-600">{errors.recordedAt.message}</p>}
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-gray-700">備註</span>
          <textarea
            {...register('notes')}
            rows={3}
            className="rounded-lg border border-gray-300 px-3 py-2.5 text-base"
          />
        </label>

        {mutation.isError && <p className="text-sm font-medium text-red-600">記錄失敗,請重試</p>}

        <button
          type="submit"
          disabled={!catId || mutation.isPending}
          className="min-h-[48px] rounded-full bg-gray-900 text-base font-semibold text-white disabled:opacity-50"
        >
          {mutation.isPending ? '送出中…' : '儲存'}
        </button>
      </form>

      <ConfirmDialog
        open={pendingLeave}
        title="放棄這筆紀錄?"
        description="返回將不會儲存目前輸入的內容。"
        confirmLabel="離開"
        cancelLabel="繼續填寫"
        danger
        onConfirm={confirmLeave}
        onCancel={cancelLeave}
      />
    </div>
  );
}
