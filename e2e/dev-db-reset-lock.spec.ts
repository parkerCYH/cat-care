import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { expect, test } from '@playwright/test';

const run = promisify(execFile);

test('e2e 執行中,開發資料庫的一鍵清空會被拒絕', async () => {
  const lockDir = join(tmpdir(), 'parker-api-test-runs');
  expect(existsSync(lockDir)).toBe(true);

  const result = await run('pnpm', ['db:reset'], {
    cwd: '../parker-api',
    env: { ...process.env, HOUSE_PLAYER_SEED_PASSWORD: 'e2e-fake-seed-password' },
  }).then(
    () => ({ refused: false, output: '' }),
    (error: { stderr?: string; stdout?: string }) => ({
      refused: true,
      output: `${error.stdout ?? ''}${error.stderr ?? ''}`,
    }),
  );

  expect(result.refused).toBe(true);
  expect(result.output).toContain('a vitest or e2e run is in progress');
});
