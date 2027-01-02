import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { MemoryRouter } from "react-router-dom";
import { expect, test, vi } from "vitest";
import { queryClient } from "@/api/queryClient";
import { messages } from "@/i18n/messages";
import { toDateTimeLocalValue } from "@/lib/date";
import { Landing } from "@/pages/Landing";
import { catPath, user as player } from "./api";
import { openPage } from "./render";
import { server } from "./setup";

const { common, feeding, timeline } = messages.zh;
type Row = Record<string, unknown>;

function serveFeedings(records: Row[] = []) {
    const posts: Row[] = [];
    server.use(
        http.get(`${catPath}/feeding-records`, () => HttpResponse.json(records)),
        http.post(`${catPath}/feeding-records`, async ({ request }) => {
            const body = (await request.json()) as Row;
            posts.push(body);
            records.unshift({ id: "feeding-new", recordedBy: player.id, foodOther: null, grams: null, portions: null, notes: null, ...body });
            return HttpResponse.json(records[0], { status: 201 });
        }),
        http.get(`${catPath}/timeline`, () =>
            HttpResponse.json({
                items: records.map((record) => ({ ...record, type: "feeding", occurredAt: record.recordedAt })),
                previousDate: null,
            }),
        ),
    );
    return posts;
}

const button = (name: string) => screen.getByRole("button", { name }) as HTMLButtonElement;
const food = (key: keyof typeof feeding.foods) => screen.getByRole("button", { name: feeding.foods[key] });
const grams = () => screen.getByLabelText(feeding.grams) as HTMLInputElement;

test("餵食:從首頁按「餵食」到存好,回首頁看得到那一筆", async () => {
    const posts = serveFeedings();
    const { actor, pathname } = await openPage("/");

    await actor.click(await screen.findByRole("link", { name: new RegExp(timeline.feeding) }));
    await waitFor(() => expect(pathname()).toBe("/feeding/new"));
    expect(button(common.save).disabled).toBe(true);
    expect(screen.getByText(feeding.requiredFood)).toBeTruthy();

    await actor.click(food("dry"));
    expect(grams().value).toBe("");
    expect(screen.getByText(feeding.requiredGrams)).toBeTruthy();
    await actor.type(grams(), "10001");
    expect(screen.getByText(feeding.gramsTooLarge)).toBeTruthy();
    expect(button(common.save).disabled).toBe(true);
    await actor.clear(grams());
    await actor.type(grams(), "10");
    await actor.click(button(common.save));

    await waitFor(() => expect(pathname()).toBe("/"));
    expect(await screen.findByText(`${feeding.foods.dry} · 10 g`)).toBeTruthy();
    expect(posts).toMatchObject([{ food: "dry", grams: 10 }]);
    expect(posts[0].portions).toBeUndefined();
});

test("餵食新增:乾糧帶上一次公克數,其他四種填份數預設 1 份,「其他」要寫是什麼", async () => {
    const posts = serveFeedings([
        { id: "f1", food: "can", grams: null, portions: 1, recordedAt: "2026-01-03T00:00:00.000Z" },
        { id: "f2", food: "dry", grams: 12, portions: null, recordedAt: "2026-01-02T00:00:00.000Z" },
    ]);
    const { actor } = await openPage("/feeding/new");

    await actor.click(food("dry"));
    await waitFor(() => expect(grams().value).toBe("12"));
    for (const key of ["can", "pouch", "treat", "other"] as const) {
        await actor.click(food(key));
        expect(screen.getByText(feeding.portionCount(1))).toBeTruthy();
        expect(!!screen.queryByText(feeding.portionHint)).toBe(key === "can" || key === "pouch");
        expect(!!screen.queryByLabelText(feeding.foodOther)).toBe(key === "other");
    }
    expect(button(common.save).disabled).toBe(true);
    expect(screen.getByText(feeding.requiredOther)).toBeTruthy();
    await actor.type(screen.getByLabelText(feeding.foodOther), "雞胸肉");
    await actor.click(button(feeding.less));
    expect(screen.getByText(feeding.portionCount(0.5))).toBeTruthy();
    expect(button(feeding.less).disabled).toBe(true);
    await actor.click(button(feeding.more));
    expect(screen.getByText(feeding.portionCount(1))).toBeTruthy();
    await actor.click(button(feeding.more));
    expect(screen.getByText(feeding.portionCount(1.5))).toBeTruthy();
    await actor.click(button(feeding.less));
    await actor.click(button(feeding.less));
    await actor.click(button(common.save));

    await waitFor(() => expect(posts).toMatchObject([{ food: "other", foodOther: "雞胸肉", portions: 0.5 }]));
    expect(posts[0].grams).toBeUndefined();
});

