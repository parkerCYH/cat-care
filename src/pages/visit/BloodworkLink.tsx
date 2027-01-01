import { Link } from 'react-router-dom';
import { useGetApiV1CatCareCatsCatIdBloodworkRecords } from '@/api/generated/cat-care/cat-care';
import { useCurrentCat } from '@/hooks/useCurrentCat';
import { useMessages } from '@/i18n/language';
import { toTaipeiDateParam } from '@/lib/date';

const BOX_CLASS = 'flex items-center gap-3 rounded-xl border border-dashed border-gray-300 px-4 py-3';

function useConfirmedBloodwork() {
  const { catId } = useCurrentCat();
  const { data } = useGetApiV1CatCareCatsCatIdBloodworkRecords(catId ?? '', undefined, {
    query: { enabled: !!catId },
  });
  return (data ?? [])
    .filter((record) => record.status === 'confirmed')
    .sort((a, b) => b.recordedAt.localeCompare(a.recordedAt))
    .map((record) => ({ id: record.id, date: toTaipeiDateParam(record.recordedAt) }));
}

export function BloodworkSelect({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const { visit } = useMessages();
  const options = useConfirmedBloodwork();

  return (
    <label className={BOX_CLASS}>
      <span aria-hidden>🩸</span>
      <span className="flex-1 text-sm font-medium text-gray-700">{visit.bloodworkLink}</span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-base"
      >
        <option value="">{visit.noBloodworkLink}</option>
        {options.map((option) => (
          <option key={option.id} value={option.id}>
            {option.date}
          </option>
        ))}
      </select>
    </label>
  );
}

export function LinkedBloodwork({ bloodworkRecordId }: { bloodworkRecordId: string | null }) {
  const { visit } = useMessages();
  const linked = useConfirmedBloodwork().find((option) => option.id === bloodworkRecordId);

  if (!linked) return null;

  return (
    <Link to={`/bloodwork/${linked.id}`} className={BOX_CLASS}>
      <span aria-hidden>🩸</span>
      <span className="flex-1 text-sm font-medium text-gray-700">{visit.bloodworkLink}</span>
      <span className="text-base text-gray-900 underline">{linked.date}</span>
    </Link>
  );
}
