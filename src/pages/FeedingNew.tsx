import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import {
  getGetApiV1CatCareCatsCatIdFeedingRecordsQueryKey,
  useGetApiV1CatCareCatsCatIdFeedingRecords,
  usePostApiV1CatCareCatsCatIdFeedingRecords,
} from '@/api/generated/cat-care/cat-care';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { useConfirmBackNavigation } from '@/hooks/useConfirmBackNavigation';
import { FOODS, FOOD_ICONS, findFeedingIssue, hasPortionHint, type FeedingAmount } from '@/lib/feeding';
import { fromDateTimeLocalValue, toDateTimeLocalValue } from '@/lib/date';
import { TextLimitMessage } from '@/components/TextLimitMessage';
import { useMessages } from '@/i18n/language';
import { useCurrentCat } from '@/hooks/useCurrentCat';
import { PORTION_STEP, PORTIONS_MAX } from '../../server/shared/feeding-limit';
import { isTextTooLong, SHORT_TEXT_MAX_LENGTH } from '../../server/shared/text-limit';

export function FeedingNew() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { common, feeding: t } = useMessages();
  const { catId } = useCurrentCat();
  const { data: records } = useGetApiV1CatCareCatsCatIdFeedingRecords(catId ?? '', undefined, {
    query: { enabled: !!catId },
  });
  const lastDryGrams = records?.find((record) => record.food === 'dry')?.grams;
  const [food, setFood] = useState<FeedingAmount['food']>();
  const [foodOther, setFoodOther] = useState('');
  const [typedGrams, setTypedGrams] = useState<string>();
  const [portions, setPortions] = useState(1);
  const [notes, setNotes] = useState('');
  const [recordedAt, setRecordedAt] = useState(() => toDateTimeLocalValue(new Date().toISOString()));
  const grams = typedGrams ?? String(lastDryGrams ?? '');
  const issue = findFeedingIssue({ food, foodOther, grams, recordedAt });
  const { pendingLeave, confirmLeave, cancelLeave } = useConfirmBackNavigation();
  const mutation = usePostApiV1CatCareCatsCatIdFeedingRecords({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetApiV1CatCareCatsCatIdFeedingRecordsQueryKey(catId) });
        navigate('/', { replace: true });
      },
    },
  });

  return (
    <div className="px-4 py-6">
      <h1 className="mb-5 text-lg font-semibold text-gray-900">{t.newTitle}</h1>
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          if (!catId || !food) return;
          mutation.mutate({
            catId,
            data: {
              recordedAt: fromDateTimeLocalValue(recordedAt),
              food,
              foodOther: food === 'other' ? foodOther.trim() : undefined,
              grams: food === 'dry' ? Number(grams) : undefined,
              portions: food === 'dry' ? undefined : portions,
              notes: notes.trim() || undefined,
            },
          });
        }}
        className="flex flex-col gap-6"
      >
        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-gray-700">{t.food}</span>
          <div className="grid grid-cols-2 gap-2">
            {FOODS.map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={food === option}
                onClick={() => setFood(option)}
                className={`flex min-h-20 flex-col items-center justify-center rounded-xl border text-sm font-semibold ${food === option ? 'border-gray-900 bg-gray-900 text-white' : 'border-gray-300 text-gray-700'}`}
              >
                <span aria-hidden="true" className="text-2xl">{FOOD_ICONS[option]}</span>
                {t.foods[option]}
              </button>
            ))}
          </div>
        </div>
        {food === 'other' && (
          <div className="flex flex-col gap-1.5">
            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-medium text-gray-700">{t.foodOther}</span>
              <input value={foodOther} onChange={(e) => setFoodOther(e.target.value)} className="rounded-lg border border-gray-300 px-3 py-2.5 text-base" />
            </label>
            <TextLimitMessage text={foodOther.trim()} short />
          </div>
        )}
        {food === 'dry' && (
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-medium text-gray-700">{t.grams}</span>
            <input type="number" inputMode="decimal" step="any" value={grams} onChange={(e) => setTypedGrams(e.target.value)} className="rounded-lg border border-gray-300 px-3 py-2.5 text-base" />
          </label>
        )}
        {food && food !== 'dry' && (
          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-medium text-gray-700">{t.portions}</span>
            <div className="flex items-center justify-between rounded-xl bg-gray-100 p-2">
              <button type="button" aria-label={t.less} disabled={portions <= PORTION_STEP} onClick={() => setPortions(portions - PORTION_STEP)} className="size-12 rounded-full border border-gray-300 bg-white text-xl text-gray-900 disabled:opacity-30">
                −
              </button>
              <output className="text-lg font-semibold text-gray-900">{t.portionCount(portions)}</output>
              <button type="button" aria-label={t.more} disabled={portions >= PORTIONS_MAX} onClick={() => setPortions(portions + PORTION_STEP)} className="size-12 rounded-full border border-gray-300 bg-white text-xl text-gray-900 disabled:opacity-30">
                +
              </button>
            </div>
            {hasPortionHint(food) && <span className="text-xs text-gray-500">{t.portionHint}</span>}
          </div>
        )}
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-gray-700">{common.time}</span>
          <input type="datetime-local" value={recordedAt} onChange={(e) => setRecordedAt(e.target.value)} className="rounded-lg border border-gray-300 px-3 py-2.5 text-base" />
        </label>
        <details>
          <summary className="text-sm text-gray-600 underline">{common.notes}</summary>
          <textarea aria-label={common.notes} rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} className="rounded-lg border border-gray-300 px-3 py-2.5 text-base mt-3 w-full" />
          <TextLimitMessage text={notes} />
        </details>
        {issue && <p className="text-sm text-gray-500">{t[issue]}</p>}
        {mutation.isError && <p className="text-sm font-medium text-red-600">{t.createFailed}</p>}
        <button
          type="submit"
          disabled={!catId || mutation.isPending || !!issue || isTextTooLong(notes) || isTextTooLong(foodOther.trim(), SHORT_TEXT_MAX_LENGTH)}
          className="min-h-[48px] rounded-full bg-gray-900 text-base font-semibold text-white disabled:opacity-50"
        >
          {mutation.isPending ? t.sending : common.save}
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
