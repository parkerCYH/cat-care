import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AMOUNTS, FOODS, feedingTexts } from '@/lib/feeding';
import { useMessages } from '@/i18n/language';
import { variant } from '../../mockup/settings';

const FOOD_ICONS = { dry: '🥣', wet: '🥫', treat: '🍪', other: '❓' };

export function FeedingNew() {
  const navigate = useNavigate();
  const { common } = useMessages();
  const t = feedingTexts();
  const [food, setFood] = useState<(typeof FOODS)[number]>();
  const [amount, setAmount] = useState<(typeof AMOUNTS)[number]>();
  const [recordedAt, setRecordedAt] = useState(() => {
    const now = new Date();
    return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  });
  const isB = variant === 'b';
  const chip = (selected: boolean) =>
    `rounded-full border px-4 py-2 text-sm font-medium ${selected ? 'border-gray-900 bg-gray-900 text-white' : 'border-gray-300 text-gray-700'}`;
  const input = 'rounded-lg border border-gray-300 px-3 py-2.5 text-base';
  const label = 'text-sm font-medium text-gray-700';

  const time = (
    <label className="flex flex-col gap-1.5">
      <span className={label}>{common.time}</span>
      <input type="datetime-local" value={recordedAt} onChange={(e) => setRecordedAt(e.target.value)} className={input} />
    </label>
  );
  const extra = (
    <>
      <label className="flex flex-col gap-1.5">
        <span className={label}>{t.grams}</span>
        <input type="number" inputMode="decimal" className={input} />
      </label>
      <label className="flex flex-col gap-1.5">
        <span className={label}>{common.notes}</span>
        <textarea rows={3} className={input} />
      </label>
    </>
  );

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
        {!isB && time}
        <div className="flex flex-col gap-1.5">
          <span className={label}>{t.food}</span>
          <div className={isB ? 'grid grid-cols-2 gap-2' : 'flex flex-wrap gap-2'}>
            {FOODS.map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={food === option}
                onClick={() => setFood(option)}
                className={
                  isB
                    ? `flex min-h-20 flex-col items-center justify-center rounded-xl border text-sm font-semibold ${food === option ? 'border-gray-900 bg-gray-900 text-white' : 'border-gray-300 text-gray-700'}`
                    : chip(food === option)
                }
              >
                {isB && <span aria-hidden="true" className="text-2xl">{FOOD_ICONS[option]}</span>}
                {t.foods[option]}
              </button>
            ))}
          </div>
        </div>
        {food === 'other' && (
          <label className="flex flex-col gap-1.5">
            <span className={label}>{t.foodOther}</span>
            <input maxLength={100} className={input} />
          </label>
        )}
        <div className="flex flex-col gap-1.5">
          <span className={label}>{t.amount}</span>
          <div className={isB ? 'flex gap-1 rounded-xl bg-gray-100 p-1' : 'flex flex-wrap gap-2'}>
            {AMOUNTS.map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={amount === option}
                onClick={() => setAmount(option)}
                className={
                  isB
                    ? `min-h-11 flex-1 rounded-lg text-sm ${amount === option ? 'bg-white font-semibold text-gray-900 shadow' : 'text-gray-500'}`
                    : chip(amount === option)
                }
              >
                {t.amounts[option]}
              </button>
            ))}
          </div>
        </div>
        {isB ? (
          <>
            {time}
            <details>
              <summary className="text-sm text-gray-600 underline">{t.more}</summary>
              <div className="mt-3 flex flex-col gap-6">{extra}</div>
            </details>
          </>
        ) : (
          extra
        )}
        {(!food || !amount) && <p className="text-sm text-gray-500">{t.required}</p>}
        <button
          type="submit"
          disabled={!food || !amount}
          className="min-h-[48px] rounded-full bg-gray-900 text-base font-semibold text-white disabled:opacity-50"
        >
          {common.save}
        </button>
      </form>
    </div>
  );
}
