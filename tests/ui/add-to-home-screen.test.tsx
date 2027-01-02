import { screen, within } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { afterEach, expect, test, vi } from "vitest";
import { messages } from "@/i18n/messages";
import { openPage, openRoute } from "./render";
import { server } from "./setup";

const { zh, en } = messages;

const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1";
const ANDROID = "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 Chrome/130.0 Mobile Safari/537.36";
const DESKTOP = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/130.0 Safari/537.36";
const IPAD = "Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1";
const HOME = `${window.location.origin}/`;

function define(name: "share" | "clipboard" | "standalone", value: unknown) {
    Object.defineProperty(navigator, name, { value, configurable: true });
}

function useAgent(userAgent: string) {
    vi.spyOn(navigator, "userAgent", "get").mockReturnValue(userAgent);
}

afterEach(() => {
    vi.restoreAllMocks();
    Reflect.deleteProperty(navigator, "share");
    Reflect.deleteProperty(navigator, "standalone");
});

async function openLanding() {
    server.use(http.get("*/api/v1/cat-care/auth/get-session", () => HttpResponse.json(null)));
    const { actor } = await openRoute("/");
    await screen.findByRole("heading", { name: zh.landing.tagline });
    return actor;
}

async function openSettings() {
    const { actor } = await openPage("/weight/new");
    await actor.click(await screen.findByRole("button", { name: zh.layout.openMenu }));
    await actor.click(screen.getByRole("button", { name: zh.settings.title }));
    return actor;
}

const places = [
    ["介紹首頁", openLanding],
    ["系統設定", openSettings],
] as const;

const addButton = (text = zh) => screen.queryByRole("button", { name: text.homeScreen.add });

async function pressAdd(actor: UserEvent) {
    await actor.click(screen.getByRole("button", { name: zh.homeScreen.add }));
}

function expectSteps(text = zh) {
    const steps = within(screen.getByRole("list")).getAllByRole("listitem");
    expect(steps.map((step) => step.textContent)).toEqual([
        `${text.homeScreen.stepShareBefore}${text.homeScreen.stepShareButton}${text.homeScreen.stepShareAfter}`,
        text.homeScreen.stepAddItem,
        text.homeScreen.stepConfirm,
    ]);
    expect(screen.getByText(text.homeScreen.signInAfter)).toBeTruthy();
}

test.each(places)("iPhone 的一般瀏覽器:%s看得到按鈕,按下去只顯示 3 個步驟和登入提示,不打開分享選單,可以自己收起", async (_, open) => {
    useAgent(IPHONE);
    const share = vi.fn().mockResolvedValue(undefined);
    define("share", share);
    const actor = await open();

    await pressAdd(actor);

    expect(share).not.toHaveBeenCalled();
    expectSteps();
    const icon = within(screen.getByRole("list")).getAllByRole("listitem")[0].querySelector("svg");
    expect(icon?.getAttribute("aria-hidden")).toBe("true");
    await actor.click(screen.getByRole("button", { name: zh.homeScreen.hide }));
    expect(screen.queryByRole("list")).toBeNull();
});

const hiddenCases = [
    ["Android", ANDROID, false],
    ["電腦", DESKTOP, false],
    ["iPad", IPAD, false],
    ["已經從主畫面打開", IPHONE, true],
] as const;

test.each(hiddenCases)("%s:介紹首頁看不到按鈕", async (_, userAgent, standalone) => {
    useAgent(userAgent);
    define("standalone", standalone);

    const actor = await openLanding();
    expect(addButton()).toBeNull();

    await actor.click(screen.getByRole("button", { name: "English" }));
    expect(addButton(en)).toBeNull();
    await actor.click(screen.getByRole("button", { name: "中文" }));
});

test.each(hiddenCases)("%s:系統設定看不到按鈕", async (_, userAgent, standalone) => {
    useAgent(userAgent);
    define("standalone", standalone);

    await openSettings();

    expect(within(screen.getByRole("dialog")).getByText(zh.settings.language)).toBeTruthy();
    expect(addButton()).toBeNull();
});

test.each([
    ["LINE", `${IPHONE} Line/14.0.0`],
    ["Facebook", `${IPHONE} [FBAN/FBIOS;FBAV/480.0]`],
    ["Instagram", `${IPHONE} Instagram 350.0.0`],
])("%s 裡面打開:不開分享選單,請用 Safari 打開,可以複製連結", async (_, userAgent) => {
    useAgent(userAgent);
    const share = vi.fn();
    define("share", share);
    const actor = await openLanding();
    const writeText = vi.fn().mockResolvedValue(undefined);
    define("clipboard", { writeText });

    await pressAdd(actor);
    expect(screen.getByText(zh.homeScreen.openInSafari)).toBeTruthy();
    expect(screen.queryByRole("list")).toBeNull();
    expect(share).not.toHaveBeenCalled();

    await actor.click(screen.getByRole("button", { name: zh.homeScreen.copyLink }));
    expect(writeText).toHaveBeenCalledWith(HOME);
    expect(await screen.findByText(zh.homeScreen.copied)).toBeTruthy();
    expect(screen.queryByText(HOME)).toBeNull();

    writeText.mockRejectedValue(new Error("denied"));
    await actor.click(screen.getByRole("button", { name: zh.homeScreen.copyLink }));
    expect(await screen.findByText(zh.homeScreen.copyFailed)).toBeTruthy();
    expect(screen.getByText(HOME)).toBeTruthy();
});

test("切換中英文:按鈕、步驟、提示都換成對的語言", async () => {
    useAgent(IPHONE);
    const actor = await openLanding();
    await pressAdd(actor);

    await actor.click(screen.getByRole("button", { name: "English" }));
    expect(addButton(en)).toBeTruthy();
    expectSteps(en);

    await actor.click(screen.getByRole("button", { name: "中文" }));
    expectSteps(zh);
});

test.each([
    ["中文", "分享按鈕", zh],
    ["English", "Share button", en],
])("%s:分享圖示緊接在「%s」後面,跟文字不分開換行,步驟是有編號的清單", async (language, label, text) => {
    useAgent(IPHONE);
    const actor = await openLanding();
    await pressAdd(actor);
    await actor.click(screen.getByRole("button", { name: language }));

    expect(text.homeScreen.stepShareButton).toBe(label);
    expect(screen.getByRole("list").tagName).toBe("OL");
    const icon = within(screen.getByRole("list")).getAllByRole("listitem")[0].querySelector("svg");
    expect(icon?.previousSibling?.textContent).toBe(label);
    expect(icon?.parentElement?.textContent).toBe(label);
    expect(icon?.parentElement?.classList.contains("whitespace-nowrap")).toBe(true);
    await actor.click(screen.getByRole("button", { name: "中文" }));
});

test("切換中英文:App 裡的 Safari 提示和複製連結也換語言", async () => {
    useAgent(`${IPHONE} Line/14.0.0`);
    const actor = await openLanding();
    await pressAdd(actor);

    await actor.click(screen.getByRole("button", { name: "English" }));
    expect(screen.getByText(en.homeScreen.openInSafari)).toBeTruthy();
    expect(screen.getByRole("button", { name: en.homeScreen.copyLink })).toBeTruthy();

    await actor.click(screen.getByRole("button", { name: "中文" }));
});
