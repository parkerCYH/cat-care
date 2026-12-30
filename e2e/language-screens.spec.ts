import { test, expect } from './support/fixtures';
import { createCat, createFluid, createWeight } from './support/api';
import { switchToEnglish } from './support/language';

test.describe('瀏覽器是中文、App 選英文', () => {
  test('邀請頁 email 格式錯誤顯示英文訊息', async ({ signedInPage: page, session }) => {
    const cat = await createCat(session, 'Mimi');
    await page.goto('/');
    await switchToEnglish(page);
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
    await switchToEnglish(page);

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
      await expect(page.getByText('Weight can have at most two decimal places')).toBeVisible();
      await expect(page).toHaveURL(new RegExp(`${path}$`));
    }
  });
});
