import { useMessages } from '@/i18n/language';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  useGetApiV1CatCareCatsCatIdPlayers,
  usePatchApiV1CatCareCatsCatId,
} from '@/api/generated/cat-care/cat-care';
import { syncCats, useListedCat } from '@/lib/cats';
import { RetryButton } from '@/components/RetryState/RetryButton';
import { todayInTaipei } from '@/lib/date';
import type { CatFormError } from '@/i18n/messages/cats';
import { LoginRequiredDialog } from '@/components/LoginRequiredDialog';
import { useLoginRequired } from '@/lib/useLoginRequired';
import { TextLimitMessage } from '@/components/TextLimitMessage';
import { isTextTooLong, SHORT_TEXT_MAX_LENGTH } from '../../../server/shared/text-limit';

const formSchema = z.object({
  name: z.string().min(1, 'nameRequired' satisfies CatFormError),
  birthdate: z
    .string()
    .optional()
    .refine((value) => !value || value <= todayInTaipei(), 'birthdateFuture' satisfies CatFormError),
  notes: z.string().optional(),
});

type FormValues = z.infer<typeof formSchema>;

/**
 * `/cats/:id/edit` — 票 06 定案版面：name/birthdate/notes 表單 + 晶片登記人區塊(顯示目前登記人、
 * 連到既有 `TransferChipPlayer.tsx` 轉移頁)，取代原本因後端無 PATCH 而擋下來的唯讀 stub。
 */
export function CatEdit() {
  const m = useMessages();
  const { id } = useParams<{ id: string }>();
  const catId = id ?? '';
  const navigate = useNavigate();
  const { isLoginRequiredOpen, closeLoginRequired, requireLogin } = useLoginRequired();

  const { cat, isLoading, isFailed, retry, isRetrying } = useListedCat(catId);
  const playersQuery = useGetApiV1CatCareCatsCatIdPlayers(catId);
  const players = playersQuery.data ?? [];
  const chipPlayer = players.find((player) => player.id === cat?.chipPlayerId);

  const {
    control,
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    values: cat
      ? {
          name: cat.name,
          birthdate: cat.birthdate ?? '',
          notes: cat.notes ?? '',
        }
      : undefined,
  });
  const notes = useWatch({ control, name: 'notes' }) ?? '';
  const name = useWatch({ control, name: 'name' }) ?? '';

  const patchMutation = usePatchApiV1CatCareCatsCatId({
    mutation: {
      onSuccess: async (updatedCat) => {
        await syncCats((cats) => cats.map((listed) => (listed.id === catId ? updatedCat : listed)));
        navigate(`/cats/${catId}`, { replace: true });
      },
    },
  });

  const onSubmit = handleSubmit((values) => {
    patchMutation.mutate({
      catId,
      data: {
        name: values.name,
        birthdate: values.birthdate || null,
        notes: values.notes?.trim() || null,
      },
    });
  });

  if (isLoading) {
    return <p className="px-4 py-8 text-center text-sm text-gray-500">{m.cats.loading}</p>;
  }

  if (isFailed) {
    return (
      <div className="flex items-center justify-center gap-2 px-4 py-8">
        <p className="text-sm font-medium text-red-600">{m.cats.catFailed}</p>
        <RetryButton onRetry={retry} isPending={isRetrying} />
      </div>
    );
  }

  if (!cat) {
    return <Navigate to="/cats" replace />;
  }

  return (
    <div className="px-4 py-6">
      <h1 className="mb-4 text-lg font-semibold text-gray-900">{m.cats.editTitle}</h1>

      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        <div>
          <label htmlFor="name" className="mb-1 block text-sm font-medium text-gray-700">
            {m.cats.name}
          </label>
          <input
            id="name"
            type="text"
            {...register('name')}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
          />
          {errors.name && (
            <p className="mt-1 text-sm text-red-600">{m.cats.errors[errors.name.message as CatFormError]}</p>
          )}
          <TextLimitMessage text={name} short />
        </div>

        <div>
          <label htmlFor="birthdate" className="mb-1 block text-sm font-medium text-gray-700">
            {m.cats.birthdateOptional}
          </label>
          <input
            id="birthdate"
            type="date"
            {...register('birthdate')}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
          />
          {errors.birthdate && (
            <p className="mt-1 text-sm text-red-600">{m.cats.errors[errors.birthdate.message as CatFormError]}</p>
          )}
        </div>

        <div>
          <label htmlFor="notes" className="mb-1 block text-sm font-medium text-gray-700">
            {m.cats.notesOptional}
          </label>
          <textarea
            id="notes"
            rows={3}
            {...register('notes')}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
          />
          <TextLimitMessage text={notes} />
        </div>

        <div className="rounded-lg border border-gray-100 bg-gray-50 px-4 py-3">
          <p className="text-xs text-gray-400">{m.cats.chipHolder}</p>
          <div className="mt-1 flex items-center justify-between">
            <p className="text-sm text-gray-900">
              {playersQuery.isLoading ? m.cats.loading : (chipPlayer?.name ?? m.cats.notAssigned)}
            </p>
            <Link
              to={`/cats/${catId}/transfer-chip`}
              onClick={requireLogin()}
              className="text-sm font-medium text-gray-600 underline"
            >
              {m.cats.transfer}
            </Link>
          </div>
        </div>

        {patchMutation.isError && <p className="text-sm text-red-600">{m.cats.saveFailed}</p>}

        <button
          type="submit"
          disabled={patchMutation.isPending || isTextTooLong(notes) || isTextTooLong(name, SHORT_TEXT_MAX_LENGTH)}
          className="mt-2 rounded-full bg-gray-900 px-4 py-3 text-sm font-medium text-white disabled:opacity-50"
        >
          {patchMutation.isPending ? m.cats.saving : m.cats.save}
        </button>

        <Link to={`/cats/${catId}`} className="text-center text-sm font-medium text-gray-600 underline">
          {m.cats.backToCat}
        </Link>
      </form>
      {isLoginRequiredOpen && <LoginRequiredDialog onClose={closeLoginRequired} />}
    </div>
  );
}
