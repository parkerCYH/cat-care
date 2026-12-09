import axios, {
  type AxiosError,
  type AxiosRequestConfig,
  type AxiosResponse,
  type InternalAxiosRequestConfig,
} from 'axios';
import { API_BASE_URL, useAuthStore } from '@/stores/authStore';
import { clearSession } from '@/lib/session';

export const AXIOS_INSTANCE = axios.create({ baseURL: API_BASE_URL });

AXIOS_INSTANCE.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const { sessionToken } = useAuthStore.getState();
  if (sessionToken) {
    config.headers.set('Authorization', `Bearer ${sessionToken}`);
  }
  return config;
});

AXIOS_INSTANCE.interceptors.response.use(
  (response) => response,
  (error: AxiosError) => {
    if (error.response?.status === 401) {
      clearSession();
    }
    return Promise.reject(error);
  },
);

/** orval `client: 'react-query'` mutator — see orval.config.ts */
export const customInstance = <T,>(config: AxiosRequestConfig): Promise<T> => {
  const source = axios.CancelToken.source();
  const promise = AXIOS_INSTANCE({ ...config, cancelToken: source.token }).then(
    (response: AxiosResponse<T>) => response.data,
  );

  // @ts-expect-error orval's cancellation contract expects a `.cancel()` on the promise
  promise.cancel = () => {
    source.cancel('Query was cancelled');
  };

  return promise;
};

export default customInstance;

export type ErrorType<Error> = AxiosError<Error>;
