import { useState } from 'react';
import { useMessages } from '@/i18n/language';
import { canAddToHomeScreen, homePageUrl, isInAppBrowser } from '@/lib/homeScreen';

function CopyLink() {
  const messages = useMessages();
  const [result, setResult] = useState<'copied' | 'failed' | null>(null);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(homePageUrl());
      setResult('copied');
    } catch {
      setResult('failed');
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={copy}
        className="min-h-[48px] w-full rounded-lg border border-gray-200 text-sm font-medium text-gray-700"
      >
        {messages.homeScreen.copyLink}
      </button>
      {result === 'copied' && <p role="status">{messages.homeScreen.copied}</p>}
      {result === 'failed' && (
        <>
          <p role="status">{messages.homeScreen.copyFailed}</p>
          <p className="select-all break-all font-medium text-gray-900">{homePageUrl()}</p>
        </>
      )}
    </>
  );
}

export function AddToHomeScreen() {
  const messages = useMessages();
  const [open, setOpen] = useState(false);

  if (!canAddToHomeScreen()) return null;

  const inApp = isInAppBrowser();
  const openShareSheet = async () => {
    await navigator.share({ url: homePageUrl() });
  };
  const show = () => {
    setOpen(true);
    if (!inApp) openShareSheet().catch(() => undefined);
  };

  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        onClick={show}
        className="min-h-[48px] w-full rounded-full border border-gray-300 bg-white px-5 text-sm font-medium text-gray-900"
      >
        {messages.homeScreen.add}
      </button>
      {open && (
        <div className="flex flex-col gap-2 rounded-xl bg-gray-100 p-3 text-center text-sm text-gray-700">
          {inApp ? (
            <>
              <p>{messages.homeScreen.openInSafari}</p>
              <CopyLink />
            </>
          ) : (
            <>
              <p>{messages.homeScreen.steps}</p>
              <p>{messages.homeScreen.fallback}</p>
              <p className="font-medium text-gray-900">{messages.homeScreen.signInAfter}</p>
            </>
          )}
          <button type="button" onClick={() => setOpen(false)} className="min-h-[48px] text-sm font-medium text-gray-700">
            {messages.homeScreen.hide}
          </button>
        </div>
      )}
    </div>
  );
}
