import { randomUUID } from 'node:crypto';
import { test, expect, signInContextWith } from './support/fixtures';

test('邀請沒登入過的人,說明請對方先登入一次,輸入的 Email 還在', async ({ page, session }) => {
  await signInContextWith(page.context(), session);
  await page.goto('/');
  const response = await page.request.post('/api/v1/cat-care/cats', {
    data: { name: `邀請貓-${randomUUID().slice(0, 8)}` },
  });
  const cat = (await response.json()) as { id: string };
  const email = `nobody-${randomUUID()}@example.com`;

  await page.goto(`/cats/${cat.id}/invite`);
  await page.getByLabel('Email').fill(email);
  await page.getByRole('button', { name: '送出邀請' }).click();

  await expect(
    page.getByText('查無此帳號,請對方先用 Google 登入一次 cat-care,再邀請一次'),
  ).toBeVisible();
  await expect(page.getByLabel('Email')).toHaveValue(email);
});
