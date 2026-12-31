import { screen, waitFor, within } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { afterEach, expect, test } from "vitest";
import { messages } from "@/i18n/messages";
import { cat, catPath, user as player } from "./api";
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

test("英文介面:邀請頁 email 格式錯誤顯示英文訊息", async () => {
    const { actor } = await openPage(`/cats/${cat.id}/invite`);
    await screen.findByLabelText("Email");
    await toEnglish(actor);

    await actor.type(screen.getByLabelText("Email"), "not-an-email");
    await actor.click(screen.getByRole("button", { name: "Send invite" }));

    expect(await screen.findByText("Enter a valid email address")).toBeTruthy();
});

const fluid = {
    id: "fluid-1",
    catId: cat.id,
    site: "other",
    siteOther: "back",
    fluidType: "other",
    fluidTypeOther: "saline",
    volumeMl: 100,
    notes: null,
    injectedAt: "2026-07-01T00:00:00.000Z",
    injectedBy: player.id,
};
const weight = {
    id: "weight-1",
    catId: cat.id,
    weightGrams: 4200,
    notes: "ok",
    measuredAt: "2026-07-01T00:00:00.000Z",
    measuredBy: player.id,
};

test.each([
    ["/fluid-injection/new", "1.5", "Volume must be a whole number"],
    [`/fluid-injection/${fluid.id}/edit`, "1.5", "Volume must be a whole number"],
    ["/weight/new", "4.255", "Weight can have at most two decimal places"],
    [`/weight/${weight.id}/edit`, "4.255", "Weight can have at most two decimal places"],
])("英文介面:%s 數字填錯顯示自己的訊息,不跳瀏覽器內建提示", async (path, typed, message) => {
    server.use(
        http.get(`${catPath}/fluid-injections`, () => HttpResponse.json([fluid])),
        http.get(`${catPath}/weight-records`, () => HttpResponse.json([weight])),
    );
    const { actor, pathname } = await openPage(path);
    const field = () => document.querySelector<HTMLInputElement>('input[type="number"]')!;
    await waitFor(() => expect(field()).toBeTruthy());
    await toEnglish(actor);

    await actor.clear(field());
    await actor.type(field(), typed);
    await actor.click(document.querySelector<HTMLButtonElement>('button[type="submit"]')!);

    expect(await screen.findByText(message)).toBeTruthy();
    expect(field().form!.noValidate).toBe(true);
    expect(pathname()).toBe(path);
});
