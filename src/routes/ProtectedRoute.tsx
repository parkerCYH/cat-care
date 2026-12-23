import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useSession } from '@/lib/session';

export const REDIRECT_AFTER_LOGIN_KEY = 'cat-care:redirect-after-login';

export function ProtectedRoute({ children }: { children: ReactNode }) {
  const { data: user, isError, refetch } = useSession();
  const location = useLocation();

  if (user) return <>{children}</>;

  if (isError) {
    return (
      <div className="flex min-h-full flex-col items-center justify-center gap-3 px-6 text-center">
        <p role="alert" className="text-sm font-medium text-red-600">
          連不上伺服器,請稍後再試
        </p>
        <button
          type="button"
          onClick={() => void refetch()}
          className="text-sm font-medium text-gray-900 underline"
        >
          重試
        </button>
      </div>
    );
  }

  sessionStorage.setItem(REDIRECT_AFTER_LOGIN_KEY, `${location.pathname}${location.search}`);
  return <Navigate to="/login" replace />;
}
