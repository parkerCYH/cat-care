import { AppLoadingScreen } from '@/components/AppLoadingScreen';
import { useMessages } from '@/i18n/language';
import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useSession, wasSignedIn } from '@/lib/session';
import { Landing } from '@/pages/Landing';

export const REDIRECT_AFTER_LOGIN_KEY = 'cat-care:redirect-after-login';

export function ProtectedRoute({ children }: { children: ReactNode }) {
  const { data: user, isError, isPending, refetch } = useSession();
  const location = useLocation();
  const messages = useMessages();

  if (user) return <>{children}</>;

  if (isPending) {
    return <AppLoadingScreen progress={0} stageText={messages.appReady.checkingSession} />;
  }

  if (isError) {
    return (
      <div className="flex min-h-full flex-col items-center justify-center gap-3 px-6 text-center">
        <p role="alert" className="text-sm font-medium text-red-600">
          {messages.login.serverUnreachable}
        </p>
        <button
          type="button"
          onClick={() => void refetch()}
          className="text-sm font-medium text-gray-900 underline"
        >
          {messages.retry.retry}
        </button>
      </div>
    );
  }

  if (location.pathname === '/' && !wasSignedIn()) return <Landing />;

  sessionStorage.setItem(REDIRECT_AFTER_LOGIN_KEY, `${location.pathname}${location.search}`);
  return <Navigate to="/login" replace />;
}
