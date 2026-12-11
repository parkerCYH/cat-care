import { randomUUID } from 'node:crypto';
import { test as base, expect, type Page } from '@playwright/test';
import { API_URL, assertLocalApiUrl } from './local-api';

export interface HousePlayer {
  playerId: string;
  email: string;
  name: string;
  sessionToken: string;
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
    body: JSON.stringify({ app: 'catCare', name: `e2e-${randomUUID()}` }),
  });
  if (!response.ok) {
    throw new Error(`建立 House Player 失敗:${response.status}`);
  }
  return (await response.json()) as HousePlayer;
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
    await provide({ sessionToken: housePlayer.sessionToken, playerId: housePlayer.playerId });
  },
  signedInPage: async ({ page, session }, provide) => {
    await signInPageWith(page, session);
    await provide(page);
  },
});

export { expect };
