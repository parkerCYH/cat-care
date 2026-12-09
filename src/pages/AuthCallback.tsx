import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuthStore } from '@/stores/authStore';
import { useMountEffect } from '@/hooks/useMountEffect';
import { REDIRECT_AFTER_LOGIN_KEY } from '@/routes/ProtectedRoute';
import { exchangeLoginCode, LoginRequestError } from '@/lib/session';
import { loginErrorMessage } from '@/lib/loginError';

export function AuthCallback() {
  const navigate = useNavigate();
  const login = useAuthStore((state) => state.login);
  const [searchParams] = useSearchParams();
  const code = searchParams.get('code');
  const error = searchParams.get('error');
  const [exchangeFailure, setExchangeFailure] = useState<string | null>(null);
  const failure = error || !code ? loginErrorMessage(error) : exchangeFailure;

  useMountEffect(() => {
    window.history.replaceState(window.history.state, '', window.location.pathname);
    if (!code || error) return;

    exchangeLoginCode(code)
      .then((session) => {
        login(session);
        const redirectTo = sessionStorage.getItem(REDIRECT_AFTER_LOGIN_KEY);
        sessionStorage.removeItem(REDIRECT_AFTER_LOGIN_KEY);
        navigate(redirectTo || '/', { replace: true });
      })
      .catch((caught: unknown) => {
        const failureCode = caught instanceof LoginRequestError ? caught.code : null;
        setExchangeFailure(
          caught instanceof LoginRequestError && caught.status === null
            ? '連不上登入服務,請稍後再試'
            : loginErrorMessage(failureCode),
        );
      });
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
