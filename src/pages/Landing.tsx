import { useState } from 'react';
import { AddToHomeScreen } from '@/components/AddToHomeScreen';
import { useMountEffect } from '@/hooks/useMountEffect';
import { useChooseLanguage, useLanguage, useMessages } from '@/i18n/language';
import { GUEST_BASE_PATH } from '@/lib/guestMode';
import { startGoogleSignIn } from '@/lib/session';
import homeZh from '@/assets/landing/home-zh.jpg';
import homeEn from '@/assets/landing/home-en.jpg';
import chartZh from '@/assets/landing/chart-zh.jpg';
import chartEn from '@/assets/landing/chart-en.jpg';
import bloodworkZh from '@/assets/landing/bloodwork-zh.jpg';
import bloodworkEn from '@/assets/landing/bloodwork-en.jpg';

const SHOTS = {
  home: { zh: homeZh, en: homeEn },
  chart: { zh: chartZh, en: chartEn },
  bloodwork: { zh: bloodworkZh, en: bloodworkEn },
};
const SHOT_KEYS = ['home', 'chart', 'bloodwork'] as const;

function LanguageToggle() {
  const language = useLanguage();
  const chooseLanguage = useChooseLanguage();

  return (
    <div className="flex justify-end gap-1">
      {(['zh', 'en'] as const).map((option) => (
        <button
          key={option}
          type="button"
          aria-pressed={language === option}
          onClick={() => chooseLanguage(option)}
          className={`rounded-full px-3 py-1 text-xs font-medium ${language === option ? 'bg-gray-900 text-white' : 'text-gray-600'}`}
        >
          {option === 'zh' ? '中文' : 'English'}
        </button>
      ))}
    </div>
  );
}

function EntryButtons() {
  const messages = useMessages();
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);

  useMountEffect(() => {
    const releaseAfterBackForwardRestore = (event: PageTransitionEvent) => {
      if (event.persisted) setPending(false);
    };
    window.addEventListener('pageshow', releaseAfterBackForwardRestore);
    return () => window.removeEventListener('pageshow', releaseAfterBackForwardRestore);
  });

  const signIn = () => {
    setPending(true);
    setFailed(false);
    startGoogleSignIn().catch(() => {
      setPending(false);
      setFailed(true);
    });
  };

  return (
    <div className="flex flex-col gap-2">
      {failed && (
        <p role="alert" className="text-center text-sm font-medium text-red-600">
          {messages.login.unreachable}
        </p>
      )}
      <a href={GUEST_BASE_PATH} className="rounded-full bg-gray-900 px-5 py-3 text-center text-sm font-medium text-white">
        {messages.landing.tryDemo}
      </a>
      <button
        type="button"
        disabled={pending}
        onClick={signIn}
        className="rounded-full border border-gray-300 bg-white px-5 py-3 text-sm font-medium text-gray-900 disabled:opacity-50"
      >
        {messages.login.googleSignIn}
      </button>
    </div>
  );
}

export function Landing() {
  const language = useLanguage();
  const messages = useMessages();
  const [selected, setSelected] = useState<(typeof SHOT_KEYS)[number]>('home');

  return (
    <div className="flex h-full flex-col">
      <main className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
        <div className="mx-auto flex max-w-sm flex-col gap-4 text-center">
          <LanguageToggle />
          <h1 className="text-balance text-xl font-bold text-gray-900">{messages.landing.tagline}</h1>
          <p className="text-sm text-gray-600">{messages.landing.problem}</p>
          <div className="flex justify-center gap-2">
            {SHOT_KEYS.map((key) => (
              <button
                key={key}
                type="button"
                aria-pressed={selected === key}
                onClick={() => setSelected(key)}
                className={`rounded-full border px-3 py-1 text-xs font-medium ${selected === key ? 'border-gray-900 text-gray-900' : 'border-gray-200 text-gray-500'}`}
              >
                {messages.landing.shots[key].title}
              </button>
            ))}
          </div>
          <p className="text-sm text-gray-600">{messages.landing.shots[selected].body}</p>
          <img src={SHOTS[selected][language]} alt={messages.landing.shots[selected].title} className="mx-auto w-64 rounded-2xl border border-gray-200 shadow-sm" />
          <p className="text-xs text-gray-500">
            {messages.landing.aiNote} {messages.landing.screenshots}
          </p>
        </div>
      </main>
      <footer className="border-t border-gray-200 px-5 py-3">
        <div className="mx-auto flex max-w-sm flex-col gap-2">
          <EntryButtons />
          <AddToHomeScreen />
        </div>
      </footer>
    </div>
  );
}
