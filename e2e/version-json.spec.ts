import { execSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { expect, test } from '@playwright/test';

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

function build(command: string, commitSha?: string) {
  const env: NodeJS.ProcessEnv = { ...process.env };
  delete env.VERCEL_GIT_COMMIT_SHA;
  delete env.FORCE_COLOR;
  if (commitSha !== undefined) env.VERCEL_GIT_COMMIT_SHA = commitSha;
  execSync(command, { cwd: project, env, stdio: 'pipe' });
}

function readVersion(outDir: string): unknown {
  return JSON.parse(fs.readFileSync(path.join(project, outDir, 'version.json'), 'utf8'));
}

test.describe('build 的 version.json', () => {
  test.describe.configure({ mode: 'serial', timeout: 180_000 });

  test.beforeEach(() => {
    project = fs.mkdtempSync(path.join(os.tmpdir(), 'cat-care-build-'));
    for (const input of BUILD_INPUTS) {
      fs.cpSync(path.resolve(process.cwd(), input), path.join(project, input), { recursive: true });
    }
    fs.symlinkSync(path.resolve(process.cwd(), 'node_modules'), path.join(project, 'node_modules'), 'dir');
  });

  test.afterEach(() => {
    fs.rmSync(project, { recursive: true, force: true });
  });

  test('沒有 dist/ 時 build 到 dist-e2e/,version.json 跟著輸出且不產生 dist/', () => {
    build('npx vite build --outDir dist-e2e --emptyOutDir');

    expect(readVersion('dist-e2e')).toEqual({ commit: null });
    expect(fs.existsSync(path.join(project, 'dist'))).toBe(false);
  });

  test('預設 build 帶 VERCEL_GIT_COMMIT_SHA 時寫進 dist/version.json', () => {
    build('npm run build', 'abc123');

    expect(readVersion('dist')).toEqual({ commit: 'abc123' });
  });

  test('預設 build 沒帶 VERCEL_GIT_COMMIT_SHA 時 commit 是 null', () => {
    build('npm run build');

    expect(readVersion('dist')).toEqual({ commit: null });
  });
});
