import { guestBloodworkText } from '@/i18n/messages/guestBloodwork';
import { useLanguage } from '@/i18n/language';
import { SAMPLE_RECORD_ID_PREFIX } from './sampleBloodwork';

export function GuestSampleNotice({ recordId }: { recordId?: string }) {
  const language = useLanguage();
  if (recordId !== undefined && !recordId.startsWith(SAMPLE_RECORD_ID_PREFIX)) return null;

  return (
    <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm font-medium text-amber-700">
      {guestBloodworkText.notice[language]}
    </p>
  );
}
