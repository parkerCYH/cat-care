import { test, expect } from './support/fixtures';
import { createBloodwork, createCat, createFluid, createVomit, createWeight } from './support/api';
import { expectEnglish } from './support/chinese';

test.describe('英文畫面:沒登入', () => {
  test.use({ locale: 'en-US' });

  test('登入頁與登入回呼', async ({ page }) => {
    await page.goto('/login');
    await expectEnglish(page, 'Sign in with Google');

    await page.route('**/auth/sign-in/**', (route) => route.abort());
    await page.getByRole('button', { name: 'Sign in with Google' }).click();
    await expectEnglish(page, 'Cannot reach the sign-in service');

    await page.goto('/login/callback?error=access_denied');
    await expectEnglish(page, 'You cancelled Google sign-in');

    await page.goto('/login/callback');
    await expectEnglish(page, 'Sign-in failed');
  });
});

test.describe('英文畫面:紀錄與聊天', () => {
  test.use({ locale: 'en-US' });

  test('嘔吐詳情、刪除對話框、刪除失敗與編輯', async ({ signedInPage: page, session, housePlayer }) => {
    const cat = await createCat(session, 'Mimi');
    const vomit = await createVomit(session, cat.id);
    await page.goto(`/vomit/${vomit.id}`);
    await expectEnglish(page, 'Hairball', housePlayer.name);

    await page.route('**/vomit-records/*', (route) =>
      route.request().method() === 'DELETE' ? route.fulfill({ status: 500, json: {} }) : route.fallback(),
    );
    await page.getByRole('button', { name: 'Delete' }).click();
    await expectEnglish(page, 'Delete this vomiting record?', housePlayer.name);
    await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click();
    await expectEnglish(page, 'Could not delete', housePlayer.name);

    await page.goto(`/vomit/${vomit.id}/edit`);
    await expectEnglish(page, 'Edit vomiting record', housePlayer.name);

    await page.goto('/vomit/00000000-0000-0000-0000-000000000000');
    await expectEnglish(page, 'Vomiting record not found', housePlayer.name);
  });

  test('驗血詳情與健康建議結果', async ({ signedInPage: page, session, housePlayer }) => {
    const cat = await createCat(session, 'Mimi');
    const record = await createBloodwork(session, cat.id);
    await page.goto(`/bloodwork/${record.id}`);
    await expectEnglish(page, 'AI health advice', housePlayer.name);

    await page.getByRole('button', { name: 'Get advice' }).click();
    await expectEnglish(page, 'Abnormal findings', housePlayer.name);
    await expect(page.getByText('[ai double] fixed abnormal finding')).toBeVisible();

    await page.goto('/bloodwork/health-advice');
    await page.evaluate(() => window.history.replaceState(null, ''));
    await page.reload();
    await expectEnglish(page, 'No bloodwork records selected', housePlayer.name);
  });

  test('聊天對話與聊天錯誤', async ({ signedInPage: page, session, housePlayer }) => {
    await createCat(session, 'Mimi');
    await page.goto('/chat');
    await page.getByRole('button', { name: 'New conversation' }).click();
    await page.getByPlaceholder('Type a message…').fill('hello');
    await page.getByRole('button', { name: 'Send' }).click();
    await expect(page.getByText('fixed chat reply')).toBeVisible();
    await expectEnglish(page, 'Chat with AI', housePlayer.name);
    const conversationUrl = page.url();

    await page.route('**/conversations/*/messages', (route) =>
      route.request().method() === 'POST' ? route.fulfill({ status: 502, json: {} }) : route.fallback(),
    );
    await page.getByPlaceholder('Type a message…').fill('again');
    await page.getByRole('button', { name: 'Send' }).click();
    await expectEnglish(page, 'AI is unavailable right now', housePlayer.name);

    await page.goto(conversationUrl.replace(/[^/]+$/, '00000000-0000-0000-0000-000000000000'));
    await expectEnglish(page, 'Conversation not found', housePlayer.name);
  });
});

