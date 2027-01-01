import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import {
  getGetApiV1CatCareCatsCatIdVisitRecordsQueryKey,
  usePatchApiV1CatCareCatsCatIdVisitRecordsId,
} from '@/api/generated/cat-care/cat-care';
import type { VisitRecord } from '@/api/generated/model';
import { useMessages } from '@/i18n/language';
import { VisitForm } from './VisitForm';
import { VisitRecordGate } from './VisitRecordGate';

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

  return (
    <div className="px-4 py-6">
      <h1 className="mb-5 text-lg font-semibold text-gray-900">{visit.editTitle}</h1>
      <VisitForm
        record={record}
        isPending={mutation.isPending}
        isError={mutation.isError}
        onSubmit={(data) => mutation.mutate({ catId, id: record.id, data })}
      />
    </div>
  );
}
