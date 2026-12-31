import { render, screen, waitFor } from "@testing-library/react";
import { delay, http, HttpResponse } from "msw";
import { act } from "react";
import { afterEach, expect, onTestFinished, test, vi } from "vitest";
import { App } from "@/App";
import { router } from "@/routes/router";
import { user } from "./api";
import { openPage, openRoute } from "./render";
import { server } from "./setup";

vi.mock("@/components/PwaUpdatePrompt", () => ({ PwaUpdatePrompt: () => null }));

const AUTH = "*/api/v1/cat-care/auth";
const TAGLINE = "幾個人一起照顧貓，紀錄放在同一個地方";
const GOOGLE = "使用 Google 登入";

afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

const signedOut = () => server.use(http.get(`${AUTH}/get-session`, () => HttpResponse.json(null)));

async function openSignedOut(path: string) {
    signedOut();
    const { actor } = await openRoute(path);
    return actor;
}

const googleButton = () => screen.getByRole<HTMLButtonElement>("button", { name: GOOGLE });

test("沒登入打開 / 看到介紹首頁,有 Google 登入按鈕與訪客版連結", async () => {
    await openSignedOut("/");

    expect(await screen.findByRole("heading", { name: TAGLINE })).toBeTruthy();
    expect(router.state.location.pathname).toBe("/");
    expect(googleButton()).toBeTruthy();
    expect(screen.getByRole("link", { name: "先試用看看" }).getAttribute("href")).toBe("/demo");
});

test("介紹首頁:Google 登入送出中按鈕不能再按,失敗後可以再按", async () => {
    let release = () => {};
    const gate = new Promise<void>((resolve) => (release = resolve));
    server.use(
        http.get(`${AUTH}/service`, () => HttpResponse.json({ reachable: true })),
        http.post(`${AUTH}/sign-in/social`, async () => {
            await gate;
            return HttpResponse.json({}, { status: 500 });
        }),
    );
    const actor = await openSignedOut("/");
    await screen.findByRole("heading", { name: TAGLINE });

    await actor.click(googleButton());
    expect(googleButton().disabled).toBe(true);
    release();

    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(googleButton().disabled).toBe(false);
});

test.each([
    ["介紹首頁", "/"],
    ["登入頁", "/login"],
])("%s:從快取還原後 Google 登入按鈕可以再按", async (_name, path) => {
    server.use(
        http.get(`${AUTH}/service`, () => HttpResponse.json({ reachable: true })),
        http.post(`${AUTH}/sign-in/social`, () => HttpResponse.json({ url: "#stay-on-page" })),
    );
    const actor = await openSignedOut(path);

    await actor.click(await screen.findByRole("button", { name: GOOGLE }));
    await waitFor(() => expect(window.location.hash).toBe("#stay-on-page"));
    expect(googleButton().disabled).toBe(true);

    await act(async () => void window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true })));

    expect(googleButton().disabled).toBe(false);
});

test("已登入打開 / 是貓咪紀錄首頁,沒有先閃過介紹首頁", async () => {
    server.use(
        http.get(`${AUTH}/get-session`, async () => {
            await delay(500);
            return HttpResponse.json({ user });
        }),
    );
    let sawLanding = false;
    const observer = new MutationObserver(() => {
        if (document.querySelector('a[href="/demo"]')) sawLanding = true;
    });
    observer.observe(document, { childList: true, subtree: true });
    onTestFinished(() => observer.disconnect());
    await act(() => router.navigate("/"));
    render(<App />);

    expect(await screen.findByRole("button", { name: "開啟選單" })).toBeTruthy();
    expect(screen.queryByRole("heading", { name: TAGLINE })).toBeNull();
    expect(sawLanding).toBe(false);
});

