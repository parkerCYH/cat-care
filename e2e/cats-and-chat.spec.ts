import { randomUUID } from 'node:crypto';
import { test, expect } from './support/fixtures';
import { apiRequest, createCat } from './support/api';

test.describe('登入後:貓咪編輯與聊天', () => {
  test('貓咪編輯帶入原值並可存檔', async ({ signedInPage: page, session }) => {
    const tag = randomUUID().slice(0, 8);
    const cat = await createCat(session, `貓編輯-${tag}`);
    await apiRequest(session, 'PATCH', `/cats/${cat.id}`, {
      birthdate: '2020-03-15',
      notes: `原備註-${tag}`,
    });

    await page.goto(`/cats/${cat.id}/edit`);
    await expect(page.locator('#name')).toHaveValue(`貓編輯-${tag}`);
    await expect(page.locator('#birthdate')).toHaveValue('2020-03-15');
    await expect(page.locator('#notes')).toHaveValue(`原備註-${tag}`);

    await page.locator('#name').fill(`貓改名-${tag}`);
    await page.getByRole('button', { name: '儲存' }).click();
    await expect(page).toHaveURL(new RegExp(`/cats/${cat.id}$`));
    await expect(page.getByText(`貓改名-${tag}`).first()).toBeVisible();
  });

  test('聊天送出訊息後收到替身的固定回覆', async ({ signedInPage: page, session }) => {
    const tag = randomUUID().slice(0, 8);
    await createCat(session, `聊天-${tag}`);

    await page.goto('/chat');
    await page.getByRole('button', { name: '新建對話' }).click();
    await expect(page).toHaveURL(/\/chat\/[^/]+\/[^/]+$/);
    await page.getByPlaceholder('輸入訊息…').fill(`你好-${tag}`);
    await page.getByRole('button', { name: '送出' }).click();

    await expect(page.getByText(`你好-${tag}`)).toBeVisible();
    await expect(
      page.getByText('[eve double] fixed chat reply for local testing.'),
    ).toBeVisible();
  });

  test('重新整理後還原既有對話的歷史訊息', async ({ signedInPage: page, session }) => {
    const tag = randomUUID().slice(0, 8);
    await createCat(session, `聊天歷史-${tag}`);

    await page.goto('/chat');
    await page.getByRole('button', { name: '新建對話' }).click();
    await expect(page).toHaveURL(/\/chat\/[^/]+\/[^/]+$/);
    await page.getByPlaceholder('輸入訊息…').fill(`歷史-${tag}`);
    await page.getByRole('button', { name: '送出' }).click();
    await expect(
      page.getByText('[eve double] fixed chat reply for local testing.'),
    ).toBeVisible();

    await page.reload();
    await expect(page.getByText(`歷史-${tag}`, { exact: true })).toBeVisible();
    await expect(
      page.getByText('[eve double] fixed chat reply for local testing.'),
    ).toBeVisible();
    await page.getByPlaceholder('輸入訊息…').fill(`續聊-${tag}`);
    await page.getByRole('button', { name: '送出' }).click();
    await expect(page.getByText(`續聊-${tag}`, { exact: true })).toBeVisible();
    await expect(page.getByText(`歷史-${tag}`, { exact: true })).toBeVisible();
  });
});
