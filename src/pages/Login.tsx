import { useMessages } from '@/i18n/language';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMountEffect } from '@/hooks/useMountEffect';
import { startGoogleSignIn } from '@/lib/session';

export function Login() {
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  const messages = useMessages();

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
    <div className="flex min-h-full flex-col items-center justify-center gap-4 px-6 text-center">
      <p className="text-lg font-semibold text-gray-900">Cat Care</p>
      {failed && (
        <p role="alert" className="text-sm font-medium text-red-600">
          {messages.login.unreachable}
        </p>
      )}
      <button
        type="button"
        disabled={pending}
        onClick={signIn}
        className="rounded-full bg-gray-900 px-5 py-3 text-sm font-medium text-white disabled:opacity-50"
      >
        {messages.login.googleSignIn}
      </button>
      <p className="text-center text-xs text-gray-500">
        {messages.privacy.consentPrefix}
        <Link to="/privacy" className="underline">
          {messages.privacy.title}
        </Link>
      </p>
    </div>
  );
}
