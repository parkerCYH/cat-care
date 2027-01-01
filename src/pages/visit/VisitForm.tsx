import { useController, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMessages } from '@/i18n/language';
import type { VisitError } from '@/i18n/messages/visit';
import type { VisitRecord } from '@/api/generated/model';
import { todayInTaipei } from '@/lib/date';
import { BloodworkSelect } from './BloodworkLink';

const TEXT_INPUTS = [
  { field: 'reason', label: 'reason', rows: 2 },
  { field: 'vetAdvice', label: 'advice', rows: 4 },
  { field: 'medication', label: 'medication', rows: 2 },
] as const;

const formSchema = z
  .object({
    visitDate: z
      .string()
      .min(1, 'dateRequired' satisfies VisitError)
      .refine((value) => value <= todayInTaipei(), 'dateInFuture' satisfies VisitError),
    hospital: z.string().trim(),
    reason: z.string().trim(),
    vetAdvice: z.string().trim(),
    medication: z.string().trim(),
    nextVisitDate: z.string(),
    bloodworkRecordId: z.string(),
  })
  .refine((values) => !values.nextVisitDate || values.nextVisitDate >= values.visitDate, {
    path: ['nextVisitDate'],
    message: 'nextBeforeDate' satisfies VisitError,
  });

type VisitFormValues = z.infer<typeof formSchema>;

function toFormValues(record: VisitRecord | undefined): VisitFormValues {
  return {
    visitDate: record?.visitDate ?? todayInTaipei(),
    hospital: record?.hospital ?? '',
    reason: record?.reason ?? '',
    vetAdvice: record?.vetAdvice ?? '',
    medication: record?.medication ?? '',
    nextVisitDate: record?.nextVisitDate ?? '',
    bloodworkRecordId: record?.bloodworkRecordId ?? '',
  };
}

function toRequestBody({ visitDate, hospital, reason, vetAdvice, medication, nextVisitDate, bloodworkRecordId }: VisitFormValues) {
  return {
    visitDate,
    hospital: hospital || null,
    reason: reason || null,
    vetAdvice: vetAdvice || null,
    medication: medication || null,
    nextVisitDate: nextVisitDate || null,
    bloodworkRecordId: bloodworkRecordId || null,
  };
}

interface VisitFormProps {
  record?: VisitRecord;
  isPending: boolean;
  isError: boolean;
  onSubmit: (body: ReturnType<typeof toRequestBody>) => void;
}

export function VisitForm({ record, isPending, isError, onSubmit }: VisitFormProps) {
  const { common, visit } = useMessages();
  const {
    control,
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<VisitFormValues>({ resolver: zodResolver(formSchema), defaultValues: toFormValues(record) });
  const { field: bloodworkField } = useController({ control, name: 'bloodworkRecordId' });

  const errorText = (message: string | undefined) =>
    message && <p className="text-sm text-red-600">{visit.errors[message as VisitError]}</p>;

  return (
    <form onSubmit={handleSubmit((values) => onSubmit(toRequestBody(values)))} noValidate className="flex flex-col gap-6">
      <div className="flex flex-col gap-1.5">
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-gray-700">{visit.date}</span>
          <input type="date" max={todayInTaipei()} className="rounded-lg border border-gray-300 px-3 py-2.5 text-base" {...register('visitDate')} />
        </label>
        {errorText(errors.visitDate?.message)}
      </div>
      <p className="-mb-3 text-xs text-gray-500">{visit.optional}</p>
      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-medium text-gray-700">{visit.hospital}</span>
        <input type="text" className="rounded-lg border border-gray-300 px-3 py-2.5 text-base" {...register('hospital')} />
      </label>
      {TEXT_INPUTS.map(({ field, label, rows }) => (
        <label key={field} className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-gray-700">{visit[label]}</span>
          <textarea rows={rows} className="rounded-lg border border-gray-300 px-3 py-2.5 text-base" {...register(field)} />
        </label>
      ))}
      <div className="flex flex-col gap-1.5">
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-gray-700">{visit.nextVisit}</span>
          <input type="date" className="rounded-lg border border-gray-300 px-3 py-2.5 text-base" {...register('nextVisitDate')} />
        </label>
        {errorText(errors.nextVisitDate?.message)}
      </div>
      <BloodworkSelect value={bloodworkField.value} onChange={bloodworkField.onChange} />
      {isError && <p className="text-sm font-medium text-red-600">{common.saveFailed}</p>}
      <button
        type="submit"
        disabled={isPending}
        className="min-h-[48px] rounded-full bg-gray-900 text-base font-semibold text-white disabled:opacity-50"
      >
        {isPending ? common.saving : common.save}
      </button>
    </form>
  );
}
