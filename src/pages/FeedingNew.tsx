import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useGetApiV1CatCareCats } from '@/api/generated/cat-care/cat-care';
import { FOODS, feedingTexts, type FeedingRecord } from '@/lib/feeding';
import { useMessages } from '@/i18n/language';

const FOOD_ICONS = { dry: '🥣', can: '🥫', pouch: '🐟', treat: '🍪', other: '❓' };

export function FeedingNew() {
  const navigate = useNavigate();
  const { common } = useMessages();
  const t = feedingTexts();
  const catsQuery = useGetApiV1CatCareCats();
  const catId = catsQuery.data?.find((cat) => !cat.archivedAt)?.id;
  const { data: records } = useQuery({
    queryKey: ['feedings', catId],
    enabled: !!catId,
    queryFn: async () =>
      (await (await fetch(`/api/v1/cat-care/cats/${catId}/feeding-records`)).json()) as FeedingRecord[],
  });
  const lastDryGrams = records?.find((record) => record.food === 'dry')?.grams;
  const [food, setFood] = useState<(typeof FOODS)[number]>();
  const [foodOther, setFoodOther] = useState('');
  const [typedGrams, setTypedGrams] = useState<string>();
  const [portions, setPortions] = useState(1);
  const [recordedAt, setRecordedAt] = useState(() => {
    const now = new Date();
    return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  });
  const grams = typedGrams ?? String(lastDryGrams ?? '');
  const missing = !food
    ? t.requiredFood
    : food === 'dry' && !(Number(grams) > 0)
      ? t.requiredGrams
      : food === 'other' && !foodOther.trim()
        ? t.requiredOther
        : null;
  const input = 'rounded-lg border border-gray-300 px-3 py-2.5 text-base';
  const label = 'text-sm font-medium text-gray-700';
  const step = 'size-12 rounded-full border border-gray-300 text-xl text-gray-900 disabled:opacity-30';

  return (
    <div className="px-4 py-6">
      <h1 className="mb-5 text-lg font-semibold text-gray-900">{t.newTitle}</h1>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          navigate('/', { replace: true });
        }}
        className="flex flex-col gap-6"
      >
        <div className="flex flex-col gap-1.5">
          <span className={label}>{t.food}</span>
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
          <label className="flex flex-col gap-1.5">
            <span className={label}>{t.foodOther}</span>
            <input value={foodOther} onChange={(e) => setFoodOther(e.target.value)} maxLength={100} className={input} />
          </label>
        )}
        {food === 'dry' && (
          <label className="flex flex-col gap-1.5">
            <span className={label}>{t.grams}</span>
            <input type="number" inputMode="decimal" value={grams} onChange={(e) => setTypedGrams(e.target.value)} className={input} />
          </label>
        )}
        {food && food !== 'dry' && (
          <div className="flex flex-col gap-1.5">
            <span className={label}>{t.portions}</span>
            <div className="flex items-center justify-between rounded-xl bg-gray-100 p-2">
              <button type="button" aria-label={t.less} disabled={portions <= 0.5} onClick={() => setPortions(portions - 0.5)} className={`${step} bg-white`}>
                −
              </button>
              <output className="text-lg font-semibold text-gray-900">{t.portionCount(portions)}</output>
              <button type="button" aria-label={t.more} onClick={() => setPortions(portions + 0.5)} className={`${step} bg-white`}>
                +
              </button>
            </div>
            <span className="text-xs text-gray-500">{t.portionHint}</span>
          </div>
        )}
        <label className="flex flex-col gap-1.5">
          <span className={label}>{common.time}</span>
          <input type="datetime-local" value={recordedAt} onChange={(e) => setRecordedAt(e.target.value)} className={input} />
        </label>
        <details>
          <summary className="text-sm text-gray-600 underline">{common.notes}</summary>
          <textarea aria-label={common.notes} rows={3} className={`${input} mt-3 w-full`} />
        </details>
        {missing && <p className="text-sm text-gray-500">{missing}</p>}
        <button
          type="submit"
          disabled={!!missing}
          className="min-h-[48px] rounded-full bg-gray-900 text-base font-semibold text-white disabled:opacity-50"
        >
          {common.save}
        </button>
      </form>
    </div>
  );
}
