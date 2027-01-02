import { useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import {
  getGetApiV1CatCareCatsCatIdFeedingRecordsQueryKey,
  useGetApiV1CatCareCatsCatIdFeedingRecords,
  usePatchApiV1CatCareCatsCatIdFeedingRecordsId,
} from '@/api/generated/cat-care/cat-care';
import type { GetApiV1CatCareCatsCatIdFeedingRecords200Item } from '@/api/generated/model';
import { RetryButton } from '@/components/RetryState/RetryButton';
import { useCurrentCat } from '@/hooks/useCurrentCat';
import { useCurrentUserId } from '@/lib/currentUser';
import { FOODS, FOOD_ICONS, findFeedingIssue, hasPortionHint, type FeedingAmount } from '@/lib/feeding';
import { fromDateTimeLocalValue, toDateTimeLocalValue } from '@/lib/date';
import { TextLimitMessage } from '@/components/TextLimitMessage';
import { TIMELINE_TYPES } from '@/lib/timeline';
import { useMessages } from '@/i18n/language';
import { PORTION_STEP, PORTIONS_MAX } from '../../../server/shared/feeding-limit';
import { isTextTooLong, SHORT_TEXT_MAX_LENGTH } from '../../../server/shared/text-limit';

export function FeedingEdit() {
  const { id = '' } = useParams<{ id: string }>();
  const { common, feeding: t } = useMessages();
  const currentUserId = useCurrentUserId();
  const { catId, isLoading: isCatLoading } = useCurrentCat();
  const { data: records, isLoading } = useGetApiV1CatCareCatsCatIdFeedingRecords(catId ?? '', undefined, {
    query: { enabled: !!catId },
  });
  const record = records?.find((item) => item.id === id);

  if (isCatLoading || isLoading) {
    return <div className="px-4 py-6 text-sm text-gray-500">{common.loading}</div>;
  }

  if (!record) {
    return (
      <div className="flex flex-col items-center gap-3 px-6 py-16 text-center">
        <p className="text-sm text-gray-500">{t.notFound}</p>
        <Link to="/" className="text-sm font-medium text-gray-900 underline">
          {t.backHome}
        </Link>
      </div>
    );
  }

  if (record.recordedBy !== currentUserId) {
    return <Navigate to={`/feeding/${record.id}`} replace />;
  }

  return <FeedingEditForm key={record.id} record={record} />;
}

function FeedingEditForm({ record }: { record: GetApiV1CatCareCatsCatIdFeedingRecords200Item }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { common, feeding: t } = useMessages();
  const [food, setFood] = useState<FeedingAmount['food']>(record.food);
  const [foodOther, setFoodOther] = useState(record.foodOther ?? '');
  const [grams, setGrams] = useState(String(record.grams ?? ''));
  const [portions, setPortions] = useState(record.portions ?? 1);
  const [notes, setNotes] = useState(record.notes ?? '');
  const [recordedAt, setRecordedAt] = useState(() => toDateTimeLocalValue(record.recordedAt));
  const issue = findFeedingIssue({ food, foodOther, grams, recordedAt });
  const mutation = usePatchApiV1CatCareCatsCatIdFeedingRecordsId({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetApiV1CatCareCatsCatIdFeedingRecordsQueryKey(record.catId) });
        navigate(TIMELINE_TYPES.feeding.path, { replace: true });
      },
    },
  });
  const save = () =>
    mutation.mutate({
      catId: record.catId,
      id: record.id,
      data: {
        recordedAt: fromDateTimeLocalValue(recordedAt),
        food,
        foodOther: food === 'other' ? foodOther.trim() : undefined,
        grams: food === 'dry' ? Number(grams) : undefined,
        portions: food === 'dry' ? undefined : portions,
        notes: notes.trim(),
      },
    });

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
      className="flex flex-col gap-6 px-4 py-6"
    >
      <h1 className="text-base font-semibold text-gray-900">{t.editTitle}</h1>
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
          <input type="number" inputMode="decimal" step="any" value={grams} onChange={(e) => setGrams(e.target.value)} className="rounded-lg border border-gray-300 px-3 py-2.5 text-base" />
        </label>
      )}
      {food !== 'dry' && (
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
      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-medium text-gray-700">{common.notes}</span>
        <textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} className="rounded-lg border border-gray-300 px-3 py-2.5 text-base" />
        <TextLimitMessage text={notes} />
      </label>
      {issue && <p className="text-sm text-gray-500">{t[issue]}</p>}
      {mutation.isError && (
        <div className="flex items-center justify-between">
          <p className="text-sm font-medium text-red-600">{t.saveFailed}</p>
          <RetryButton onRetry={save} isPending={mutation.isPending} />
        </div>
      )}
      <div className="flex gap-3">
        <Link
          to={`/feeding/${record.id}`}
          className="flex-1 rounded-full border border-gray-200 px-4 py-3 text-center text-sm font-medium text-gray-700"
        >
          {t.cancel}
        </Link>
        <button
          type="submit"
          disabled={mutation.isPending || !!issue || isTextTooLong(notes) || isTextTooLong(foodOther.trim(), SHORT_TEXT_MAX_LENGTH)}
          className="flex-1 rounded-full bg-gray-900 px-4 py-3 text-sm font-medium text-white disabled:opacity-50"
        >
          {mutation.isPending ? common.saving : common.save}
        </button>
      </div>
    </form>
  );
}
