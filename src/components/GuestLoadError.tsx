import { PwaUpdatePrompt } from '@/components/PwaUpdatePrompt';
import { useMessages } from '@/i18n/language';

export function GuestLoadError() {
  const messages = useMessages();
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center">
      <p role="alert" className="text-sm text-gray-700">
        {messages.guestLoad.failed}
      </p>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="min-h-[48px] rounded-full bg-gray-900 px-6 text-sm font-medium text-white"
      >
        {messages.guestLoad.reload}
      </button>
      <PwaUpdatePrompt />
    </main>
  );
}
