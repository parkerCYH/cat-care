import { test as base, expect, type BrowserContext, type Page } from '@playwright/test';
import { API_URL, assertLocalApiUrl } from './local-api';

export interface HousePlayer {
  playerId: string;
  email: string;
  name: string;
  cookie: string;
}

export interface HousePlayerSession {
  cookie: string;
  playerId: string;
}

export async function createHousePlayer(): Promise<HousePlayer> {
  const authUrl = `${assertLocalApiUrl(API_URL).origin}/api/v1/cat-care/auth`;
  const response = await fetch(`${authUrl}/test-accounts`, { method: 'POST' });
  if (!response.ok) {
    throw new Error(`建立測試帳號失敗:${response.status}`);
  }
  const cookie = response.headers
    .getSetCookie()
    .map((value) => value.split(';')[0])
    .join('; ');
  const session = await fetch(`${authUrl}/get-session`, { headers: { Cookie: cookie } });
  const { user } = (await session.json()) as { user: { id: string; email: string; name: string } };
  return { playerId: user.id, email: user.email, name: user.name, cookie };
}

export async function signInContextWith(context: BrowserContext, session: HousePlayerSession) {
  await context.addCookies(
    session.cookie.split('; ').map((pair) => {
      const separator = pair.indexOf('=');
      return {
        name: pair.slice(0, separator),
        value: pair.slice(separator + 1),
        domain: 'localhost',
        path: '/',
        httpOnly: true,
        sameSite: 'Lax' as const,
      };
    }),
  );
}

export const test = base.extend<{
  createPlayer: () => Promise<HousePlayer>;
  housePlayer: HousePlayer;
  session: HousePlayerSession;
  signedInPage: Page;
}>({
  createPlayer: async ({ baseURL }, provide) => {
    expect(baseURL).toBeTruthy();
    await provide(createHousePlayer);
  },
  housePlayer: async ({ createPlayer }, provide) => {
    await provide(await createPlayer());
  },
  session: async ({ housePlayer }, provide) => {
    await provide({ cookie: housePlayer.cookie, playerId: housePlayer.playerId });
  },
  signedInPage: async ({ page, session }, provide) => {
    await signInContextWith(page.context(), session);
    await provide(page);
  },
});

export { expect };
