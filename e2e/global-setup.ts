import { API_URL, assertLocalApiUrl } from './support/local-api';
import { acquireRunLock } from './support/run-lock';

export default function globalSetup() {
  assertLocalApiUrl(API_URL);
  return acquireRunLock();
}
