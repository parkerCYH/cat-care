import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { AddToHomeScreen } from '@/components/AddToHomeScreen';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { useChooseLanguage, useLanguage, useMessages } from '@/i18n/language';
import type { Language } from '@/i18n/messages';
import { isGuestMode } from '@/lib/guestMode';

const languageOptions: { value: Language; label: string }[] = [
  { value: 'zh', label: '中文' },
  { value: 'en', label: 'English' },
];

export function SettingsDialog({ onClose }: { onClose: () => void }) {
  const messages = useMessages();
  const language = useLanguage();
  const chooseLanguage = useChooseLanguage();
  const queryClient = useQueryClient();
  const [restoreOpen, setRestoreOpen] = useState(false);
  const restoreDemo = async () => {
    const { restoreGuestData } = await import('@/guest/guest');
    restoreGuestData();
    await queryClient.invalidateQueries();
    setRestoreOpen(false);
  };
  const dialogRef = useCallback((dialog: HTMLDialogElement | null) => {
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      aria-label={messages.settings.title}
      className="w-[calc(100%-2rem)] max-w-sm rounded-xl p-5 backdrop:bg-black/40"
    >
      <h1 className="text-base font-semibold text-gray-900">{messages.settings.title}</h1>
      <h2 className="mt-4 text-sm font-medium text-gray-600">{messages.settings.language}</h2>
      <div className="mt-2 flex gap-2">
        {languageOptions.map((option) => (
          <button
            key={option.value}
            type="button"
            lang={option.value === 'zh' ? 'zh-Hant' : 'en'}
            aria-pressed={language === option.value}
            onClick={() => chooseLanguage(option.value)}
            className={`min-h-[48px] flex-1 rounded-lg border px-3 text-sm font-medium ${
              language === option.value
                ? 'border-gray-900 bg-gray-900 text-white'
                : 'border-gray-200 text-gray-700'
            }`}
          >
            {option.label}
          </button>
        ))}
      </div>
      <div className="mt-4 empty:hidden">
        <AddToHomeScreen />
      </div>
      {isGuestMode && (
        <button
          type="button"
          onClick={() => setRestoreOpen(true)}
          className="mt-4 block min-h-[48px] w-full rounded-lg border border-gray-200 text-sm font-medium text-gray-700"
        >
          {messages.settings.restoreDemo}
        </button>
      )}
      {restoreOpen && (
        <ConfirmDialog
          open
          title={messages.settings.restoreDemo}
          description={messages.settings.restoreDemoDescription}
          onConfirm={restoreDemo}
          onCancel={() => setRestoreOpen(false)}
        />
      )}
      <Link to="/privacy" className="mt-4 flex min-h-[48px] items-center justify-center text-sm text-gray-600 underline">
        {messages.privacy.title}
      </Link>
      <button
        type="button"
        onClick={onClose}
        className="mt-5 block min-h-[48px] w-full rounded-full text-sm font-medium text-gray-700"
      >
        {messages.settings.close}
      </button>
    </dialog>
  );
}
