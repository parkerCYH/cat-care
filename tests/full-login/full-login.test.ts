import type { ChildProcess } from "node:child_process";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createBrowser, CAT_CARE_ORIGIN } from "./browser.js";
import {
    changeParkerPlayerImage,
    createParkerPlayer,
    deleteParkerPlayer,
    findParkerPlayerIds,
    registerApp,
    renameParkerPlayer,
    startParkerApi,
    stopParkerApi,
} from "./parker-api.js";

const email = `full-login-${randomUUID()}@example.com`;
const googleCode = Buffer.from(
    JSON.stringify({ sub: email, email, name: "Full Login", picture: "https://example.com/p.png" }),
).toString("base64url");

const parkerOnlyEmail = `parker-only-${randomUUID()}@example.com`;

const catData = () => import("../../server/modules/cat-care/testing.js");
const authData = () => import("../../server/modules/auth/testing.js");

let parker: ChildProcess;

type Browser = ReturnType<typeof createBrowser>;

async function goToGoogle(browser: Browser) {
    const started = await browser.call("/api/v1/cat-care/auth/sign-in/social", "POST", {
        provider: "parker",
        callbackURL: "/login/callback",
        errorCallbackURL: "/login/callback",
    });
    const { url } = (await started.json()) as { url: string };
    const google = await browser.follow(url, (next) => next.hostname === "accounts.google.com");
    return {
        state: google.searchParams.get("state")!,
        callback: google.searchParams.get("redirect_uri")!,
    };
}

async function returnFromGoogle(browser: Browser, query: Record<string, string>) {
    const { state, callback } = await goToGoogle(browser);
    return browser.follow(
        `${callback}?${new URLSearchParams({ ...query, state })}`,
        (next) => next.origin === CAT_CARE_ORIGIN && next.pathname === "/login/callback",
    );
}

async function signedInPlayer(browser: Browser) {
    const response = await browser.call("/api/v1/cat-care/auth/get-session");
    const session = (await response.json()) as { user: { id: string; name: string } } | null;
    return session?.user ?? null;
}

async function login() {
    const browser = createBrowser();
    await returnFromGoogle(browser, { code: googleCode });
    return { browser, player: (await signedInPlayer(browser))! };
}

const playerRows = async () => (await authData()).findPlayerRowsByEmail(email);

beforeAll(async () => {
    const client = registerApp(`${CAT_CARE_ORIGIN}/api/v1/cat-care/auth/callback/parker`);
    process.env.PARKER_CLIENT_ID = client.clientId;
    process.env.PARKER_CLIENT_SECRET = client.clientSecret;
    parker = await startParkerApi();
});

afterAll(async () => {
    if (parker) await stopParkerApi(parker);
    const data = await authData();
    for (const id of findParkerPlayerIds(email)) await data.deletePlayerRows(id);
    deleteParkerPlayer(email);
    deleteParkerPlayer(parkerOnlyEmail);
});

describe("完整登入(parker-api 在跑,Google 用替身)", () => {
    it("登入後回到 cat-care,會員編號等於 parker-api 的帳號編號", async () => {
        const { player } = await login();
        expect(findParkerPlayerIds(email)).toEqual([player.id]);
        expect(await playerRows()).toEqual([{ id: player.id, name: "Full Login" }]);
    });

    it("會員表已經有這個編號(搬過來的人),登入接到同一筆", async () => {
        const [id] = findParkerPlayerIds(email);
        await (await authData()).turnIntoMigratedPlayer(id!, `old-${email}`);
        const { player } = await login();
        expect(player.id).toBe(id);
        expect(await playerRows()).toEqual([{ id, name: "Full Login" }]);
    });

    it("在 parker-api 改了名字,下次登入後 cat-care 也更新", async () => {
        renameParkerPlayer(email, "Renamed");
        const { player } = await login();
        expect(player.name).toBe("Renamed");
    });

    it("在 parker-api 換了頭像,下次登入後 cat-care 也更新", async () => {
        changeParkerPlayerImage(email, "https://example.com/new.png");
        const { player } = await login();
        const [row] = await (await authData()).findPlayerRows(player.id);
        expect(row!.image).toBe("https://example.com/new.png");
    });

    it("登入拿到的 access、refresh、ID token 都不存", async () => {
        const { player } = await login();
        expect(await (await authData()).findAccountTokens(player.id)).toEqual([
            { accessToken: null, refreshToken: null, idToken: null },
        ]);
    });

    it("只在 parker-api 有帳號、沒登入過 cat-care 的人,邀請回 player_not_found", async () => {
        createParkerPlayer(parkerOnlyEmail);
        expect(findParkerPlayerIds(parkerOnlyEmail)).toHaveLength(1);
        const { browser } = await login();
        const created = await browser.call("/api/v1/cat-care/cats", "POST", { name: "Parker Only Invite" });
        const { id } = (await created.json()) as { id: string };
        try {
            const invited = await browser.call(`/api/v1/cat-care/cats/${id}/players`, "POST", { email: parkerOnlyEmail });
            expect(invited.status).toBe(404);
            expect(await invited.json()).toEqual({ error: "player_not_found" });
        } finally {
            await (await catData()).deleteCatsOfPlayers([findParkerPlayerIds(email)[0]!]);
        }
    });

    it("在 Google 按取消,回到登入結果頁並帶 access_denied", async () => {
        const browser = createBrowser();
        const landed = await returnFromGoogle(browser, { error: "access_denied" });
        expect(landed.searchParams.get("error")).toBe("access_denied");
        expect(await signedInPlayer(browser)).toBeNull();
    });

    it("Google 換 token 失敗,回到登入結果頁並帶錯誤碼", async () => {
        const browser = createBrowser();
        const landed = await returnFromGoogle(browser, { code: "broken" });
        expect(landed.searchParams.get("error")).toBeTruthy();
        expect(await signedInPlayer(browser)).toBeNull();
    });

    it("關掉 parker-api 後已登入的人照常打得到 API,且回報連不到登入服務", async () => {
        const { browser } = await login();
        await stopParkerApi(parker);
        const listed = await browser.call("/api/v1/cat-care/cats");
        expect(listed.status).toBe(200);
        const service = await browser.call("/api/v1/cat-care/auth/service");
        expect(await service.json()).toEqual({ reachable: false });
    });
});
