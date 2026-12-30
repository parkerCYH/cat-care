import { screen, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, expect, test } from "vitest";
import { messages } from "@/i18n/messages";
import { catPath, failing, user as player } from "./api";
import { openPage } from "./render";
import { server } from "./setup";

const { common, weight } = messages.zh;

const record = {
    id: "weight-1",
    measuredAt: "2026-01-02T03:04:00.000Z",
    weightGrams: 4200,
    method: "catScale",
    notes: "飯前量",
    measuredBy: player.id,
};

beforeEach(() => {
    server.use(http.get(`${catPath}/weight-records`, () => HttpResponse.json([record])));
});

test("儲存體重失敗:顯示訊息、留在原頁、填的內容還在", async () => {
    server.use(failing("patch", `${catPath}/weight-records/${record.id}`));
    const { actor, pathname } = await openPage(`/weight/${record.id}/edit`);

    const input = await screen.findByLabelText(weight.weightKilograms);
    await actor.clear(input);
    await actor.type(input, "4.5");
    await actor.click(screen.getByRole("button", { name: common.save }));

    expect(await screen.findByText(common.saveFailed)).toBeTruthy();
    expect(pathname()).toBe(`/weight/${record.id}/edit`);
    expect((input as HTMLInputElement).value).toBe("4.5");
});

test("刪除體重失敗:顯示訊息、留在原頁", async () => {
    server.use(failing("delete", `${catPath}/weight-records/${record.id}`));
    const { actor, pathname } = await openPage(`/weight/${record.id}`);

    await actor.click(await screen.findByRole("button", { name: common.delete }));
    const dialog = screen.getByRole("dialog");
    await actor.click(within(dialog).getByRole("button", { name: common.delete }));

    expect(await screen.findByText(common.deleteFailed)).toBeTruthy();
    expect(pathname()).toBe(`/weight/${record.id}`);
});

test.each(["/weight/missing", "/weight/missing/edit"])("找不到體重紀錄:%s", async (path) => {
    const { pathname } = await openPage(path);

    expect(await screen.findByText(weight.notFound)).toBeTruthy();
    expect(pathname()).toBe(path);
});
