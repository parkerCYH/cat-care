import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { expect, test } from "vitest";
import { messages } from "@/i18n/messages";
import { catPath, failing, user as player } from "./api";
import { openPage } from "./render";
import { server } from "./setup";

const { common, blood } = messages.zh;

const confirmed = {
    id: "blood-1",
    recordedAt: "2026-01-02T03:04:00.000Z",
    status: "confirmed",
    recordedBy: player.id,
    glu: 111,
};
const draft = { ...confirmed, status: "draft" };
const others = { ...confirmed, recordedBy: "user-2" };

const glucose = () => screen.getByText(blood.fields.glu).parentElement!.parentElement!.querySelector("input")!;

function serveRecord(record: typeof confirmed) {
    server.use(
        http.get(`${catPath}/bloodwork-records`, () => HttpResponse.json([record])),
        http.get(`${catPath}/bloodwork-records/${record.id}/health-advice`, () => HttpResponse.json([])),
    );
}

test("別人記的驗血紀錄看不到編輯與刪除", async () => {
    serveRecord(others);
    await openPage(`/bloodwork/${others.id}`);

    expect(await screen.findByText("111 mg/dL")).toBeTruthy();
    expect(screen.queryByRole("link", { name: common.edit })).toBeNull();
    expect(screen.queryByRole("button", { name: common.delete })).toBeNull();
});

test("別人記的驗血紀錄開編輯頁會回詳情頁", async () => {
    serveRecord(others);
    const { pathname } = await openPage(`/bloodwork/${others.id}/edit`);

    await waitFor(() => expect(pathname()).toBe(`/bloodwork/${others.id}`));
});

test("驗血刪除失敗顯示訊息,留在原頁,草稿填到一半的內容還在", async () => {
    serveRecord(draft);
    server.use(failing("delete", `${catPath}/bloodwork-records/${draft.id}`));
    const { actor, pathname } = await openPage(`/bloodwork/${draft.id}`);

    await actor.click(await screen.findByRole("button", { name: common.edit }));
    await actor.clear(glucose());
    await actor.type(glucose(), "333");
    await actor.click(screen.getByRole("button", { name: common.delete }));
    await actor.click(within(screen.getByRole("dialog")).getByRole("button", { name: common.delete }));

    expect(await screen.findByText(common.deleteFailed)).toBeTruthy();
    expect(pathname()).toBe(`/bloodwork/${draft.id}`);
    expect(glucose().value).toBe("333");
});

test("驗血儲存失敗顯示訊息,留在原頁,填的內容還在", async () => {
    serveRecord(confirmed);
    server.use(failing("patch", `${catPath}/bloodwork-records/${confirmed.id}`));
    const { actor, pathname } = await openPage(`/bloodwork/${confirmed.id}/edit`);

    await screen.findByRole("button", { name: common.save });
    await actor.clear(glucose());
    await actor.type(glucose(), "333");
    await actor.click(screen.getByRole("button", { name: common.save }));

    expect(await screen.findByText(blood.saveFailed)).toBeTruthy();
    expect(pathname()).toBe(`/bloodwork/${confirmed.id}/edit`);
    expect(glucose().value).toBe("333");
});
