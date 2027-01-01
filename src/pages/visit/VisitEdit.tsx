import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import {
  getGetApiV1CatCareCatsCatIdVisitRecordsQueryKey,
  usePatchApiV1CatCareCatsCatIdVisitRecordsId,
} from '@/api/generated/cat-care/cat-care';
import { useMessages } from '@/i18n/language';
import { VisitForm, type VisitFormValues } from './VisitForm';
import { VisitRecordGate, type VisitRecord } from './VisitRecordGate';

export function VisitEdit() {
  return <VisitRecordGate>{(record, catId) => <EditVisit record={record} catId={catId} />}</VisitRecordGate>;
}

function EditVisit({ record, catId }: { record: VisitRecord; catId: string }) {
  const navigate = useNavigate();
  const { visit } = useMessages();
  const queryClient = useQueryClient();
  const mutation = usePatchApiV1CatCareCatsCatIdVisitRecordsId({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetApiV1CatCareCatsCatIdVisitRecordsQueryKey(catId) });
        navigate(`/visit/${record.id}`, { replace: true });
      },
    },
  });

  function onSubmit({ visitDate, hospital, reason, vetAdvice, medication, nextVisitDate }: VisitFormValues) {
    mutation.mutate({
      catId,
      id: record.id,
      data: {
        visitDate,
        hospital: hospital || null,
        reason: reason || null,
        vetAdvice: vetAdvice || null,
        medication: medication || null,
        nextVisitDate: nextVisitDate || null,
      },
    });
  }

  return (
    <div className="px-4 py-6">
      <h1 className="mb-5 text-lg font-semibold text-gray-900">{visit.editTitle}</h1>
      <VisitForm
        initialValues={{
          visitDate: record.visitDate,
          hospital: record.hospital ?? '',
          reason: record.reason ?? '',
          vetAdvice: record.vetAdvice ?? '',
          medication: record.medication ?? '',
          nextVisitDate: record.nextVisitDate ?? '',
        }}
        isPending={mutation.isPending}
        isError={mutation.isError}
        onSubmit={onSubmit}
      />
    </div>
  );
}
