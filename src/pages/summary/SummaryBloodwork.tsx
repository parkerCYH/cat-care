import type { GetApiV1CatCareCatsCatIdBloodworkRecords200Item as BloodworkRecord } from '@/api/generated/model';
import { useMessages } from '@/i18n/language';
import { BIOCHEM_FIELDS, CBC_FIELDS } from '@/lib/bloodwork';
import { toTaipeiDateParam } from '@/lib/date';
import { Card } from './SummaryCard';

export function SummaryBloodwork({ records }: { records: BloodworkRecord[] }) {
  const m = useMessages();
  const fields = [...BIOCHEM_FIELDS, ...CBC_FIELDS].filter((field) =>
    records.some((record) => record[field.key] != null),
  );
  return (
    <Card title={m.summary.blood}>
      {records.length === 0 ? (
        <p className="text-sm text-gray-400">{m.summary.none}</p>
      ) : (
        <table className="w-full text-sm">
          <thead>
            <tr className="text-xs text-gray-500">
              <th className="text-left font-normal">{m.summary.item}</th>
              {records.map((record) => (
                <th key={record.id} className="text-right font-normal">{toTaipeiDateParam(record.recordedAt).slice(5)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {fields.map((field) => (
              <tr key={field.key} className="border-t border-gray-100">
                <td className="py-1 text-gray-600">{m.blood.fields[field.key]} <span className="text-xs text-gray-400">{field.unit}</span></td>
                {records.map((record) => (
                  <td key={record.id} className="text-right text-base font-semibold text-gray-900">{record[field.key] ?? '-'}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Card>
  );
}