test("餵食:歷史頁的列表、月曆看得到,線圖選餵食不會壞掉", async () => {
    serveFeedings([
        { id: "f1", food: "pouch", grams: null, portions: 0.5, foodOther: null, recordedAt: new Date().toISOString() },
    ]);
    const row = `${feeding.foods.pouch} · ${feeding.portionCount(0.5)}`;
    for (const view of ["list", "calendar", "chart"]) {
        queryClient.removeQueries({ queryKey: [`/api/v1/cat-care/cats/cat-1/timeline`] });
        await openPage(`/history?type=feeding&view=${view}`);
        expect(await screen.findByText(row)).toBeTruthy();
        cleanup();
    }
});

test("餵食詳細與編輯:沒備註不顯示那一列,清空備註和換種類只送新的數量", async () => {
    const record = {
        id: "f1", catId: "cat-1", food: "dry", foodOther: null, grams: 10, portions: null, notes: "早上", recordedBy: player.id,
        recordedAt: "2026-01-02T03:04:00.000Z",
    };
    serveFeedings([record, { ...record, id: "f2", notes: null }]);
    const patches: Row[] = [];
    server.use(
        http.patch(`${catPath}/feeding-records/f1`, async ({ request }) => {
            patches.push((await request.json()) as Row);
            return HttpResponse.json(record);
        }),
    );

    await openPage("/feeding/f2");
    expect(await screen.findByText("10 g")).toBeTruthy();
    expect(screen.queryByText(common.notes)).toBeNull();
    cleanup();

    const { actor, pathname } = await openPage("/feeding/f1/edit");
    await actor.clear(await screen.findByLabelText(common.notes));
    await actor.click(food("can"));
    await actor.click(button(common.save));

    await waitFor(() => expect(pathname()).toBe("/feeding"));
    expect(patches).toMatchObject([{ food: "can", portions: 1, notes: "" }]);
    expect(patches[0].grams).toBeUndefined();
});

test("餵食新增:時間預設現在", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-03-10T08:30:00+08:00"));
    try {
        const posts = serveFeedings();
        const { actor } = await openPage("/feeding/new");

        expect((screen.getByLabelText(common.time) as HTMLInputElement).value).toBe(toDateTimeLocalValue("2026-03-10T00:30:00.000Z"));
        await actor.click(food("can"));
        await actor.click(button(common.save));

        await waitFor(() => expect(posts).toMatchObject([{ recordedAt: "2026-03-10T00:30:00.000Z" }]));
    } finally {
        vi.useRealTimers();
    }
});

test("餵食詳細:欄位名稱不寫「(選填)」", async () => {
    serveFeedings([
        { id: "f1", food: "can", grams: null, portions: 1, foodOther: null, notes: "早上", recordedAt: "2026-01-02T03:04:00.000Z" },
    ]);
    await openPage("/feeding/f1");

    await screen.findByText("早上");
    const labels = [...document.querySelectorAll("dt")].map((label) => label.textContent);
    expect(labels).toEqual([feeding.food, feeding.amount, common.time, common.notes]);
    expect(labels.join()).not.toMatch(/選填/);
});

test("介紹首頁寫現在有的六種紀錄,中文和英文", async () => {
    const actor = userEvent.setup();
    render(
        <MemoryRouter>
            <Landing />
        </MemoryRouter>,
    );

    expect(screen.getByText("六種紀錄")).toBeTruthy();
    expect(screen.getByText(/排便、體重、餵食、嘔吐、點滴、驗血/)).toBeTruthy();
    await actor.click(button("English"));
    expect(screen.getByText("Six kinds of records")).toBeTruthy();
    expect(screen.getByText(/Bowel movements, weight, feeding/)).toBeTruthy();
    await actor.click(button("中文"));
});
