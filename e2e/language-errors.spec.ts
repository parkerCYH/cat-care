import { test, expect } from './support/fixtures';
import { createBowel, createCat, createFluid, createVomit, createWeight } from './support/api';
import { expectEnglish } from './support/chinese';

const missing = '00000000-0000-0000-0000-000000000000';
const catApi = '**/api/v1/cat-care/cats/**';

const records = {
  bowel: {
    create: (session: Parameters<typeof createCat>[0], catId: string) => createBowel(session, catId, { isAbnormal: false }),
    deleteTitle: 'Delete this bowel record?',
    showsDeleteError: false,
  },
  vomit: { create: createVomit, deleteTitle: 'Delete this vomiting record?', showsDeleteError: true },
  weight: {
    create: (session: Parameters<typeof createCat>[0], catId: string) => createWeight(session, catId, 4200, 'ok'),
    deleteTitle: 'Delete this weight record?',
    showsDeleteError: true,
  },
  'fluid-injection': {
    create: (session: Parameters<typeof createCat>[0], catId: string) =>
      createFluid(session, catId, { site: 'other', siteOther: 'back', fluidType: 'other', fluidTypeOther: 'saline', volumeMl: 100 }),
    deleteTitle: 'Delete this fluid record?',
    showsDeleteError: true,
  },
};

test.use({ locale: 'en-US' });

for (const [path, marker] of [
  [`/bowel/${missing}`, 'Record not found'],
  [`/bowel/${missing}/edit`, 'Record not found'],
  [`/vomit/${missing}/edit`, 'Vomiting record not found'],
  [`/weight/${missing}`, 'Weight record not found'],
  [`/weight/${missing}/edit`, 'Weight record not found'],
  [`/fluid-injection/${missing}`, 'Fluid record not found'],
  [`/fluid-injection/${missing}/edit`, 'Fluid record not found'],
  [`/bloodwork/${missing}`, 'Bloodwork record not found'],
]) {
  test(`找不到紀錄:${path}`, async ({ signedInPage: page, session, housePlayer }) => {
    await createCat(session, 'Mimi');
    await page.goto(path);
    await expectEnglish(page, marker, housePlayer.name);
  });
}

for (const [kind, record] of Object.entries(records)) {
  test(`刪除確認、刪除失敗、儲存失敗:${kind}`, async ({ signedInPage: page, session, housePlayer }) => {
    const cat = await createCat(session, 'Mimi');
    const { id } = await record.create(session, cat.id);
    await page.route(catApi, (route) =>
      ['DELETE', 'PATCH'].includes(route.request().method()) ? route.fulfill({ status: 500, json: {} }) : route.fallback(),
    );

    await page.goto(`/${kind}/${id}`);
    await page.getByRole('button', { name: 'Delete' }).click();
    await expectEnglish(page, record.deleteTitle, housePlayer.name);
    await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click();
    if (record.showsDeleteError) await expectEnglish(page, 'Could not delete', housePlayer.name);
    else await expect(page.getByRole('dialog')).toBeHidden();

    await page.goto(`/${kind}/${id}/edit`);
    await page.locator('button[type="submit"]').click();
    await expectEnglish(page, 'Could not save', housePlayer.name);
  });
}

test('儲存失敗:貓咪編輯', async ({ signedInPage: page, session, housePlayer }) => {
  const cat = await createCat(session, 'Mimi');
  await page.route(catApi, (route) =>
    route.request().method() === 'PATCH' ? route.fulfill({ status: 500, json: {} }) : route.fallback(),
  );
  await page.goto(`/cats/${cat.id}/edit`);
  await page.locator('button[type="submit"]').click();
  await expectEnglish(page, 'Could not save', housePlayer.name);
});

test('讀取失敗:排便詳情與編輯、單一貓', async ({ signedInPage: page, session, housePlayer }) => {
  const cat = await createCat(session, 'Mimi');
  const { id } = await records.bowel.create(session, cat.id);
  await page.route(catApi, (route) =>
    route.request().method() === 'GET' ? route.fulfill({ status: 500, json: {} }) : route.fallback(),
  );
  for (const [path, marker] of [
    [`/bowel/${id}`, 'Could not load'],
    [`/bowel/${id}/edit`, 'Could not load'],
    [`/cats/${cat.id}/edit`, 'Could not load this cat'],
  ]) {
    await page.goto(path);
    await expectEnglish(page, marker, housePlayer.name);
  }
});
