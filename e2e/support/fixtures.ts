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
  sessionToken: string;
  playerId: string;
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

export async function deleteHousePlayers(players: HousePlayer[]): Promise<void> {
  if (players.length === 0) {
    return;
  }
  const apiUrl = assertLocalApiUrl(API_URL);
  const response = await fetch(`${apiUrl.origin}/api/v1/auth/house-player/delete`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ playerIds: players.map((player) => player.playerId) }),
  });
  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as { error?: string; reason?: string };
    throw new Error(
      `清理測試資料失敗:${response.status} ${body.error ?? ''} ${body.reason ?? ''}`.trim(),
    );
  }
}

export async function loginThroughForm(page: Page, player: Pick<HousePlayer, 'email' | 'password'>) {
  await page.getByLabel('帳號').fill(player.email);
  await page.getByLabel('密碼').fill(player.password);
  await page.getByRole('button', { name: '測試身份登入' }).click();
}

export async function signInPageWith(page: Page, session: HousePlayerSession) {
  await page.addInitScript((stored) => {
    localStorage.setItem('cat-care-auth', JSON.stringify({ state: stored, version: 0 }));
  }, session);
}

export async function createLoginCode(): Promise<{ code: string; cleanup: () => Promise<void> }> {
  const apiUrl = assertLocalApiUrl(API_URL);
  const headers = { 'Content-Type': 'application/json' };
  const created = await fetch(`${apiUrl.origin}/api/v1/admin/house-player`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ name: `e2e-${randomUUID()}` }),
  });
  if (!created.ok) {
    throw new Error(`建立後台 House Player 失敗:${created.status}`);
  }
  const { userId } = (await created.json()) as { userId: string };
  const issued = await fetch(`${apiUrl.origin}/api/v1/admin/house-player/login-code`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ userId }),
  });
  if (!issued.ok) {
    throw new Error(`產生一次性代碼失敗:${issued.status}`);
  }
  const { code } = (await issued.json()) as { code: string };
  return {
    code,
    cleanup: async () => {
      await fetch(`${apiUrl.origin}/api/v1/admin/house-player/delete`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ userIds: [userId] }),
      });
    },
  };
}

export const test = base.extend<{
  createPlayer: () => Promise<HousePlayer>;
  housePlayer: HousePlayer;
  session: HousePlayerSession;
  signedInPage: Page;
}>({
  createPlayer: async ({ baseURL }, provide) => {
    expect(baseURL).toBeTruthy();
    const created: HousePlayer[] = [];
    await provide(async () => {
      const player = await createHousePlayer();
      created.push(player);
      return player;
    });
    await deleteHousePlayers(created);
  },
  housePlayer: async ({ createPlayer }, provide) => {
    await provide(await createPlayer());
  },
  session: async ({ housePlayer }, provide) => {
    await provide(await loginHousePlayerByApi(housePlayer));
  },
  signedInPage: async ({ page, session }, provide) => {
    await signInPageWith(page, session);
    await provide(page);
  },
});

export { expect };
