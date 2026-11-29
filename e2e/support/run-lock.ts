import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const LOCK_DIR = join(tmpdir(), 'parker-api-test-runs');

export function acquireRunLock(): () => void {
  mkdirSync(LOCK_DIR, { recursive: true });
  const lockFile = join(LOCK_DIR, String(process.pid));
  writeFileSync(lockFile, String(Date.now()));
  return () => rmSync(lockFile, { force: true });
}
