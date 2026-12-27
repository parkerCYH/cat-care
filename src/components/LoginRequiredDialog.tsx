import { useCallback } from 'react';
import { useMessages } from '@/i18n/language';

export function LoginRequiredDialog({ onClose }: { onClose: () => void }) {
  const messages = useMessages();
  const dialogRef = useCallback((dialog: HTMLDialogElement | null) => {
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      aria-label={messages.loginRequired.title}
      className="w-[calc(100%-2rem)] max-w-sm rounded-xl p-5 backdrop:bg-black/40"
    >
      <h2 className="text-base font-semibold text-gray-900">{messages.loginRequired.title}</h2>
      <button
        type="button"
        onClick={onClose}
        className="mt-5 block min-h-[48px] w-full rounded-full bg-gray-900 text-sm font-medium text-white"
      >
        {messages.loginRequired.close}
      </button>
    </dialog>
  );
}
