import { Link } from 'react-router-dom';
import { useGetApiV1CatCareCatsCatIdBloodworkRecords } from '@/api/generated/cat-care/cat-care';
import { RetryButton } from '@/components/RetryState/RetryButton';
import { useCurrentCat } from '@/hooks/useCurrentCat';
import { useMessages } from '@/i18n/language';
import { toTaipeiDateParam } from '@/lib/date';

function useConfirmedBloodwork() {
  const { catId } = useCurrentCat();
  const { data, isError, refetch } = useGetApiV1CatCareCatsCatIdBloodworkRecords(catId ?? '', undefined, {
    query: { enabled: !!catId },
  });
  const options = data
    ?.filter((record) => record.status === 'confirmed')
    .sort((a, b) => b.recordedAt.localeCompare(a.recordedAt))
    .map((record) => ({ id: record.id, date: toTaipeiDateParam(record.recordedAt) }));
  return { options, isError, refetch };
}

export function BloodworkSelect({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const { visit } = useMessages();
  const { options, isError, refetch } = useConfirmedBloodwork();

  return (
    <div className="flex flex-col items-end gap-2 rounded-xl border border-dashed border-gray-300 px-4 py-3">
      <label className="flex w-full items-center gap-3">
        <span aria-hidden>🩸</span>
        <span className="flex-1 text-sm font-medium text-gray-700">{visit.bloodworkLink}</span>
        <select
          value={value}
          disabled={!options}
          onChange={(event) => onChange(event.target.value)}
          className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-base disabled:opacity-50"
        >
          {options ? (
            <>
              <option value="">{visit.noBloodworkLink}</option>
              {options.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.date}
                </option>
              ))}
            </>
          ) : (
            <option value={value}>{isError ? visit.bloodworkLoadFailed : visit.bloodworkLoading}</option>
          )}
        </select>
      </label>
      {!options && isError && <RetryButton onRetry={() => refetch()} />}
    </div>
  );
}

export function LinkedBloodwork({ bloodworkRecordId }: { bloodworkRecordId: string | null }) {
  const { visit } = useMessages();
  const { options, isError, refetch } = useConfirmedBloodwork();

  if (!bloodworkRecordId) return null;

  if (!options) {
    return (
      <div className="flex items-center gap-3 rounded-xl border border-dashed border-gray-300 px-4 py-3">
        <span aria-hidden>🩸</span>
        <span className={`flex-1 text-sm font-medium ${isError ? 'text-red-600' : 'text-gray-500'}`}>
          {isError ? visit.bloodworkLoadFailed : visit.bloodworkLoading}
        </span>
        {isError && <RetryButton onRetry={() => refetch()} />}
      </div>
    );
  }

  const linked = options.find((option) => option.id === bloodworkRecordId);
  if (!linked) return null;

  return (
    <Link
      to={`/bloodwork/${linked.id}`}
      className="flex items-center gap-3 rounded-xl border border-dashed border-gray-300 px-4 py-3"
    >
      <span aria-hidden>🩸</span>
      <span className="flex-1 text-sm font-medium text-gray-700">{visit.bloodworkLink}</span>
      <span className="text-base text-gray-900 underline">{linked.date}</span>
    </Link>
  );
}
