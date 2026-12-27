import type { FieldErrors, Path, UseFormRegister } from 'react-hook-form';
import { useMessages } from '@/i18n/language';
import { formatBloodworkValue, type BloodworkField } from '@/lib/bloodwork';
import type { BloodworkValues } from '@/pages/bloodwork/bloodworkForm';

export function FieldGroup<TValues extends BloodworkValues>({
  title,
  fields,
  record,
  mode,
  register,
  errors,
}: {
  title: string;
  fields: BloodworkField[];
  record: Record<string, unknown>;
  mode: 'readonly' | 'edit';
  register: UseFormRegister<TValues>;
  errors: FieldErrors<TValues>;
}) {
  const m = useMessages();
  return (
    <div className="overflow-hidden rounded-xl border border-gray-100">
      <div className="bg-gray-50 px-4 py-3 text-sm font-medium text-gray-700">{title}</div>
      <div className="flex flex-col divide-y divide-gray-50">
        {fields.map((field) => (
          <div key={field.key} className="flex flex-col gap-1 px-4 py-2.5">
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm text-gray-600">{m.blood.fields[field.key]}</span>
              {mode === 'readonly' ? (
                <span className="text-sm font-medium text-gray-900">
                  {formatBloodworkValue(record[field.key] as number | null | undefined, field.unit)}
                </span>
              ) : (
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    inputMode="decimal"
                    step="any"
                    placeholder="—"
                    {...register(field.key as Path<TValues>)}
                    className="w-24 rounded-lg border border-gray-300 px-2 py-1 text-right text-sm"
                  />
                  {field.unit && <span className="text-xs text-gray-400">{field.unit}</span>}
                </div>
              )}
            </div>
            {mode === 'edit' && (errors as FieldErrors<BloodworkValues>)[field.key] && (
              <p className="text-right text-xs text-red-600">{m.blood.enterNumber}</p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
