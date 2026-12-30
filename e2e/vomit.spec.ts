import { randomUUID } from 'node:crypto';
import type { Page } from '@playwright/test';
import { test, expect } from './support/fixtures';
import { apiRequest, createCat } from './support/api';

async function saveNewVomit(page: Page): Promise<string> {
  const created = page.waitForResponse(
    (response) => response.request().method() === 'POST' && response.url().endsWith('/vomit-records'),
  );
  await page.getByRole('button', { name: '儲存' }).click();
  const { id } = (await (await created).json()) as { id: string };
  await expect(page).toHaveURL(/\/$/);
  return id;
}

test.describe('登入後:嘔吐', () => {
  test('從首頁按鈕新增一筆,詳情頁看到內容', async ({ signedInPage: page, session }) => {
    const tag = randomUUID().slice(0, 8);
    await createCat(session, `嘔吐新增-${tag}`);

    await page.goto('/');
    await page.getByRole('link', { name: '嘔吐', exact: true }).click();
    await expect(page.getByLabel('型態')).toHaveValue('');
    await expect(page.getByLabel('時間')).not.toHaveValue('');
    await page.getByLabel('型態').selectOption({ label: '透明液體或泡沫' });
    await page.getByLabel('時間').fill('2026-03-04T05:06');
    await page.getByLabel('備註').fill(`備註-${tag}`);
    const id = await saveNewVomit(page);

    await page.goto(`/vomit/${id}`);
    await expect(page.getByText('透明液體或泡沫')).toBeVisible();
    await expect(page.getByText('2026/03/04 05:06')).toBeVisible();
    await expect(page.getByText(`備註-${tag}`)).toBeVisible();
  });

  test('其他改成別的型態後說明消失,改時間與備註後詳情更新', async ({
    signedInPage: page,
    session,
  }) => {
    const tag = randomUUID().slice(0, 8);
    await createCat(session, `嘔吐編輯-${tag}`);

    await page.goto('/vomit/new');
    await page.getByLabel('型態').selectOption('other');
    await page.getByPlaceholder('請說明型態').fill(`說明-${tag}`);
    await page.getByLabel('備註').fill(`原備註-${tag}`);
    const id = await saveNewVomit(page);

    await page.goto(`/vomit/${id}`);
    await expect(page.getByText(`說明-${tag}`)).toBeVisible();

    await page.getByRole('link', { name: '編輯' }).click();
    await expect(page.getByPlaceholder('請說明型態')).toHaveValue(`說明-${tag}`);
    await page.getByLabel('型態').selectOption('hairball');
    await expect(page.getByPlaceholder('請說明型態')).toHaveCount(0);
    await page.getByLabel('時間').fill('2026-02-03T04:05');
    await page.getByLabel('備註').fill(`新備註-${tag}`);
    await page.getByRole('button', { name: '儲存' }).click();
    await expect(page).toHaveURL(/\/$/);

    await page.goto(`/vomit/${id}`);
    await expect(page.getByText('毛球')).toBeVisible();
    await expect(page.getByText('2026/02/03 04:05')).toBeVisible();
    await expect(page.getByText(`新備註-${tag}`)).toBeVisible();
    await expect(page.getByText(`說明-${tag}`)).toHaveCount(0);
  });

  test('刪除要先確認,刪掉後回歷史頁且詳情看不到', async ({ signedInPage: page, session }) => {
    const tag = randomUUID().slice(0, 8);
    await createCat(session, `嘔吐刪除-${tag}`);

    await page.goto('/vomit/new');
    await page.getByLabel('型態').selectOption('food');
    await page.getByLabel('備註').fill(`刪除備註-${tag}`);
    const id = await saveNewVomit(page);

    await page.goto(`/vomit/${id}`);
    await page.getByRole('button', { name: '刪除' }).click();
    await expect(page.getByText('刪除這筆嘔吐紀錄?')).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`/vomit/${id}$`));
    await page.getByRole('button', { name: '刪除' }).last().click();
    await expect(page).toHaveURL(/\/history\?type=vomit$/);

    await page.goto(`/vomit/${id}`);
    await expect(page.getByText('找不到這筆嘔吐紀錄')).toBeVisible();
    await expect(page.getByText(`刪除備註-${tag}`)).toHaveCount(0);
  });

  test('390px 寬的三個頁面沒有橫向捲動', async ({ signedInPage: page, session }) => {
    const tag = randomUUID().slice(0, 8);
    const cat = await createCat(session, `嘔吐版面-${tag}`);
    const record = await apiRequest<{ id: string }>(session, 'POST', `/cats/${cat.id}/vomit-records`, {
      vomitType: 'other',
      vomitTypeOther: 'a'.repeat(80),
      notes: 'b'.repeat(80),
    });
    await page.setViewportSize({ width: 390, height: 844 });

    for (const path of ['/vomit/new', `/vomit/${record.id}`, `/vomit/${record.id}/edit`]) {
      await page.goto(path);
      await expect(page.locator('main dl, main form').first()).toBeVisible();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
    }
  });

  test('編輯清空備註後消失,取消刪除後紀錄還在', async ({ signedInPage: page, session }) => {
    const tag = randomUUID().slice(0, 8);
    const cat = await createCat(session, `嘔吐取消-${tag}`);
    const record = await apiRequest<{ id: string }>(session, 'POST', `/cats/${cat.id}/vomit-records`, {
      vomitType: 'liquid',
      notes: `清掉的備註-${tag}`,
    });

    await page.goto(`/vomit/${record.id}/edit`);
    await expect(page.getByLabel('備註')).toHaveValue(`清掉的備註-${tag}`);
    await page.getByLabel('備註').fill('');
    await page.getByRole('button', { name: '儲存' }).click();
    await expect(page).toHaveURL(/\/$/);

    await page.goto(`/vomit/${record.id}`);
    await expect(page.getByText('透明液體或泡沫')).toBeVisible();
    await expect(page.getByRole('term')).toHaveText(['型態', '時間']);

    const deletes: string[] = [];
    page.on('request', (request) => {
      if (request.method() === 'DELETE') deletes.push(request.url());
    });
    await page.getByRole('button', { name: '刪除' }).click();
    await page.getByRole('button', { name: '取消' }).click();
    await expect(page.getByText('刪除這筆嘔吐紀錄?')).toBeHidden();
    await page.reload();
    await expect(page.getByText('透明液體或泡沫')).toBeVisible();
    expect(deletes).toEqual([]);
  });
});
