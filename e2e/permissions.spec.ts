import { randomUUID } from 'node:crypto';
import { test, expect, signInContextWith } from './support/fixtures';
import type { HousePlayer } from './support/fixtures';
import { apiRequest, createCat, createWeight } from './support/api';

interface Member {
  id: string;
  email: string;
}

async function secondMember(
  createPlayer: () => Promise<HousePlayer>,
  session: Parameters<typeof createCat>[0],
  catId: string,
) {
  const other = await createPlayer();
  const otherSession = { cookie: other.cookie, playerId: other.playerId };
  await apiRequest(session, 'POST', `/cats/${catId}/players`, { email: other.email });
  return { other, otherSession };
}

test.describe('權限', () => {
  test('晶片登記人退出被擋下,看得到前往轉移,而且還是成員', async ({ signedInPage: page, session, housePlayer, createPlayer }) => {
    const tag = randomUUID().slice(0, 8);
    const cat = await createCat(session, `晶片-${tag}`);
    await secondMember(createPlayer, session, cat.id);
    await apiRequest(session, 'PUT', `/cats/${cat.id}/chip-player`, { email: housePlayer.email });

    await page.goto(`/cats/${cat.id}`);
    await expect(page.getByText('晶片登記人', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: '退出', exact: true }).click();
    await page.getByRole('button', { name: '確定退出' }).click();

    await expect(page.getByRole('button', { name: '前往轉移晶片登記人' })).toBeVisible();
    await expect(page.getByText('你是這隻貓咪的晶片登記人,請先轉移晶片登記人才能退出')).toBeVisible();
    await expect(page.getByText('chip_holder')).toHaveCount(0);
    const members = await apiRequest<Member[]>(session, 'GET', `/cats/${cat.id}/players`);
    expect(members.map((member) => member.email)).toContain(housePlayer.email);
  });

  test('沒有登記人的貓只剩自己時退出被擋下,看得到原因,而且還是成員', async ({ signedInPage: page, session, housePlayer }) => {
    const tag = randomUUID().slice(0, 8);
    const cat = await createCat(session, `唯一成員-${tag}`);

    await page.goto(`/cats/${cat.id}`);
    await page.getByRole('button', { name: '退出', exact: true }).click();
    await page.getByRole('button', { name: '確定退出' }).click();

    await expect(page.getByText('你是這隻貓咪唯一的成員,無法退出')).toBeVisible();
    await expect(page.getByText('would_orphan')).toHaveCount(0);
    await expect(page.getByRole('button', { name: '前往轉移晶片登記人' })).toHaveCount(0);
    const members = await apiRequest<Member[]>(session, 'GET', `/cats/${cat.id}/players`);
    expect(members.map((member) => member.email)).toContain(housePlayer.email);
  });

  test('不是晶片登記人的成員可以退出', async ({ page, session, housePlayer, createPlayer }) => {
    const tag = randomUUID().slice(0, 8);
    const cat = await createCat(session, `退出-${tag}`);
    const { other, otherSession } = await secondMember(createPlayer, session, cat.id);
    await apiRequest(session, 'PUT', `/cats/${cat.id}/chip-player`, { email: housePlayer.email });
    await signInContextWith(page.context(), otherSession);

    await page.goto(`/cats/${cat.id}`);
    await page.getByRole('button', { name: '退出', exact: true }).click();
    await page.getByRole('button', { name: '確定退出' }).click();

    await expect
      .poll(async () => {
        const members = await apiRequest<Member[]>(session, 'GET', `/cats/${cat.id}/players`);
        return members.map((member) => member.email);
      })
      .not.toContain(other.email);
  });

  test('別人建立的體重紀錄沒有編輯刪除按鈕,直接開編輯網址回到詳細頁', async ({ page, session, createPlayer }) => {
    const tag = randomUUID().slice(0, 8);
    const cat = await createCat(session, `他人紀錄-${tag}`);
    const record = await createWeight(session, cat.id, 4400, `別人的-${tag}`);
    const { otherSession } = await secondMember(createPlayer, session, cat.id);
    await signInContextWith(page.context(), otherSession);

    await page.goto(`/weight/${record.id}`);
    await expect(page.getByText(`別人的-${tag}`)).toBeVisible();
    await expect(page.getByRole('link', { name: '編輯' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: '刪除' })).toHaveCount(0);

    await page.goto(`/weight/${record.id}/edit`);
    await expect(page).toHaveURL(new RegExp(`/weight/${record.id}$`));
  });

  test('自己建立的體重紀錄有編輯刪除按鈕', async ({ signedInPage: page, session }) => {
    const tag = randomUUID().slice(0, 8);
    const cat = await createCat(session, `自己紀錄-${tag}`);
    const record = await createWeight(session, cat.id, 4500, `自己的-${tag}`);

    await page.goto(`/weight/${record.id}`);
    await expect(page.getByRole('link', { name: '編輯' })).toBeVisible();
    await expect(page.getByRole('button', { name: '刪除' })).toBeVisible();
  });
});
