import { afterAll, describe, expect, it, vi } from "vitest";

const BASE = "/api/v1/cat-care";
const DAY = 86_400_000;
const createdIds: string[] = [];

vi.stubEnv("APP_URL", "https://cat-care.example.test");
vi.stubEnv("TEST_ACCOUNTS_ENABLED", "true");

const app = (await import("../../app.js")).default;
const { deletePlayerRows, findSessionExpiry, setSessionExpiry } = await import("./testing.js");

afterAll(async () => {
  for (const id of createdIds.splice(0)) await deletePlayerRows(id);
  vi.unstubAllEnvs();
});

async function signIn() {
  const response = await app.request(`${BASE}/auth/test-accounts`, { method: "POST" });
  const { id } = (await response.json()) as { id: string };
  createdIds.push(id);
  const setCookie = response.headers.get("set-cookie") ?? "";
  return { id, setCookie, cookie: setCookie.split(";")[0]! };
}

describe("https 網址的 session", () => {
  it("cookie 帶 Secure、HttpOnly、SameSite=Lax", async () => {
    const { setCookie } = await signIn();
    expect(setCookie).toMatch(/; Secure/i);
    expect(setCookie).toMatch(/HttpOnly/i);
    expect(setCookie).toMatch(/SameSite=Lax/i);
  });

  it("一天內已經延過就不再延", async () => {
    const { id, cookie } = await signIn();
    const recent = new Date(Date.now() + 30 * DAY - 3_600_000);
    await setSessionExpiry(id, recent);

    const response = await app.request(`${BASE}/favorites`, { headers: { cookie } });

    expect(response.status).toBe(200);
    expect(response.headers.get("set-cookie")).toBeNull();
    expect((await findSessionExpiry(id)).getTime()).toBe(recent.getTime());
  });
});
