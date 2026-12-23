import { assertLocalCatCareDatabase } from "./server/shared/local-database-guard.js";
import { acquireTestRunLock } from "./server/shared/test-run-lock.js";

export default function setup() {
  assertLocalCatCareDatabase(process.env.VITEST_DB_URL);
  return acquireTestRunLock();
}
