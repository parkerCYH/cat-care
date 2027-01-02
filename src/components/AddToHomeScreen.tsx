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

function ShareIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="ml-1 inline-block h-5 w-5 align-text-bottom"
      aria-hidden="true"
    >
      <path d="M12 15V3M8 7l4-4 4 4M8 10H6v11h12V10h-2" />
    </svg>
  );
}

export function AddToHomeScreen() {
  const messages = useMessages();
  const [open, setOpen] = useState(false);

  if (!canAddToHomeScreen()) return null;

  const inApp = isInAppBrowser();

  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        onClick={() => setOpen(true)}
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
              <ol className="list-decimal space-y-1 pl-5 text-left">
                <li>
                  {messages.homeScreen.stepShareBefore}
                  <span className="whitespace-nowrap">
                    {messages.homeScreen.stepShareButton}
                    <ShareIcon />
                  </span>
                  {messages.homeScreen.stepShareAfter}
                </li>
                <li>{messages.homeScreen.stepAddItem}</li>
                <li>{messages.homeScreen.stepConfirm}</li>
              </ol>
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
