const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

export function assertLocalApiUrl(apiUrl: string): URL {
  const url = new URL(apiUrl);
  if (!LOCAL_HOSTS.has(url.hostname)) {
    throw new Error(`e2e 只能連本機的 parker-api,收到 ${url.hostname}`);
  }
  return url;
}

export const API_URL = process.env.E2E_API_URL ?? 'http://localhost:3011';
export const WEB_URL = process.env.E2E_WEB_URL ?? 'http://localhost:5273';
export const PREVIEW_URL = process.env.E2E_PREVIEW_URL ?? 'http://localhost:5274';
