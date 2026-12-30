import { randomUUID } from 'node:crypto';
import { test, expect } from './support/fixtures';
import { createCat, createWeight } from './support/api';
import { openBuiltApp } from './support/built-app';

test.describe('登入後:切換貓咪與體重', () => {
  test('切換貓咪後,體重紀錄頁換成那隻貓的紀錄', async ({ signedInPage: page, session }) => {
    const tag = randomUUID().slice(0, 8);
    const first = await createCat(session, `切換甲-${tag}`);
    const second = await createCat(session, `切換乙-${tag}`);
    await createWeight(session, first.id, 4100, `甲的備註-${tag}`);
    await createWeight(session, second.id, 5200, `乙的備註-${tag}`);

    await page.goto('/history?type=weight');
    await page.getByLabel('切換貓咪').selectOption({ label: first.name });
    await expect(page.getByText('4.1')).toBeVisible();
    await expect(page.getByText('5.2')).toHaveCount(0);

    await page.getByLabel('切換貓咪').selectOption({ label: second.name });
    await expect(page.getByText('5.2')).toBeVisible();
    await expect(page.getByText('4.1')).toHaveCount(0);
  });

  test('體重新增存檔後出現在表格', async ({ signedInPage: page, session }) => {
    const tag = randomUUID().slice(0, 8);
    await createCat(session, `體重新增-${tag}`);

    await page.goto('/weight/new');
    await page.getByLabel('體重 (kg)').fill('4.37');
    await page.getByLabel('備註').fill(`新增備註-${tag}`);
    const saved = page.waitForResponse(
      (response) => response.request().method() === 'POST' && response.url().includes('/weight'),
    );
    await page.getByRole('button', { name: '儲存' }).click();
    expect((await saved).ok()).toBe(true);

    await page.goto('/history?type=weight');
    await expect(page.getByText('4.37')).toBeVisible();
  });

  test('新增體重頁游標在體重欄,按瀏覽器返回會跳確認框,取消後留在原頁且內容還在', async ({ signedInPage: page, session }) => {
    await createCat(session, `返回確認-${randomUUID().slice(0, 8)}`);

    await page.goto('/history?type=weight');
    await page.goto('/weight/new');
    await expect(page.getByLabel('體重 (kg)')).toBeFocused();
    await page.getByLabel('體重 (kg)').fill('4.37');
    await page.getByLabel('備註').fill('half done');

    await page.goBack();
    const dialog = page.locator('dialog[open]');
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: '繼續填寫' }).click();
    await expect(page.locator('dialog[open]')).toHaveCount(0);
    await expect(page).toHaveURL(/\/weight\/new/);
    await expect(page.getByLabel('體重 (kg)')).toHaveValue('4.37');
    await expect(page.getByLabel('備註')).toHaveValue('half done');
  });

  test('新增體重頁填到一半按瀏覽器返回,確認離開後回到上一頁', async ({ signedInPage: page, session }) => {
    await createCat(session, `返回離開-${randomUUID().slice(0, 8)}`);

    await openBuiltApp(page, '/history?type=weight');
    await openBuiltApp(page, '/weight/new');
    await expect(page.getByLabel('體重 (kg)')).toBeFocused();
    await page.getByLabel('體重 (kg)').fill('4.37');

    await page.goBack();
    await page.locator('dialog[open]').getByRole('button', { name: '離開'  }).click();
    await expect(page).toHaveURL(/\/history\?type=weight/);
  });

  test('體重編輯帶入原值並可存檔', async ({ signedInPage: page, session }) => {
    const tag = randomUUID().slice(0, 8);
    const cat = await createCat(session, `體重編輯-${tag}`);
    const record = await createWeight(session, cat.id, 3900, `原備註-${tag}`);

    await page.goto(`/weight/${record.id}/edit`);
    await expect(page.locator('#weightKg')).toHaveValue('3.9');
    await expect(page.locator('#notes')).toHaveValue(`原備註-${tag}`);
    await expect(page.locator('#method')).toHaveValue('catScale');

    await page.locator('#weightKg').fill('4.25');
    await page.getByRole('button', { name: '儲存' }).click();
    await expect(page).toHaveURL(new RegExp(`/weight/${record.id}$`));
    await expect(page.getByText('4.25')).toBeVisible();
  });
});
