import { toTaipeiDateParam } from '@/lib/date';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import {
  getGetApiV1CatCareCatsCatIdVisitRecordsQueryKey,
  usePostApiV1CatCareCatsCatIdVisitRecords,
} from '@/api/generated/cat-care/cat-care';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { useConfirmBackNavigation } from '@/hooks/useConfirmBackNavigation';
import { useCurrentCat } from '@/hooks/useCurrentCat';
import { useMessages } from '@/i18n/language';
import { VisitForm, type VisitFormValues } from './VisitForm';

function emptyVisitValues(): VisitFormValues {
  return { visitDate: toTaipeiDateParam(new Date().toISOString()), hospital: '', reason: '', vetAdvice: '', medication: '', nextVisitDate: '' };
}

export function VisitNew() {
  const navigate = useNavigate();
  const { common, visit } = useMessages();
  const queryClient = useQueryClient();
  const { catId } = useCurrentCat();
  const { pendingLeave, confirmLeave, cancelLeave } = useConfirmBackNavigation();
  const mutation = usePostApiV1CatCareCatsCatIdVisitRecords({
    mutation: {
      onSuccess: (_, variables) => {
        queryClient.invalidateQueries({ queryKey: getGetApiV1CatCareCatsCatIdVisitRecordsQueryKey(variables.catId) });
        navigate('/', { replace: true });
      },
    },
  });

  function onSubmit({ visitDate, hospital, reason, vetAdvice, medication, nextVisitDate }: VisitFormValues) {
    if (!catId) return;
    mutation.mutate({
      catId,
      data: {
        visitDate,
        hospital: hospital || undefined,
        reason: reason || undefined,
        vetAdvice: vetAdvice || undefined,
        medication: medication || undefined,
        nextVisitDate: nextVisitDate || undefined,
      },
    });
  }

  return (
    <div className="px-4 py-6">
      <h1 className="mb-5 text-lg font-semibold text-gray-900">{visit.newTitle}</h1>
      <VisitForm
        initialValues={emptyVisitValues()}
        isPending={mutation.isPending}
        isError={mutation.isError}
        onSubmit={onSubmit}
      />
      <ConfirmDialog
        open={pendingLeave}
        title={common.discardTitle}
        description={common.discardDescription}
        confirmLabel={common.leave}
        cancelLabel={common.keepEditing}
        danger
        onConfirm={confirmLeave}
        onCancel={cancelLeave}
      />
    </div>
  );
}
