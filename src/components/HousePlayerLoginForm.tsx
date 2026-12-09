import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '@/stores/authStore';
import { loginHousePlayer, LoginRequestError } from '@/lib/session';
import { housePlayerLoginErrorMessage } from '@/lib/loginError';
import { REDIRECT_AFTER_LOGIN_KEY } from '@/routes/ProtectedRoute';

export function HousePlayerLoginForm() {
  const navigate = useNavigate();
  const login = useAuthStore((state) => state.login);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setSubmitting(true);
    setError(null);
    try {
      const session = await loginHousePlayer(String(form.get('email')), String(form.get('password')));
      login(session);
      const redirectTo = sessionStorage.getItem(REDIRECT_AFTER_LOGIN_KEY);
      sessionStorage.removeItem(REDIRECT_AFTER_LOGIN_KEY);
      navigate(redirectTo || '/', { replace: true });
    } catch (caught) {
      setError(housePlayerLoginErrorMessage(caught instanceof LoginRequestError ? caught.status : null));
      setSubmitting(false);
    }
  }

  return (
    <div className="flex w-full max-w-xs flex-col gap-3">
      <div className="flex items-center gap-3 text-xs text-gray-500">
        <span data-testid="dev-divider-line" className="h-px flex-1 bg-gray-300" />
        <span>開發環境</span>
        <span data-testid="dev-divider-line" className="h-px flex-1 bg-gray-300" />
      </div>
      <form
        onSubmit={handleSubmit}
        aria-label="House Player 登入"
        className="flex flex-col gap-2 rounded-2xl border-[1.5px] border-dashed border-[#EF9F27] p-4 text-left"
      >
        <input
          name="email"
          type="text"
          aria-label="帳號"
          placeholder="帳號"
          required
          className="rounded-full border border-gray-300 px-4 py-2 text-sm"
        />
        <input
          name="password"
          type="password"
          aria-label="密碼"
          placeholder="密碼"
          required
          className="rounded-full border border-gray-300 px-4 py-2 text-sm"
        />
        {error && (
          <p role="alert" className="text-sm text-red-600">
            {error}
          </p>
        )}
        <button
          type="submit"
          disabled={submitting}
          className="rounded-full border-[1.5px] border-dashed border-[#EF9F27] px-5 py-2 text-sm font-medium text-[#854F0B] disabled:opacity-50"
        >
          測試身份登入
        </button>
      </form>
    </div>
  );
}
