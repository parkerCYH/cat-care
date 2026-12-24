import { useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useMountEffect } from '@/hooks/useMountEffect';
import { REDIRECT_AFTER_LOGIN_KEY } from '@/routes/ProtectedRoute';
import { SIGNED_OUT_KEY, refreshSession } from '@/lib/session';
import {
  LOGIN_UNREACHABLE_MESSAGE,
  UNKNOWN_LOGIN_ERROR_MESSAGE,
  loginErrorMessage,
} from '@/lib/loginError';

export function AuthCallback() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const error = searchParams.get('error');
  const [sessionFailure, setSessionFailure] = useState<string | null>(null);
  const failure = error ? loginErrorMessage(error) : sessionFailure;

  const started = useRef(false);

  useMountEffect(() => {
    if (error || started.current) return;
    started.current = true;

    refreshSession()
      .then((user) => {
        if (!user) {
          setSessionFailure(UNKNOWN_LOGIN_ERROR_MESSAGE);
          return;
        }
        const signedOut = sessionStorage.getItem(SIGNED_OUT_KEY) !== null;
        const redirectTo = signedOut ? null : sessionStorage.getItem(REDIRECT_AFTER_LOGIN_KEY);
        sessionStorage.removeItem(SIGNED_OUT_KEY);
        sessionStorage.removeItem(REDIRECT_AFTER_LOGIN_KEY);
        navigate(redirectTo || '/', { replace: true });
      })
      .catch(() => setSessionFailure(LOGIN_UNREACHABLE_MESSAGE));
  });

  if (failure) {
    return (
      <div className="flex min-h-full flex-col items-center justify-center gap-3 px-6 text-center">
        <p role="alert" className="text-sm font-medium text-red-600">
          {failure}
        </p>
        <a href="/login" className="text-sm font-medium text-gray-900 underline">
          重新登入
        </a>
      </div>
    );
  }

  return (
    <div className="flex min-h-full items-center justify-center px-6 text-center">
      <p className="text-sm text-gray-500">登入中…</p>
    </div>
  );
}
