import { HealthAdviceCard } from '@/components/HealthAdviceCard';
import { useLanguage } from '@/i18n/language';
import { guestBloodworkText } from '@/i18n/messages/guestBloodwork';
import { GuestSampleNotice } from './GuestSampleNotice';

export function GuestHealthAdviceResult({ createdAt }: { createdAt: string }) {
  const language = useLanguage();

  return (
    <>
      <GuestSampleNotice />
      <HealthAdviceCard advice={guestBloodworkText.advice[language]} createdAt={createdAt} />
    </>
  );
}
