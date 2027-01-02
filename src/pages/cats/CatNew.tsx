import { syncCats } from '@/lib/cats';
import { useMessages } from '@/i18n/language';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigate } from 'react-router-dom';
import { usePostApiV1CatCareCats } from '@/api/generated/cat-care/cat-care';
import { postApiV1CatCareCatsBody } from '@/api/generated-zod/cat-care/cat-care';
import type { PostApiV1CatCareCatsBody } from '@/api/generated/model';
import { todayInTaipei } from '@/lib/date';
import { TextLimitMessage } from '@/components/TextLimitMessage';
import { isTextTooLong, SHORT_TEXT_MAX_LENGTH } from '../../../server/shared/text-limit';

const formSchema = postApiV1CatCareCatsBody.extend({
  birthdate: postApiV1CatCareCatsBody.shape.birthdate.refine((value) => !value || value <= todayInTaipei()),
});

/**
 * `/cats/new` — independent page, back-navigation only (issue #4 pattern: any screen
 * with an input field is its own route). On success, navigates to the new cat's detail
 * page per the resolution reference input.
 */
export function CatNew() {
  const m = useMessages();
  const navigate = useNavigate();
  const mutation = usePostApiV1CatCareCats();

  const {
    control,
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<PostApiV1CatCareCatsBody>({
    resolver: zodResolver(formSchema),
  });
  const notes = useWatch({ control, name: 'notes' }) ?? '';
  const name = useWatch({ control, name: 'name' }) ?? '';

  const onSubmit = handleSubmit((values) => {
    mutation.mutate(
      { data: values },
      {
        onSuccess: async (cat) => {
          await syncCats((cats) => [...cats, cat]);
          navigate(`/cats/${cat.id}`, { replace: true });
        },
      },
    );
  });

  return (
    <div className="px-4 py-6">
      <h1 className="mb-4 text-lg font-semibold text-gray-900">{m.cats.newTitle}</h1>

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
          {errors.name?.type === 'too_small' && <p className="mt-1 text-sm text-red-600">{m.cats.errors.nameRequired}</p>}
          <TextLimitMessage text={name} short />
        </div>

        <div>
          <label htmlFor="birthdate" className="mb-1 block text-sm font-medium text-gray-700">
            {m.cats.birthdateOptional}
          </label>
          <input
            id="birthdate"
            type="date"
            {...register('birthdate', { setValueAs: (value: string) => value || undefined })}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
          />
          {errors.birthdate && (
            <p className="mt-1 text-sm text-red-600">{m.cats.errors.birthdateFuture}</p>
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

        {mutation.isError && <p className="text-sm text-red-600">{m.cats.createFailed}</p>}

        <button
          type="submit"
          disabled={mutation.isPending || isTextTooLong(notes) || isTextTooLong(name, SHORT_TEXT_MAX_LENGTH)}
          className="mt-2 rounded-full bg-gray-900 px-4 py-3 text-sm font-medium text-white disabled:opacity-50"
        >
          {mutation.isPending ? m.cats.sending : m.cats.create}
        </button>
      </form>
    </div>
  );
}