test("驗血紀錄分頁的中英文說明都不提比對,截圖是單筆驗血紀錄", async () => {
    const actor = await openSignedOut("/");
    await actor.click(await screen.findByRole("button", { name: "驗血紀錄" }));

    expect(screen.getByText("手動填寫每次的數值，之後隨時翻得到。")).toBeTruthy();
    expect(screen.getByRole("main").textContent).not.toContain("比對");
    expect(screen.getByRole("img", { name: "驗血紀錄" }).getAttribute("src")).toMatch(/bloodwork-zh/);

    await actor.click(screen.getByRole("button", { name: "English" }));

    try {
        expect(screen.getByText("Enter the values from each test by hand and look them up any time later.")).toBeTruthy();
        expect(screen.getByRole("main").textContent).not.toMatch(/compare/i);
        expect(screen.getByRole("img", { name: "Bloodwork records" }).getAttribute("src")).toMatch(/bloodwork-en/);
    } finally {
        await actor.click(screen.getByRole("button", { name: "中文" }));
    }
});

test("沒選過語言,系統語言英文時介紹首頁顯示英文", async () => {
    localStorage.clear();
    vi.resetModules();
    vi.stubGlobal("navigator", { language: "en-US", userAgent: navigator.userAgent });
    const { Landing } = await import("@/pages/Landing");
    const { MemoryRouter } = await import("react-router-dom");
    render(
        <MemoryRouter>
            <Landing />
        </MemoryRouter>,
    );

    expect(screen.getByRole("link", { name: "Try the demo" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Sign in with Google" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "English" }).getAttribute("aria-pressed")).toBe("true");
});

test("登入頁只有 Google 登入,沒有帳號與密碼欄位", async () => {
    await openSignedOut("/login");

    expect(await screen.findByRole("button", { name: GOOGLE })).toBeTruthy();
    expect(document.querySelectorAll("input")).toHaveLength(0);
});

test("已登入打開登入後的頁面,不被導回登入頁", async () => {
    await act(() => router.navigate("/weight/new"));
    render(<App />);

    expect(await screen.findByRole("heading", { name: "記一筆體重" })).toBeTruthy();
    expect(router.state.location.pathname).toBe("/weight/new");
    expect(screen.queryByRole("button", { name: GOOGLE })).toBeNull();
});

test("在選帳號時取消,依送出的回跳網址回來後顯示訊息與重新登入", async () => {
    let sent: { errorCallbackURL?: string } = {};
    server.use(
        http.get(`${AUTH}/service`, () => HttpResponse.json({ reachable: true })),
        http.post(`${AUTH}/sign-in/social`, async ({ request }) => {
            sent = (await request.json()) as typeof sent;
            return HttpResponse.json({ url: "#choose-account" });
        }),
    );
    const actor = await openSignedOut("/login");

    await actor.click(await screen.findByRole("button", { name: GOOGLE }));
    await waitFor(() => expect(window.location.hash).toBe("#choose-account"));
    expect(sent.errorCallbackURL).toBe("/login/callback");

    await act(() => router.navigate(`${sent.errorCallbackURL}?error=access_denied`));

    expect((await screen.findByRole("alert")).textContent).toBe("你取消了 Google 登入");
    expect(screen.getByRole("link", { name: "重新登入" }).getAttribute("href")).toBe("/login");
});

test("登入服務回報連不上時顯示訊息,留在登入頁", async () => {
    server.use(http.get(`${AUTH}/service`, () => HttpResponse.json({ reachable: false })));
    const actor = await openSignedOut("/login");

    await actor.click(await screen.findByRole("button", { name: GOOGLE }));

    expect((await screen.findByRole("alert")).textContent).toBe("連不上登入服務,請稍後再試");
    expect(router.state.location.pathname).toBe("/login");
});

test("登出失敗時顯示訊息,留在原本的頁面", async () => {
    server.use(http.post(`${AUTH}/sign-out`, () => new HttpResponse(null, { status: 500 })));
    const alert = vi.spyOn(window, "alert").mockImplementation(() => {});
    const { actor, pathname } = await openPage("/weight/new");

    await actor.click(await screen.findByRole("button", { name: "開啟選單" }));
    await actor.click(screen.getByRole("button", { name: "登出" }));

    await waitFor(() => expect(alert).toHaveBeenCalledWith("登出失敗,請再試一次"));
    expect(pathname()).toBe("/weight/new");
    expect(screen.getByRole("heading", { name: "記一筆體重" })).toBeTruthy();
});