test.describe('英文畫面:錯誤狀態與對話框', () => {
  test.use({ locale: 'en-US' });

  test('各頁讀取失敗', async ({ signedInPage: page, session, housePlayer }) => {
    test.setTimeout(180_000);
    const cat = await createCat(session, 'Mimi');
    const failGet = (pattern: string) =>
      page.route(pattern, (route) =>
        route.request().method() === 'GET' ? route.fulfill({ status: 500, json: {} }) : route.fallback(),
      );

    await failGet('**/api/v1/cat-care/cats/*/**');
    for (const [path, marker] of [
      ['/', 'Could not load'],
      ['/history', 'Could not load'],
      ['/chat', 'Could not load'],
      ['/bloodwork/table', 'Retry'],
      [`/cats/${cat.id}`, 'Could not load members'],
      [`/cats/${cat.id}/transfer-chip`, 'Could not load members'],
    ]) {
      await page.goto(path);
      await expectEnglish(page, marker, housePlayer.name);
    }

    await failGet('**/api/v1/cat-care/cats');
    await page.goto('/cats');
    await expectEnglish(page, 'Could not load your cats', housePlayer.name);
  });

  test('儲存失敗、放棄填寫、刪貓、退出共同照顧與登出失敗', async ({ signedInPage: page, session, housePlayer }) => {
    const cat = await createCat(session, 'Mimi');
    await page.route('**/api/v1/cat-care/cats', (route) =>
      route.request().method() === 'POST' ? route.fulfill({ status: 500, json: {} }) : route.fallback(),
    );
    await page.goto('/cats/new');
    await page.getByLabel('Name').fill('Nana');
    await page.getByRole('button', { name: 'Add', exact: true }).click();
    await expectEnglish(page, 'Could not add the cat', housePlayer.name);

    await page.goto('/');
    await page.getByRole('link', { name: 'Weight' }).click();
    await page.getByLabel('Weight (kg)').fill('4.2');
    await page.goBack();
    await expectEnglish(page, 'Discard this record?', housePlayer.name);

    await page.goto(`/cats/${cat.id}`);
    await page.getByRole('button', { name: 'Delete this cat' }).click();
    await expectEnglish(page, 'It will disappear from your list', housePlayer.name);
    await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click();

    await page.getByRole('button', { name: 'Leave' }).click();
    await expectEnglish(page, 'Leave shared care for this cat?', housePlayer.name);
    await page.getByRole('dialog').getByRole('button', { name: 'Leave' }).click();
    await expectEnglish(page, 'You are the', housePlayer.name);

    await page.route('**/auth/sign-out', (route) => route.fulfill({ status: 500, json: {} }));
    await page.goto('/');
    const alert = page.waitForEvent('dialog');
    await page.getByRole('button', { name: 'Open menu' }).click();
    await page.getByRole('button', { name: 'Sign out' }).click();
    const dialog = await alert;
    expect(dialog.message()).toBe('Sign-out failed. Please try again.');
    await dialog.dismiss();
  });
});

test.describe('瀏覽器是中文、App 選英文', () => {
  test('邀請頁 email 格式錯誤顯示英文訊息', async ({ signedInPage: page, session }) => {
    const cat = await createCat(session, 'Mimi');
    await page.goto('/');
    await page.getByRole('button', { name: '開啟選單' }).click();
    await page.getByRole('button', { name: '系統設定' }).click();
    await page.getByRole('button', { name: 'English' }).click();
    await page.goto(`/cats/${cat.id}/invite`);
    await page.getByLabel('Email').fill('not-an-email');
    await page.getByRole('button', { name: 'Send invite' }).click();
    await expect(page.getByText('Enter a valid email address')).toBeVisible();
  });

  test('數字欄位填錯不跳瀏覽器內建提示', async ({ signedInPage: page, session }) => {
    const cat = await createCat(session, 'Mimi');
    const fluid = await createFluid(session, cat.id, { site: 'other', siteOther: 'back', fluidType: 'other', fluidTypeOther: 'saline', volumeMl: 100 });
    const weight = await createWeight(session, cat.id, 4200, 'ok');
    await page.goto('/');
    await page.getByRole('button', { name: '開啟選單' }).click();
    await page.getByRole('button', { name: '系統設定' }).click();
    await page.getByRole('button', { name: 'English' }).click();

    for (const path of ['/fluid-injection/new', `/fluid-injection/${fluid.id}/edit`]) {
      await page.goto(path);
      await page.locator('input[type="number"]').fill('1.5');
      await page.locator('button[type="submit"]').click();
      await expect(page.getByText('Volume must be a whole number')).toBeVisible();
    }

    for (const path of ['/weight/new', `/weight/${weight.id}/edit`]) {
      await page.goto(path);
      await page.locator('input[type="number"]').fill('4.255');
      await page.locator('button[type="submit"]').click();
      await expect(page).not.toHaveURL(new RegExp(`${path}$`));
    }
  });
});
