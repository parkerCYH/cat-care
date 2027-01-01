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
import { VisitForm } from './VisitForm';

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

  return (
    <div className="px-4 py-6">
      <h1 className="mb-5 text-lg font-semibold text-gray-900">{visit.newTitle}</h1>
      <VisitForm
        isPending={mutation.isPending}
        isError={mutation.isError}
        onSubmit={(data) => catId && mutation.mutate({ catId, data })}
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
