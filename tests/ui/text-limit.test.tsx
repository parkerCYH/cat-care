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
    food: "can",
    foodOther: null,
    grams: null,
    portions: 1,
    fluidType: "normalSaline",
    notes: overLimit,
};

beforeEach(() => {
    server.use(
        http.get("*/api/v1/cat-care/cats", () => HttpResponse.json([{ ...cat, notes: overLimit }])),
        http.get(catPath, () => HttpResponse.json({ ...cat, notes: overLimit })),
        ...["bowel-movements", "vomit-records", "weight-records", "fluid-injections", "feeding-records"].map((path) =>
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

    test.each(["/bowel/r-1/edit", "/vomit/r-1/edit", "/fluid-injection/r-1/edit", "/weight/r-1/edit", "/feeding/r-1/edit", `/cats/${cat.id}/edit`])(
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

test("新增餵食的備註", async () => {
    const { actor } = await openPage("/feeding/new");
    await actor.click(await screen.findByRole("button", { name: zh.feeding.foods.can }));
    await expectLimit(textarea);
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

const shortAt = "貓".repeat(100);
const shortOver = "貓".repeat(101);
const otherRecord = { ...record, notes: null, vomitType: "other", vomitTypeOther: shortOver, site: "other", siteOther: shortOver, fluidType: "other", fluidTypeOther: shortOver, food: "other", foodOther: shortOver };

const byName = (name: string) => () => document.querySelector<HTMLInputElement>(`input[name="${name}"]`)!;

async function expectShortLimit(field: () => HTMLInputElement) {
    fireEvent.change(field(), { target: { value: shortOver } });
    expect(screen.getByRole("alert").textContent).toBe(zh.common.shortTextTooLong);
    expect(submit().disabled).toBe(true);
    expect(field().value).toBe(shortOver);
    fireEvent.change(field(), { target: { value: shortAt } });
    expect(screen.queryByRole("alert")).toBeNull();
    await waitFor(() => expect(submit().disabled).toBe(false));
}

describe("名字與其他說明字數上限", () => {
    beforeEach(() => {
        server.use(
            http.get("*/api/v1/cat-care/cats", () => HttpResponse.json([{ ...cat, name: shortOver }])),
            http.get(catPath, () => HttpResponse.json({ ...cat, name: shortOver })),
            ...["vomit-records", "fluid-injections", "feeding-records"].map((path) => http.get(`${catPath}/${path}`, () => HttpResponse.json([otherRecord]))),
        );
    });

    test("新增貓咪名字", async () => {
        await openPage("/cats/new");
        await waitFor(() => expect(byName("name")()).toBeTruthy());
        await expectShortLimit(byName("name"));
    });

    test("送出失敗過一次後,名字填 101 字只看得到字數說明", async () => {
        await openPage("/cats/new");
        await waitFor(() => expect(byName("name")()).toBeTruthy());
        fireEvent.click(submit());
        await waitFor(() => expect(screen.getByText(zh.cats.errors.nameRequired)).toBeTruthy());
        fireEvent.change(byName("name")(), { target: { value: shortOver } });
        await waitFor(() => expect(screen.queryByText(zh.cats.errors.nameRequired)).toBeNull());
        expect(screen.getByRole("alert").textContent).toBe(zh.common.shortTextTooLong);
    });

    test.each([
        ["/vomit/new", "vomitType", "vomitTypeOther"],
        ["/fluid-injection/new", "fluidType", "fluidTypeOther"],
    ])("新增 %s 的其他說明", async (path, select, name) => {
        await openPage(path);
        await waitFor(() => expect(document.querySelector(`select[name="${select}"]`)).toBeTruthy());
        fireEvent.change(document.querySelector(`select[name="${select}"]`)!, { target: { value: "other" } });
        await expectShortLimit(byName(name));
    });

    test("新增點滴的其他部位", async () => {
        const { actor } = await openPage("/fluid-injection/new");
        await waitFor(() => expect(screen.getByRole("button", { name: zh.fluid.sites.other })).toBeTruthy());
        await actor.click(screen.getByRole("button", { name: zh.fluid.sites.other }));
        await expectShortLimit(byName("siteOther"));
    });

    const foodOther = () => screen.getByLabelText<HTMLInputElement>(zh.feeding.foodOther);

    test("新增餵食的其他說明", async () => {
        const { actor } = await openPage("/feeding/new");
        await actor.click(await screen.findByRole("button", { name: zh.feeding.foods.other }));
        await expectShortLimit(foodOther);
    });

    test("編輯餵食帶出超過上限的其他說明且要改短才能存", async () => {
        await openPage("/feeding/r-1/edit");
        await waitFor(() => expect(foodOther().value).toBe(shortOver));
        expect(submit().disabled).toBe(true);
        await expectShortLimit(foodOther);
    });

    test.each([
        [`/cats/${cat.id}/edit`, ["name"]],
        ["/vomit/r-1/edit", ["vomitTypeOther"]],
        ["/fluid-injection/r-1/edit", ["siteOther", "fluidTypeOther"]],
    ])("編輯 %s 帶出超過上限的全文且要改短才能存", async (path, names) => {
        await openPage(path);
        await waitFor(() => expect(byName(names[0]!)()?.value).toBe(shortOver));
        expect(screen.getAllByRole("alert")).toHaveLength(names.length);
        expect(submit().disabled).toBe(true);
        for (const name of names.slice(1)) fireEvent.change(byName(name)(), { target: { value: shortAt } });
        await expectShortLimit(byName(names[0]!));
        for (const name of names.slice(1)) await expectShortLimit(byName(name));
    });

    test("切換中英文,說明跟著換", async () => {
        const { actor } = await openPage("/cats/new");
        await waitFor(() => expect(byName("name")()).toBeTruthy());
        fireEvent.change(byName("name")(), { target: { value: shortOver } });
        await actor.click(screen.getByRole("button", { name: zh.layout.openMenu }));
        await actor.click(screen.getByRole("button", { name: zh.settings.title }));
        await actor.click(screen.getByRole("button", { name: "English" }));
        await actor.click(within(screen.getByRole("dialog")).getByRole("button", { name: en.settings.close }));
        expect(screen.getByRole("alert").textContent).toBe(en.common.shortTextTooLong);
    });
});
