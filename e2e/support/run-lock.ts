import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export const LOCK_DIR = join(tmpdir(), 'parker-api-test-runs');

export function acquireRunLock(): () => void {
  mkdirSync(LOCK_DIR, { recursive: true });
  const lockFile = join(LOCK_DIR, String(process.pid));
  writeFileSync(lockFile, String(Date.now()));
  return () => rmSync(lockFile, { force: true });
}

function processAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

export function assertRunLockHeld(ownerPid: number, lockDir: string = LOCK_DIR): void {
  if (!existsSync(join(lockDir, String(ownerPid)))) {
    throw new Error(`這次 e2e 的鎖檔不存在(PID ${ownerPid}),不呼叫一鍵清空`);
  }
  if (!readdirSync(lockDir).includes(String(ownerPid))) {
    throw new Error(`鎖資料夾裡沒有這次 e2e 的鎖檔(PID ${ownerPid}),不呼叫一鍵清空`);
  }
  if (!processAlive(ownerPid)) {
    throw new Error(`鎖檔的 PID ${ownerPid} 已不在執行,不呼叫一鍵清空`);
  }
}
