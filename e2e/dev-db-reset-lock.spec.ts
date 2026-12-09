import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { expect, test } from '@playwright/test';
import { assertRunLockHeld } from './support/run-lock';

const run = promisify(execFile);

test('e2e 執行中,開發資料庫的一鍵清空會被拒絕', async () => {
  assertRunLockHeld(process.ppid);

  const result = await run('pnpm', ['db:reset'], {
    cwd: '../parker-api',
    env: {
      ...process.env,
      HOUSE_PLAYER_SEED_PASSWORD: 'e2e-fake-seed-password',
      BETTER_AUTH_SECRET: 'e2e-fake-better-auth-secret-not-real-0000',
      BETTER_AUTH_URL: 'http://localhost:3011',
    },
  }).then(
    () => ({ refused: false, output: '' }),
    (error: { stderr?: string; stdout?: string }) => ({
      refused: true,
      output: `${error.stdout ?? ''}${error.stderr ?? ''}`,
    }),
  );

  expect(result.refused).toBe(true);
  expect(result.output).toContain('a test run is in progress');
});
