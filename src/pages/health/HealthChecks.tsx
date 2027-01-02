import { useMessages } from '@/i18n/language';
import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useGetApiV1CatCareCatsCatIdBloodworkRecords } from '@/api/generated/cat-care/cat-care';
import { RetryButton } from '@/components/RetryState/RetryButton';
import { useCurrentCat } from '@/hooks/useCurrentCat';
import { formatGroupLabel, formatTime } from '@/lib/date';
import { ADVICE_RECORD_MAX } from '../../../server/shared/advice-limit';
import { variant } from '../../../mockup/settings';

export function HealthChecks() {
  const m = useMessages();
  const navigate = useNavigate();
  const { catId, isLoading: isCatLoading, isError: isCatError, refetch: refetchCat } = useCurrentCat();
  const {
    data: records,
    isLoading,
    isError,
    refetch,
  } = useGetApiV1CatCareCatsCatIdBloodworkRecords(catId ?? '', undefined, {
    query: { enabled: !!catId },
  });
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isPicking, setIsPicking] = useState(false);
  const isListFirst = variant === 'b';

  const sorted = useMemo(
    () => [...(records ?? [])].sort((a, b) => new Date(b.recordedAt).getTime() - new Date(a.recordedAt).getTime()),
    [records],
  );

  const groups = (() => {
    const ordered: { label: string; items: typeof sorted }[] = [];
    for (const record of sorted) {
      const label = formatGroupLabel(record.recordedAt);
      const last = ordered[ordered.length - 1];
      if (last && last.label === label) {
        last.items.push(record);
      } else {
        ordered.push({ label, items: [record] });
      }
    }
    return ordered;
  })();

  const isSelectionFull = selectedIds.length >= ADVICE_RECORD_MAX;

  function toggleSelected(id: string) {
    setSelectedIds((current) =>
      current.includes(id) ? current.filter((selectedId) => selectedId !== id) : [...current, id],
    );
  }

  if (isCatLoading || isLoading) {
    return <div className="px-4 py-6 text-sm text-gray-500">{m.common.loading}</div>;
  }

  if (isCatError || isError) {
    return (
      <div className="flex flex-col items-center gap-2 px-4 py-8">
        <p className="text-sm font-medium text-red-600">{m.blood.loadFailed}</p>
        <RetryButton onRetry={() => (isCatError ? refetchCat() : refetch())} />
      </div>
    );
  }

  if (!catId) {
    return <div className="px-4 py-6 text-sm text-gray-500">{m.blood.noCat}</div>;
  }

  const showCheckboxes = !isListFirst || isPicking;

  const addLinks = (
    <div className="grid flex-1 grid-cols-2 gap-2">
      {[
        { to: '/bloodwork/photo', icon: '📷', label: m.blood.addByPhoto },
        { to: '/bloodwork/new', icon: '✍️', label: m.blood.addByHand },
      ].map((action) => (
        <Link
          key={action.to}
          to={action.to}
          className="flex min-h-14 items-center justify-center gap-1 rounded-xl border border-gray-900 bg-white px-2 text-center text-sm font-semibold text-gray-900"
        >
          <span aria-hidden="true">{action.icon}</span>
          {action.label}
        </Link>
      ))}
    </div>
  );

  function togglePicking() {
    setIsPicking((current) => !current);
    setSelectedIds([]);
  }

  return (
    <div className="flex flex-col gap-4 px-4 py-4 pb-28">
      <div className="flex min-h-9 items-center justify-between gap-3">
        <h1 className="text-base font-semibold text-gray-900">{m.nav.healthChecks}</h1>
        {isListFirst && sorted.length > 0 && (
          <button
            type="button"
            onClick={togglePicking}
            className="min-h-9 rounded-full border border-gray-900 px-4 text-sm font-semibold text-gray-900"
          >
            {isPicking ? m.blood.cancel : m.blood.pickForAdvice}
          </button>
        )}
      </div>

      {!isListFirst && <div className="flex">{addLinks}</div>}

      {sorted.length === 0 ? (
        <p className="py-10 text-center text-sm text-gray-400">{m.blood.empty}</p>
      ) : (
        !isListFirst && <p className="text-xs text-gray-500">{m.blood.adviceHint(ADVICE_RECORD_MAX)}</p>
      )}

      <div className="flex flex-col gap-5">
        {groups.map((group) => (
          <div key={group.label} className="flex flex-col gap-2">
            <p className="text-xs font-medium text-gray-400">{group.label}</p>
            <ul className="flex flex-col gap-2">
              {group.items.map((record) => (
                <li
                  key={record.id}
                  className="flex items-center gap-3 rounded-xl border border-gray-100 px-4 py-3"
                >
                  {showCheckboxes && (
                    <input
                      type="checkbox"
                      aria-label={m.blood.selectRecord}
                      checked={selectedIds.includes(record.id)}
                      disabled={isSelectionFull && !selectedIds.includes(record.id)}
                      onChange={() => toggleSelected(record.id)}
                      className="h-5 w-5 shrink-0 rounded border-gray-300 disabled:opacity-40"
                    />
                  )}
                  <Link to={`/bloodwork/${record.id}`} className="flex flex-1 items-center gap-3">
                    <span className="text-sm tabular-nums text-gray-500">{formatTime(record.recordedAt)}</span>
                    <span className="text-sm text-gray-900">{m.blood.kind}</span>
                    {record.status === 'draft' ? (
                      <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-700">
                        {m.blood.draft}
                      </span>
                    ) : (
                      <span className="rounded-full bg-green-50 px-2 py-0.5 text-xs font-medium text-green-700">
                        {m.blood.confirmed}
                      </span>
                    )}
                    <span className="ml-auto shrink-0 text-sm text-gray-400">›</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      {selectedIds.length > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-10 flex items-center justify-between gap-3 border-t border-gray-100 bg-white px-4 py-3">
          <div>
            <p className="text-sm text-gray-600">{m.blood.selected(selectedIds.length)}</p>
            {isSelectionFull && (
              <p className="text-xs text-amber-700">{m.blood.selectionLimit(ADVICE_RECORD_MAX)}</p>
            )}
          </div>
          <button
            type="button"
            onClick={() =>
              navigate('/bloodwork/health-advice', {
                state: { bloodworkRecordIds: selectedIds },
              })
            }
            className="min-h-[44px] rounded-full bg-gray-900 px-5 text-sm font-semibold text-white"
          >
            {m.blood.getAdvice}
          </button>
        </div>
      )}

      {isListFirst && selectedIds.length === 0 && !isPicking && (
        <div className="fixed inset-x-0 bottom-0 z-10 flex border-t border-gray-100 bg-white px-4 py-3">
          {addLinks}
        </div>
      )}
    </div>
  );
}
