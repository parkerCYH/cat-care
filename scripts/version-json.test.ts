import { exec } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';

const BUILD_INPUTS = [
  'index.html',
  'package.json',
  'vite.config.ts',
  'orval.config.ts',
  'playwright.config.ts',
  'postcss.config.js',
  'tailwind.config.js',
  'tsconfig.json',
  'tsconfig.app.json',
  'tsconfig.node.json',
  'tsconfig.server.json',
  'drizzle.config.ts',
  'vitest.api.config.ts',
  'vitest.full-login.config.ts',
  'vitest.global-setup.ts',
  'api',
  'server',
  'tests',
  'drizzle',
  'scripts',
  'public',
  'src',
  'mockup',
  'e2e',
];

let project: string;

const run = promisify(exec);

async function build(command: string, commitSha?: string) {
  const env: NodeJS.ProcessEnv = { ...process.env };
  delete env.VERCEL_GIT_COMMIT_SHA;
  delete env.FORCE_COLOR;
  delete env.NODE_ENV;
  for (const key of Object.keys(env)) if (key.startsWith('VITEST')) delete env[key];
  if (commitSha !== undefined) env.VERCEL_GIT_COMMIT_SHA = commitSha;
  await run(command, { cwd: project, env, maxBuffer: 20 * 1024 * 1024 });
}

function readVersion(outDir: string): unknown {
  return JSON.parse(fs.readFileSync(path.join(project, outDir, 'version.json'), 'utf8'));
}

describe('build 的 version.json', { timeout: 180_000 }, () => {
  beforeEach(() => {
    project = fs.mkdtempSync(path.join(os.tmpdir(), 'cat-care-build-'));
    for (const input of BUILD_INPUTS) {
      fs.cpSync(path.resolve(process.cwd(), input), path.join(project, input), { recursive: true });
    }
    fs.symlinkSync(path.resolve(process.cwd(), 'node_modules'), path.join(project, 'node_modules'), 'dir');
  });

  afterEach(() => {
    fs.rmSync(project, { recursive: true, force: true });
  });

  test('沒有 dist/ 時 build 到 dist-e2e/,version.json 跟著輸出且不產生 dist/', async () => {
    await build('npx vite build --outDir dist-e2e --emptyOutDir');

    expect(readVersion('dist-e2e')).toEqual({ commit: null });
    expect(fs.existsSync(path.join(project, 'dist'))).toBe(false);
  });

  test('預設 build 帶 VERCEL_GIT_COMMIT_SHA 時寫進 dist/version.json', async () => {
    await build('npm run build', 'abc123');

    expect(readVersion('dist')).toEqual({ commit: 'abc123' });
  });

  test('預設 build 沒帶 VERCEL_GIT_COMMIT_SHA 時 commit 是 null', async () => {
    await build('npm run build');

    expect(readVersion('dist')).toEqual({ commit: null });
  });
});
