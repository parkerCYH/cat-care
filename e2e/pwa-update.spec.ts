import fs from 'node:fs';
import path from 'node:path';
import { test, expect, signInContextWith } from './support/fixtures';
import { expectEnglish } from './support/chinese';
import { PREVIEW_URL } from './support/local-api';

const SW_PATH = path.resolve(process.cwd(), 'dist-e2e/sw.js');

test.describe.configure({ mode: 'default' });

test.describe('PWA 更新提示英文', () => {
  test.use({ locale: 'en-US' });

  test('更新提示是英文', async ({ page, session, housePlayer }) => {
    const originalSw = fs.readFileSync(SW_PATH, 'utf8');
    try {
      await signInContextWith(page.context(), session);
      await page.goto(`${PREVIEW_URL}/`);
      await expect(page).not.toHaveURL(/\/login/);
      await page.evaluate(async () => {
        await navigator.serviceWorker.ready;
      });
      await page.reload();

      fs.writeFileSync(SW_PATH, `${originalSw}\nself.__e2e_english_version = ${Date.now()};\n`);
      await page.evaluate(async () => {
        const registration = await navigator.serviceWorker.getRegistration();
        await registration?.update();
      });

      await expect(page.getByRole('button', { name: 'Update now' })).toBeVisible({ timeout: 20_000 });
      await expect(page.getByRole('button', { name: 'Later' })).toBeVisible();
      await expectEnglish(page, 'A new version is available', housePlayer.name);
    } finally {
      fs.writeFileSync(SW_PATH, originalSw);
    }
  });
});

test.describe('PWA 更新提示', () => {
  test('preview 版本有新的 service worker 時出現更新提示', async ({ page, session }) => {
    const originalSw = fs.readFileSync(SW_PATH, 'utf8');
    try {
      await signInContextWith(page.context(), session);
      await page.goto(`${PREVIEW_URL}/`);
      await expect(page).not.toHaveURL(/\/login/);

      await page.evaluate(async () => {
        const registration = await navigator.serviceWorker.ready;
        if (!registration.active) throw new Error('service worker 尚未啟用');
      });
      await page.reload();
      expect(await page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);
      await expect(page.getByText('有新版本可以更新')).toHaveCount(0);

      fs.writeFileSync(SW_PATH, `${originalSw}\nself.__e2e_new_version = ${Date.now()};\n`);
      await page.evaluate(async () => {
        const registration = await navigator.serviceWorker.getRegistration();
        await registration?.update();
      });

      await expect(page.getByText('有新版本可以更新')).toBeVisible({ timeout: 20_000 });
      await expect(page.getByRole('button', { name: '立即更新' })).toBeVisible();

      await page.getByRole('button', { name: '稍後' }).click();
      await expect(page.getByText('有新版本可以更新')).toHaveCount(0);

      fs.writeFileSync(SW_PATH, `${originalSw}\nself.__e2e_newer_version = ${Date.now()};\n`);
      await page.evaluate(async () => {
        const registration = await navigator.serviceWorker.getRegistration();
        await registration?.update();
      });
      await expect(page.getByText('有新版本可以更新')).toBeVisible({ timeout: 20_000 });

      const reloaded = page.waitForEvent('load');
      await page.getByRole('button', { name: '立即更新' }).click();
      await reloaded;

      await expect(page.getByRole('button', { name: '開啟選單' })).toBeVisible();
      await expect(page.getByText('有新版本可以更新')).toHaveCount(0);
    } finally {
      fs.writeFileSync(SW_PATH, originalSw);
    }
  });
});
