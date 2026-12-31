import { screen, within } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { afterEach, expect, test } from "vitest";
import { messages } from "@/i18n/messages";
import { catPath, user as player } from "./api";
import { openPage } from "./render";
import { server } from "./setup";

const { zh, en } = messages;

async function switchLanguage(actor: UserEvent, from: typeof zh, language: string) {
    await actor.click(screen.getByRole("button", { name: from.layout.openMenu }));
    await actor.click(screen.getByRole("button", { name: from.settings.title }));
    await actor.click(screen.getByRole("button", { name: language }));
}

async function toEnglish(actor: UserEvent) {
    await switchLanguage(actor, zh, "English");
    await actor.click(within(screen.getByRole("dialog")).getByRole("button", { name: en.settings.close }));
    switchedToEnglish = actor;
}

let switchedToEnglish: UserEvent | null = null;

afterEach(async () => {
    if (!switchedToEnglish) return;
    await switchLanguage(switchedToEnglish, en, "中文");
    switchedToEnglish = null;
});

test("系統語言是中文:第一次打開顯示繁體中文", async () => {
    await openPage("/weight/new");

    expect(await screen.findByRole("button", { name: zh.layout.openMenu })).toBeTruthy();
    expect(document.documentElement.lang).toBe("zh-Hant");
});

test("表單填到一半切換語言,填的內容還在", async () => {
    const { actor } = await openPage("/weight/new");
    await actor.type(await screen.findByLabelText(zh.weight.weightKg), "4.37");
    await actor.type(screen.getByLabelText(zh.common.notes), "half done");

    await toEnglish(actor);

    expect((screen.getByLabelText(en.weight.weightKg) as HTMLInputElement).value).toBe("4.37");
    expect((screen.getByLabelText(en.common.notes) as HTMLTextAreaElement).value).toBe("half done");
});

test("沒選輸液種類就送出,中英文都看得到錯誤訊息", async () => {
    const { actor } = await openPage("/fluid-injection/new");
    await actor.click(await screen.findByRole("button", { name: zh.common.save }));
    expect(await screen.findByText(zh.fluid.errors.siteRequired)).toBeTruthy();
    expect(screen.getAllByText(zh.fluid.errors.fluidRequired).length).toBeGreaterThan(0);

    await toEnglish(actor);

    expect(screen.getByText(en.fluid.errors.siteRequired)).toBeTruthy();
    expect(screen.getAllByText(en.fluid.errors.fluidRequired).length).toBeGreaterThan(0);
});

test("驗血列表的今天分組標題跟著語言切換", async () => {
    const today = { id: "blood-1", recordedAt: new Date().toISOString(), status: "confirmed", recordedBy: player.id };
    server.use(http.get(`${catPath}/bloodwork-records`, () => HttpResponse.json([today])));
    const { actor } = await openPage("/bloodwork/table");
    expect(await screen.findByText(zh.common.today)).toBeTruthy();

    await toEnglish(actor);

    expect(screen.getByText(en.common.today)).toBeTruthy();
    expect(screen.queryByText(zh.common.today)).toBeNull();
});

test("已登入的人沒有恢復按鈕", async () => {
    const { actor } = await openPage("/");
    await actor.click(await screen.findByRole("button", { name: zh.layout.openMenu }));
    await actor.click(screen.getByRole("button", { name: zh.settings.title }));
    expect(await screen.findByRole("dialog", { name: zh.settings.title })).toBeTruthy();
    expect(screen.queryByRole("button", { name: zh.settings.restoreDemo })).toBeNull();
});
