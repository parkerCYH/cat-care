import { useMessages } from '@/i18n/language';
import { useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useMountEffect } from '@/hooks/useMountEffect';
import { REDIRECT_AFTER_LOGIN_KEY } from '@/routes/ProtectedRoute';
import { SIGNED_OUT_KEY, refreshSession } from '@/lib/session';
import { loginErrorMessage } from '@/lib/loginError';

export function AuthCallback() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const error = searchParams.get('error');
  const [sessionFailure, setSessionFailure] = useState<'unknownError' | 'unreachable' | null>(null);
  const messages = useMessages();
  const failure = error
    ? loginErrorMessage(error, messages.login)
    : sessionFailure && messages.login[sessionFailure];

  const started = useRef(false);

  useMountEffect(() => {
    if (error || started.current) return;
    started.current = true;

    refreshSession()
      .then((user) => {
        if (!user) {
          setSessionFailure('unknownError');
          return;
        }
        const signedOut = sessionStorage.getItem(SIGNED_OUT_KEY) !== null;
        const redirectTo = signedOut ? null : sessionStorage.getItem(REDIRECT_AFTER_LOGIN_KEY);
        sessionStorage.removeItem(SIGNED_OUT_KEY);
        sessionStorage.removeItem(REDIRECT_AFTER_LOGIN_KEY);
        navigate(redirectTo || '/', { replace: true });
      })
      .catch(() => setSessionFailure('unreachable'));
  });

  if (failure) {
    return (
      <div className="flex min-h-full flex-col items-center justify-center gap-3 px-6 text-center">
        <p role="alert" className="text-sm font-medium text-red-600">
          {failure}
        </p>
        <a href="/login" className="text-sm font-medium text-gray-900 underline">
          {messages.login.signInAgain}
        </a>
      </div>
    );
  }

  return (
    <div className="flex min-h-full items-center justify-center px-6 text-center">
      <p className="text-sm text-gray-500">{messages.login.signingIn}</p>
    </div>
  );
}
