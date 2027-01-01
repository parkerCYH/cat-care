import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMessages } from '@/i18n/language';
import type { VisitError } from '@/i18n/messages/visit';
import { toTaipeiDateParam } from '@/lib/date';

const INPUT = 'rounded-lg border border-gray-300 px-3 py-2.5 text-base';

const TEXT_INPUTS = [
  { field: 'reason', label: 'reason', rows: 2 },
  { field: 'vetAdvice', label: 'advice', rows: 4 },
  { field: 'medication', label: 'medication', rows: 2 },
] as const;

function todayInTaipei(): string {
  return toTaipeiDateParam(new Date().toISOString());
}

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
  })
  .refine((values) => !values.nextVisitDate || values.nextVisitDate >= values.visitDate, {
    path: ['nextVisitDate'],
    message: 'nextBeforeDate' satisfies VisitError,
  });

export type VisitFormValues = z.infer<typeof formSchema>;

export function emptyVisitValues(): VisitFormValues {
  return { visitDate: todayInTaipei(), hospital: '', reason: '', vetAdvice: '', medication: '', nextVisitDate: '' };
}

interface VisitFormProps {
  initialValues: VisitFormValues;
  isPending: boolean;
  isError: boolean;
  onSubmit: (values: VisitFormValues) => void;
}

export function VisitForm({ initialValues, isPending, isError, onSubmit }: VisitFormProps) {
  const { common, visit } = useMessages();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<VisitFormValues>({ resolver: zodResolver(formSchema), defaultValues: initialValues });

  const errorText = (message: string | undefined) =>
    message && <p className="text-sm text-red-600">{visit.errors[message as VisitError]}</p>;

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="flex flex-col gap-6">
      <div className="flex flex-col gap-1.5">
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-gray-700">{visit.date}</span>
          <input type="date" max={todayInTaipei()} className={INPUT} {...register('visitDate')} />
        </label>
        {errorText(errors.visitDate?.message)}
      </div>
      <p className="-mb-3 text-xs text-gray-500">{visit.optional}</p>
      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-medium text-gray-700">{visit.hospital}</span>
        <input type="text" className={INPUT} {...register('hospital')} />
      </label>
      {TEXT_INPUTS.map(({ field, label, rows }) => (
        <label key={field} className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-gray-700">{visit[label]}</span>
          <textarea rows={rows} className={INPUT} {...register(field)} />
        </label>
      ))}
      <div className="flex flex-col gap-1.5">
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-gray-700">{visit.nextVisit}</span>
          <input type="date" className={INPUT} {...register('nextVisitDate')} />
        </label>
        {errorText(errors.nextVisitDate?.message)}
      </div>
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
