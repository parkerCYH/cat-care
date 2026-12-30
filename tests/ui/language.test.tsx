import { screen, within } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { expect, test } from "vitest";
import { catPath, user as player } from "./api";
import { openPage } from "./render";
import { server } from "./setup";

async function switchLanguage(actor: UserEvent, menu: string, settings: string, language: string) {
    await actor.click(screen.getByRole("button", { name: menu }));
    await actor.click(screen.getByRole("button", { name: settings }));
    await actor.click(screen.getByRole("button", { name: language }));
}

const toEnglish = (actor: UserEvent) => switchLanguage(actor, "開啟選單", "系統設定", "English");

async function closeSettings(actor: UserEvent) {
    await actor.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Close" }));
}

async function restoreChinese(actor: UserEvent) {
    await switchLanguage(actor, "Open menu", "Settings", "中文");
}

test("系統語言是中文:第一次打開顯示繁體中文", async () => {
    await openPage("/weight/new");

    expect(await screen.findByRole("button", { name: "開啟選單" })).toBeTruthy();
    expect(document.documentElement.lang).toBe("zh-Hant");
});

test("表單填到一半切換語言,填的內容還在", async () => {
    const { actor } = await openPage("/weight/new");
    await actor.type(await screen.findByLabelText("體重 (kg)"), "4.37");
    await actor.type(screen.getByLabelText("備註"), "half done");

    await toEnglish(actor);
    await closeSettings(actor);

    expect((screen.getByLabelText("Weight (kg)") as HTMLInputElement).value).toBe("4.37");
    expect((screen.getByLabelText("Notes") as HTMLTextAreaElement).value).toBe("half done");
    await restoreChinese(actor);
});

test("沒選輸液種類就送出,中英文都看得到錯誤訊息", async () => {
    const { actor } = await openPage("/fluid-injection/new");
    await actor.click(await screen.findByRole("button", { name: "儲存" }));
    expect(await screen.findByText("請選擇部位")).toBeTruthy();
    expect(screen.getAllByText("請選擇輸液種類").length).toBeGreaterThan(0);

    await toEnglish(actor);
    await closeSettings(actor);

    expect(screen.getByText("Please choose a site")).toBeTruthy();
    expect(screen.getAllByText("Please choose a fluid type").length).toBeGreaterThan(0);
    await restoreChinese(actor);
});

test("驗血列表的今天分組標題跟著語言切換", async () => {
    const today = { id: "blood-1", recordedAt: new Date().toISOString(), status: "confirmed", recordedBy: player.id };
    server.use(http.get(`${catPath}/bloodwork-records`, () => HttpResponse.json([today])));
    const { actor } = await openPage("/bloodwork/table");
    expect(await screen.findByText("今天")).toBeTruthy();

    await toEnglish(actor);
    await closeSettings(actor);

    expect(screen.getByText("Today")).toBeTruthy();
    expect(screen.queryByText("今天")).toBeNull();
    await restoreChinese(actor);
});
