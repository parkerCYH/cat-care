import { screen, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { expect, onTestFinished, test } from "vitest";
import { AXIOS_INSTANCE } from "@/api/mutator";
import { messages } from "@/i18n/messages";
import { cat, catPath, failing, user as player } from "./api";
import { openPage } from "./render";
import { server } from "./setup";

const { common, blood, cats } = messages.zh;

const draft = { id: "blood-1", recordedAt: "2026-01-02T03:04:00.000Z", status: "draft", recordedBy: player.id };

const emailInput = () => document.querySelector<HTMLInputElement>("#email")!;

async function invite(status: number, message: string) {
    server.use(http.post(`${catPath}/players`, () => HttpResponse.json({}, { status })));
    const { actor, pathname } = await openPage(`/cats/${cat.id}/invite`);
    await actor.type(emailInput(), "nobody@example.com");
    await actor.click(screen.getByRole("button", { name: cats.sendInvite }));

    expect(await screen.findByText(message)).toBeTruthy();
    expect(pathname()).toBe(`/cats/${cat.id}/invite`);
    expect(emailInput().value).toBe("nobody@example.com");
}

test("邀請失敗", async () => {
    await invite(500, cats.inviteFailed);
});

test("邀請查無帳號", async () => {
    await invite(404, cats.accountNotFound);
});

test("轉移失敗", async () => {
    server.use(failing("put", `${catPath}/chip-player`));
    const { actor, pathname } = await openPage(`/cats/${cat.id}/transfer-chip`);
    await screen.findByRole("option", { name: `${player.name} (${player.email})` });
    const select = document.querySelector("select")!;
    await actor.selectOptions(select, player.email);
    await actor.click(screen.getByRole("button", { name: cats.confirmTransfer }));

    expect(await screen.findByText(cats.transferFailed)).toBeTruthy();
    expect(pathname()).toBe(`/cats/${cat.id}/transfer-chip`);
    expect(select.value).toBe(player.email);
});

test("退出被擋下", async () => {
    server.use(
        http.get(catPath, () => HttpResponse.json({ ...cat, chipPlayerId: player.id })),
        http.delete(`${catPath}/players/me`, () => HttpResponse.json({ error: "chip_holder" }, { status: 409 })),
    );
    const { actor, pathname } = await openPage(`/cats/${cat.id}`);
    await actor.click(await screen.findByRole("button", { name: cats.leave }));
    const dialog = screen.getByText(cats.leaveTitle).closest("dialog")!;
    await actor.click(within(dialog).getByRole("button", { name: cats.confirmLeave }));

    expect(await within(dialog).findByText(cats.chipHolderError)).toBeTruthy();
    expect(dialog.open).toBe(true);
    expect(pathname()).toBe(`/cats/${cat.id}`);
});

test("照片辨識失敗", async () => {
    server.use(failing("post", `${catPath}/bloodwork-records/recognize`));
    const { actor, pathname } = await openPage("/bloodwork/photo");
    await screen.findByRole("button", { name: new RegExp(blood.pickPhoto) });
    const { adapter, baseURL } = AXIOS_INSTANCE.defaults;
    Object.assign(AXIOS_INSTANCE.defaults, { adapter: "fetch", baseURL: location.origin });
    onTestFinished(() => {
        Object.assign(AXIOS_INSTANCE.defaults, { adapter, baseURL });
    });
    const input = document.querySelector<HTMLInputElement>('input[type="file"]')!;
    await actor.upload(input, new File(["x"], "report.png", { type: "image/png" }));

    expect(await screen.findByText(blood.recognizeFailed)).toBeTruthy();
    expect(pathname()).toBe("/bloodwork/photo");
});

test("驗血確認失敗", async () => {
    server.use(
        http.get(`${catPath}/bloodwork-records`, () => HttpResponse.json([draft])),
        http.get(`${catPath}/bloodwork-records/${draft.id}/health-advice`, () => HttpResponse.json([])),
        failing("patch", `${catPath}/bloodwork-records/${draft.id}`),
    );
    const { actor, pathname } = await openPage(`/bloodwork/${draft.id}`);
    await actor.click(await screen.findByRole("button", { name: common.edit }));
    const value = document.querySelector<HTMLInputElement>('form input[type="number"]')!;
    await actor.type(value, "5");
    await actor.click(screen.getByRole("button", { name: blood.confirmSubmit }));

    expect(await screen.findByText(blood.confirmFailed)).toBeTruthy();
    expect(pathname()).toBe(`/bloodwork/${draft.id}`);
    expect(value.value).toBe("5");
});

test("過去建議載入失敗", async () => {
    server.use(
        http.get(`${catPath}/bloodwork-records`, () => HttpResponse.json([draft])),
        failing("get", `${catPath}/bloodwork-records/${draft.id}/health-advice`),
    );
    const { pathname } = await openPage(`/bloodwork/${draft.id}`);

    expect(await screen.findByText(blood.adviceLoadFailed)).toBeTruthy();
    expect(pathname()).toBe(`/bloodwork/${draft.id}`);
});

test("取得建議失敗", async () => {
    server.use(failing("post", `${catPath}/bloodwork-records/health-advice`));
    const { pathname } = await openPage("/bloodwork/health-advice", { bloodworkRecordIds: [draft.id] });

    expect(await screen.findByText(blood.adviceFailed)).toBeTruthy();
    expect(pathname()).toBe("/bloodwork/health-advice");
});
