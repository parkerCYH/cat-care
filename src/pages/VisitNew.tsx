import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMessages } from '@/i18n/language';
import type { VisitError } from '@/i18n/messages/visit';
import { toTaipeiDateParam } from '@/lib/date';

const INPUT = 'rounded-lg border border-gray-300 px-3 py-2.5 text-base';

export function VisitNew() {
  const navigate = useNavigate();
  const { common, visit } = useMessages();
  const today = toTaipeiDateParam(new Date().toISOString());
  const [date, setDate] = useState(today);
  const [nextDate, setNextDate] = useState('');
  const [error, setError] = useState<VisitError | null>(null);

  function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    const found = !date ? 'dateRequired' : date > today ? 'dateInFuture' : nextDate && nextDate < date ? 'nextBeforeDate' : null;
    setError(found);
    if (!found) navigate('/', { replace: true });
  }

  return (
    <div className="px-4 py-6">
      <h1 className="mb-5 text-lg font-semibold text-gray-900">{visit.newTitle}</h1>
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-6">
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-gray-700">{visit.date}</span>
          <input type="date" max={today} value={date} onChange={(e) => setDate(e.target.value)} className={INPUT} />
        </label>
        <p className="-mb-3 text-xs text-gray-500">{visit.optional}</p>
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-gray-700">{visit.hospital}</span>
          <input type="text" className={INPUT} />
        </label>
        {(['reason', 'advice', 'medication'] as const).map((field) => (
          <label key={field} className="flex flex-col gap-1.5">
            <span className="text-sm font-medium text-gray-700">{visit[field]}</span>
            <textarea rows={field === 'advice' ? 4 : 2} className={INPUT} />
          </label>
        ))}
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-gray-700">{visit.nextVisit}</span>
          <input type="date" min={date} value={nextDate} onChange={(e) => setNextDate(e.target.value)} className={INPUT} />
        </label>
        <div className="rounded-xl border border-dashed border-gray-300 px-3 py-3 text-sm text-gray-400">
          🩸 {visit.bloodworkLink} ({visit.bloodworkLater})
        </div>
        {error && <p className="text-sm font-medium text-red-600">{visit.errors[error]}</p>}
        <button type="submit" className="min-h-[48px] rounded-full bg-gray-900 text-base font-semibold text-white">
          {common.save}
        </button>
      </form>
    </div>
  );
}
