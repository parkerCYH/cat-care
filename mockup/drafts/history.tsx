import type * as Slot from '@/drafts/history';
import { useHistoryParams } from '@/pages/history/useHistoryParams';
import { variant } from '../settings';

function useAbnormalOnly() {
  const { searchParams, updateParams } = useHistoryParams();
  return {
    abnormalOnly: searchParams.get('abnormal') === '1',
    setAbnormalOnly: (next: boolean) => updateParams({ abnormal: next ? '1' : null }),
  };
}

export const useHistoryDraft: typeof Slot.useHistoryDraft = (filter) => {
  const { abnormalOnly } = useAbnormalOnly();
  if (filter !== 'bowel' || !abnormalOnly) return { matches: () => true, emptyText: null };
  return {
    matches: (item) => item.type === 'bowel' && item.isAbnormal,
    emptyText: '沒有異常的排便紀錄',
  };
};

export const HistoryDraftControl: typeof Slot.HistoryDraftControl = ({ filter }) => {
  const { abnormalOnly, setAbnormalOnly } = useAbnormalOnly();
  if (filter !== 'bowel') return null;

  if (variant === 'b') {
    return (
      <div className="flex gap-1 rounded-xl bg-gray-100 p-1">
        {[false, true].map((value) => (
          <button
            key={String(value)}
            type="button"
            aria-pressed={abnormalOnly === value}
            onClick={() => setAbnormalOnly(value)}
            className={`min-h-9 flex-1 rounded-lg text-[13px] ${
              abnormalOnly === value ? 'bg-white font-semibold text-gray-900 shadow' : 'text-gray-500'
            }`}
          >
            {value ? '只看異常' : '全部排便'}
          </button>
        ))}
      </div>
    );
  }

  return (
    <button
      type="button"
      role="switch"
      aria-checked={abnormalOnly}
      onClick={() => setAbnormalOnly(!abnormalOnly)}
      className="flex min-h-11 items-center justify-between rounded-xl border border-gray-200 px-4 text-sm text-gray-900"
    >
      只看異常
      <span
        aria-hidden="true"
        className={`flex h-6 w-11 items-center rounded-full p-0.5 ${
          abnormalOnly ? 'justify-end bg-red-600' : 'justify-start bg-gray-300'
        }`}
      >
        <span className="h-5 w-5 rounded-full bg-white shadow" />
      </span>
    </button>
  );
};
