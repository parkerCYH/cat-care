import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import {
  getGetApiV1CatCareCatsCatIdTimelineQueryKey,
  useGetApiV1CatCareCats,
  usePostApiV1CatCareCatsCatIdWeightRecords,
} from '@/api/generated/cat-care/cat-care';
import { useMessages } from '@/i18n/language';
import type { WeightError } from '@/i18n/messages/weight';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { useConfirmBackNavigation } from '@/hooks/useConfirmBackNavigation';
import { WEIGHT_METHOD_OPTIONS, WEIGHT_METHOD_STORAGE_KEY } from '@/lib/weightMethod';

// A locally-scoped schema rather than the orval-generated one directly: the generated body
// schema validates `weightGrams` (integer grams, matching the API), but the UI collects kg
// with a decimal keypad (issue #6: "體重必須輸入數字"), so the unit conversion has to happen
// between form values and the API payload — kept here instead of trying to bend the
// generated schema to a different unit.
const weightFormSchema = z.object({
  measuredAt: z.string().min(1, 'timeRequired' satisfies WeightError),
  weightKg: z.coerce.number({ invalid_type_error: 'weightRequired' satisfies WeightError }).positive('weightPositive' satisfies WeightError)
    .multipleOf(0.01, 'weightDecimals' satisfies WeightError),
  // The <select> can only ever submit a string — '' is the "未指定" option — so this stays
  // untransformed here and gets mapped to the API's optional method field in onSubmit.
  method: z.enum(['catScale', 'holdAndSubtract', 'other', '']).optional(),
  notes: z.string().optional(),
});

type WeightFormValues = z.infer<typeof weightFormSchema>;

/**
 * `/weight/new` — weight must always be a standalone route (no 2-tap default like bowel,
 * since a number always has to be typed in). Numeric keypad auto-focuses; the measuring
 * method select defaults to whatever the user picked last time (remembered in
 * localStorage). Submitting is optimistic — fires the mutation and returns to Home right
 * away rather than waiting for the response (issue #6 resolution).
 */
export function WeightNew() {
  const navigate = useNavigate();
  const { common, weight } = useMessages();
  const catsQuery = useGetApiV1CatCareCats();
  const catId = catsQuery.data?.find((cat) => !cat.archivedAt)?.id;

  const lastMethod = readLastMethod();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<WeightFormValues>({
    resolver: zodResolver(weightFormSchema),
    defaultValues: {
      measuredAt: toLocalInputValue(new Date()),
      method: lastMethod,
      notes: '',
    },
  });

  const { pendingLeave, confirmLeave, cancelLeave } = useConfirmBackNavigation();

  const queryClient = useQueryClient();
  const mutation = usePostApiV1CatCareCatsCatIdWeightRecords({
    mutation: {
      onSuccess: async (_data, variables) => {
        const queryKey = getGetApiV1CatCareCatsCatIdTimelineQueryKey(variables.catId);
        await queryClient.cancelQueries({ queryKey });
        await queryClient.invalidateQueries({ queryKey });
      },
    },
  });

  function onSubmit(values: WeightFormValues) {
    if (!catId) return;

    const method = values.method || undefined;
    if (method) {
      window.localStorage.setItem(WEIGHT_METHOD_STORAGE_KEY, method);
    }

    // Optimistic UI (issue #6): fire the mutation and leave immediately rather than
    // waiting for the response — a failure is not re-surfaced on this page since the user
    // has already navigated away.
    mutation.mutate({
      catId,
      data: {
        measuredAt: new Date(values.measuredAt).toISOString(),
        weightGrams: Math.round(values.weightKg * 1000),
        method,
        notes: values.notes?.trim() || undefined,
      },
    });
    navigate('/', { replace: true });
  }

  return (
    <div className="px-4 py-6">
      <h1 className="mb-5 text-lg font-semibold text-gray-900">{weight.newTitle}</h1>

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-6">
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-gray-700">{common.time}</span>
          <input
            type="datetime-local"
            {...register('measuredAt')}
            className="rounded-lg border border-gray-300 px-3 py-2.5 text-base"
          />
          {errors.measuredAt && <p className="text-sm text-red-600">{weight.errors[errors.measuredAt.message as WeightError]}</p>}
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-gray-700">{weight.weightKg}</span>
          <input
            type="number"
            inputMode="decimal"
            step="0.01"
            autoFocus
            {...register('weightKg')}
            className="rounded-lg border border-gray-300 px-3 py-2.5 text-base"
          />
          {errors.weightKg && <p className="text-sm text-red-600">{weight.errors[errors.weightKg.message as WeightError]}</p>}
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-gray-700">{weight.method}</span>
          <select
            {...register('method')}
            className="rounded-lg border border-gray-300 px-3 py-2.5 text-base"
          >
            <option value="">{common.unspecified}</option>
            {WEIGHT_METHOD_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {weight.methodShort[option]}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-gray-700">{common.notes}</span>
          <textarea
            {...register('notes')}
            rows={3}
            className="rounded-lg border border-gray-300 px-3 py-2.5 text-base"
          />
        </label>

        <button
          type="submit"
          disabled={!catId}
          className="min-h-[48px] rounded-full bg-gray-900 text-base font-semibold text-white disabled:opacity-50"
        >
          {common.save}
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

function readLastMethod(): WeightFormValues['method'] {
  const stored = window.localStorage.getItem(WEIGHT_METHOD_STORAGE_KEY);
  if (stored && (WEIGHT_METHOD_OPTIONS as string[]).includes(stored)) {
    return stored as WeightFormValues['method'];
  }
  return undefined;
}

function toLocalInputValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
