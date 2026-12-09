import { API_BASE_URL } from '@/stores/authStore';
import { HousePlayerLoginForm } from '@/components/HousePlayerLoginForm';



export function Login() {
  return (
    <div className="flex min-h-full flex-col items-center justify-center gap-4 px-6 text-center">
      <p className="text-lg font-semibold text-gray-900">Cat Care</p>
      <a
        href={`${API_BASE_URL}/api/v1/auth/google`}
        className="rounded-full bg-gray-900 px-5 py-3 text-sm font-medium text-white"
      >
        使用 Google 登入
      </a>
      {import.meta.env.DEV && <HousePlayerLoginForm />}
    </div>
  );
}
