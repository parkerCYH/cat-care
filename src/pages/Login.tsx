import { useState } from 'react';
import { useMountEffect } from '@/hooks/useMountEffect';
import { startGoogleSignIn } from '@/lib/session';
import { LOGIN_UNREACHABLE_MESSAGE } from '@/lib/loginError';

export function Login() {
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  useMountEffect(() => {
    const releaseAfterBackForwardRestore = (event: PageTransitionEvent) => {
      if (event.persisted) setPending(false);
    };
    window.addEventListener('pageshow', releaseAfterBackForwardRestore);
    return () => window.removeEventListener('pageshow', releaseAfterBackForwardRestore);
  });

  const signIn = () => {
    setPending(true);
    setFailure(null);
    startGoogleSignIn().catch(() => {
      setPending(false);
      setFailure(LOGIN_UNREACHABLE_MESSAGE);
    });
  };

  return (
    <div className="flex min-h-full flex-col items-center justify-center gap-4 px-6 text-center">
      <p className="text-lg font-semibold text-gray-900">Cat Care</p>
      {failure && (
        <p role="alert" className="text-sm font-medium text-red-600">
          {failure}
        </p>
      )}
      <button
        type="button"
        disabled={pending}
        onClick={signIn}
        className="rounded-full bg-gray-900 px-5 py-3 text-sm font-medium text-white disabled:opacity-50"
      >
        使用 Google 登入
      </button>
    </div>
  );
}
