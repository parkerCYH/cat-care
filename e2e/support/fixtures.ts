import { randomUUID } from 'node:crypto';
import { test as base, expect, type Page } from '@playwright/test';
import { API_URL, WEB_URL, assertLocalApiUrl } from './local-api';

export interface HousePlayer {
  playerId: string;
  email: string;
  name: string;
  password: string;
}

export interface HousePlayerSession {
  accessToken: string;
  refreshToken: string;
}

export async function createHousePlayer(): Promise<HousePlayer> {
  const apiUrl = assertLocalApiUrl(API_URL);
  const response = await fetch(`${apiUrl.origin}/api/v1/auth/house-player`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: `e2e-${randomUUID()}` }),
  });
  if (!response.ok) {
    throw new Error(`建立 House Player 失敗:${response.status}`);
  }
  return (await response.json()) as HousePlayer;
}

export async function loginHousePlayerByApi(player: HousePlayer): Promise<HousePlayerSession> {
  const apiUrl = assertLocalApiUrl(API_URL);
  const response = await fetch(`${apiUrl.origin}/api/v1/auth/house-player/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Referer: `${WEB_URL}/login` },
    body: JSON.stringify({ email: player.email, password: player.password }),
  });
  if (!response.ok) {
    throw new Error(`House Player 登入失敗:${response.status}`);
  }
  return (await response.json()) as HousePlayerSession;
}

export async function loginThroughForm(page: Page, player: Pick<HousePlayer, 'email' | 'password'>) {
  await page.getByLabel('帳號').fill(player.email);
  await page.getByLabel('密碼').fill(player.password);
  await page.getByRole('button', { name: '測試身份登入' }).click();
}

export async function signInPageWith(page: Page, session: HousePlayerSession) {
  await page.addInitScript((refreshToken) => {
    localStorage.setItem('cat-care-auth', JSON.stringify({ state: { refreshToken }, version: 0 }));
  }, session.refreshToken);
}

export const test = base.extend<{
  housePlayer: HousePlayer;
  session: HousePlayerSession;
  signedInPage: Page;
}>({
  housePlayer: async ({ baseURL }, provide) => {
    expect(baseURL).toBeTruthy();
    await provide(await createHousePlayer());
  },
  session: async ({ housePlayer }, provide) => {
    await provide(await loginHousePlayerByApi(housePlayer));
  },
  signedInPage: async ({ page, session }, provide) => {
    await page.addInitScript((refreshToken) => {
      localStorage.setItem(
        'cat-care-auth',
        JSON.stringify({ state: { refreshToken }, version: 0 }),
      );
    }, session.refreshToken);
    await provide(page);
  },
});

export { expect };
