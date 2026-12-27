import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { GetApiV1CatCareCatsCatIdBloodworkRecords200ItemStatus as BloodworkStatus } from '@/api/generated/model';
import { getGetApiV1CatCareCatsCatIdBloodworkRecordsQueryKey } from '@/api/generated/cat-care/cat-care';
import { useCurrentCat } from '@/hooks/useCurrentCat';
import { useLanguage, useMessages } from '@/i18n/language';
import { guestBloodworkText } from '@/i18n/messages/guestBloodwork';
import { BLOODWORK_FIELDS } from '@/lib/bloodwork';
import { GuestSampleNotice } from './GuestSampleNotice';
import { SAMPLE_BLOODWORK_VALUES, SAMPLE_RECORD_ID_PREFIX } from './sampleBloodwork';
import { useGuestStore } from './store';

export function GuestBloodworkPhoto() {
  const m = useMessages();
  const language = useLanguage();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { catId, isLoading } = useCurrentCat();

  if (isLoading || !catId) {
    return <div className="px-4 py-6 text-sm text-gray-500">{m.common.loading}</div>;
  }

  const submitSample = async () => {
    const id = `${SAMPLE_RECORD_ID_PREFIX}${crypto.randomUUID()}`;
    useGuestStore.getState().saveRecord({
      id,
      catId,
      at: new Date().toISOString(),
      type: 'bloodwork',
      status: BloodworkStatus.draft,
      values: SAMPLE_BLOODWORK_VALUES,
    });
    await queryClient.invalidateQueries({ queryKey: getGetApiV1CatCareCatsCatIdBloodworkRecordsQueryKey(catId) });
    navigate(`/bloodwork/${id}`, { replace: true });
  };

  const rows = Object.entries(SAMPLE_BLOODWORK_VALUES).map(([key, value]) => ({
    key,
    value,
    field: BLOODWORK_FIELDS.find((field) => field.key === key),
  }));

  return (
    <div className="mx-auto flex max-w-md flex-col gap-4 px-4 py-6">
      <h1 className="text-lg font-semibold text-gray-900">{m.blood.photoTitle}</h1>
      <GuestSampleNotice />
      <p className="text-sm text-gray-600">{guestBloodworkText.intro[language]}</p>

      <figure className="rounded-lg border border-gray-300 bg-white px-5 py-4 font-mono text-gray-800 shadow-sm">
        <figcaption className="border-b border-gray-300 pb-2">
          <p className="text-sm font-bold">{guestBloodworkText.reportTitle[language]}</p>
          <p className="text-xs">{guestBloodworkText.clinic[language]}</p>
          <p className="text-xs">{guestBloodworkText.patient[language]}</p>
        </figcaption>
        <table className="mt-2 w-full text-xs">
          <tbody>
            {rows.map(({ key, value, field }) => (
              <tr key={key}>
                <th scope="row" className="py-0.5 text-left font-normal">
                  {key.toUpperCase()}
                </th>
                <td className="text-right">{`${value} ${field?.unit ?? ''}`}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </figure>

      <button
        type="button"
        onClick={() => void submitSample()}
        className="min-h-[48px] rounded-full bg-gray-900 text-base font-semibold text-white"
      >
        {guestBloodworkText.submit[language]}
      </button>
    </div>
  );
}
