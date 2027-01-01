import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, test } from "vitest";
import { messages } from "@/i18n/messages";
import { cat, catPath, user as player } from "./api";
import { openPage } from "./render";
import { server } from "./setup";

const { zh, en } = messages;
const atLimit = "貓".repeat(2000);
const overLimit = "貓".repeat(2001);
const record = {
    id: "r-1",
    recordedBy: player.id,
    measuredBy: player.id,
    injectedBy: player.id,
    recordedAt: "2026-01-02T03:04:00.000Z",
    measuredAt: "2026-01-02T03:04:00.000Z",
    injectedAt: "2026-01-02T03:04:00.000Z",
    stoolType: "hard",
    isAbnormal: false,
    vomitType: "hairball",
    weightGrams: 4000,
    method: null,
    site: "nape",
    volumeMl: 10,
    fluidType: "normalSaline",
    notes: overLimit,
};

beforeEach(() => {
    server.use(
        http.get("*/api/v1/cat-care/cats", () => HttpResponse.json([{ ...cat, notes: overLimit }])),
        http.get(catPath, () => HttpResponse.json({ ...cat, notes: overLimit })),
        ...["bowel-movements", "vomit-records", "weight-records", "fluid-injections"].map((path) =>
            http.get(`${catPath}/${path}`, () => HttpResponse.json([record])),
        ),
        http.get(`${catPath}/conversations/talk-1/messages`, () => HttpResponse.json([])),
    );
});

const textarea = () => document.querySelector("textarea")!;
const submit = () => document.querySelector<HTMLButtonElement>('form button[type="submit"]')!;

async function expectLimit(field: () => HTMLTextAreaElement | HTMLInputElement) {
    fireEvent.change(field(), { target: { value: overLimit } });
    expect(screen.getByRole("alert").textContent).toBe(zh.common.textTooLong);
    expect(submit().disabled).toBe(true);
    expect(field().value).toBe(overLimit);
    fireEvent.change(field(), { target: { value: atLimit } });
    expect(screen.queryByRole("alert")).toBeNull();
    await waitFor(() => expect(submit().disabled).toBe(false));
}

describe("備註字數上限", () => {
    test.each(["/bowel/new", "/vomit/new", "/fluid-injection/new", "/weight/new", "/cats/new"])("新增 %s", async (path) => {
        await openPage(path);
        await waitFor(() => expect(textarea()).toBeTruthy());
        await expectLimit(textarea);
    });

    test.each(["/bowel/r-1/edit", "/vomit/r-1/edit", "/fluid-injection/r-1/edit", "/weight/r-1/edit", `/cats/${cat.id}/edit`])(
        "編輯 %s 帶出超過上限的全文且要改短才能存",
        async (path) => {
            await openPage(path);
            await waitFor(() => expect(textarea()?.value).toBe(overLimit));
            expect(screen.getByRole("alert").textContent).toBe(zh.common.textTooLong);
            expect(submit().disabled).toBe(true);
            await expectLimit(textarea);
        },
    );
});

test("聊天超過上限", async () => {
    await openPage(`/chat/${cat.id}/talk-1`);
    const input = () => screen.getByPlaceholderText<HTMLInputElement>(zh.chat.placeholder);
    await waitFor(() => expect(input()).toBeTruthy());
    await expectLimit(input);
});

test("切換中英文,說明跟著換", async () => {
    const { actor } = await openPage(`/chat/${cat.id}/talk-1`);
    await waitFor(() => expect(screen.getByPlaceholderText(zh.chat.placeholder)).toBeTruthy());
    fireEvent.change(screen.getByPlaceholderText(zh.chat.placeholder), { target: { value: overLimit } });
    expect(screen.getByRole("alert").textContent).toBe(zh.common.textTooLong);

    const switchTo = async (from: typeof zh, name: string, to: typeof zh) => {
        await actor.click(screen.getByRole("button", { name: from.layout.openMenu }));
        await actor.click(screen.getByRole("button", { name: from.settings.title }));
        await actor.click(screen.getByRole("button", { name }));
        await actor.click(within(screen.getByRole("dialog")).getByRole("button", { name: to.settings.close }));
    };

    await switchTo(zh, "English", en);
    expect(screen.getByRole("alert").textContent).toBe(en.common.textTooLong);
    await switchTo(en, "中文", zh);
    expect(screen.getByRole("alert").textContent).toBe(zh.common.textTooLong);
});
