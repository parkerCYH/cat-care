import { fireEvent, renderHook, screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { act } from "react";
import { afterEach, beforeEach, expect, test } from "vitest";
import { useChooseLanguage } from "@/i18n/language";
import { messages } from "@/i18n/messages";
import { fromDayNumber, todayInTaipei, toDayNumber, toTaipeiDateParam } from "@/lib/date";
import { catPath, failing } from "./api";
import { openPage } from "./render";
import { server } from "./setup";

const { summary } = messages.zh;
const today = todayInTaipei();
const daysAgo = (days: number) => fromDayNumber(toDayNumber(today) - days);
const at = (days: number) => `${daysAgo(days)}T04:00:00.000Z`;
const since = (days: number) => `${daysAgo(days)} ~ ${today}`;

const visitRecord = (id: string, days: number, vetAdvice: string) => ({
    id,
    visitDate: daysAgo(days),
    vetAdvice,
    medication: "益生菌",
});

const items = [
    { type: "weight", id: "w1", occurredAt: at(40), weightGrams: 4500 },
    { type: "weight", id: "w2", occurredAt: at(2), weightGrams: 4200 },
    { type: "bowel", id: "b1", occurredAt: at(40), isAbnormal: true },
    { type: "bowel", id: "b2", occurredAt: at(6), isAbnormal: false },
    { type: "vomit", id: "v1", occurredAt: at(40), vomitType: "other", vomitTypeOther: "草" },
    { type: "fluid", id: "f1", occurredAt: at(5), volumeMl: 100 },
];

function serveVisits(records: unknown[]) {
    server.use(http.get(`${catPath}/visit-records`, () => HttpResponse.json(records)));
}

function serveItems(list: { occurredAt: string }[]) {
    server.use(
        http.get(`${catPath}/timeline`, ({ request }) => {
            const params = new URL(request.url).searchParams;
            return HttpResponse.json({
                items: list.filter((item) => {
                    const date = toTaipeiDateParam(item.occurredAt);
                    return date >= params.get("from")! && date <= params.get("to")!;
                }),
                previousDate: null,
            });
        }),
    );
}

function chooseLanguage(language: "zh" | "en") {
    const { result } = renderHook(() => useChooseLanguage());
    act(() => result.current(language));
}

beforeEach(() => {
    serveVisits([visitRecord("old", 60, "舊的叮嚀"), visitRecord("new", 10, "多喝水")]);
    serveItems(items);
});
afterEach(() => chooseLanguage("zh"));

const text = () => document.body.textContent;

test("歷史頁的按鈕進得到摘要頁", async () => {
    const { actor, pathname } = await openPage("/history");
    await actor.click(await screen.findByRole("link", { name: new RegExp(summary.button) }));
    expect(pathname()).toBe("/summary");
    expect(await screen.findByRole("heading", { name: summary.title })).toBeTruthy();
});

test("有就醫紀錄時從最近一次就醫起算,看得到獸醫的話和用藥", async () => {
    await openPage("/summary");
    expect(await screen.findByText(since(10))).toBeTruthy();
    expect(await screen.findByText("多喝水")).toBeTruthy();
    expect(screen.getByText("益生菌")).toBeTruthy();
    expect(screen.getByRole("heading", { name: `${summary.lastVisit} ${daysAgo(10)}` })).toBeTruthy();
    expect(screen.queryByText(summary.clipped)).toBeNull();
});

test("沒有就醫紀錄時預設最近 3 個月", async () => {
    serveVisits([]);
    await openPage("/summary");
    expect(await screen.findByText(since(89))).toBeTruthy();
    expect(screen.getByRole("option", { name: summary.recent })).toBeTruthy();
});

test("最近一次就醫超過 366 天時整理最近 366 天並寫明", async () => {
    serveVisits([visitRecord("old", 500, "很久以前")]);
    await openPage("/summary");
    expect(await screen.findByText(since(365))).toBeTruthy();
    expect(screen.getByText(summary.clipped)).toBeTruthy();
});

test("改選別次就醫紀錄或自己選日期,每一項跟著變", async () => {
    const { actor } = await openPage("/summary");
    await screen.findByText("4.20");
    expect(text()).not.toContain("4.50");
    expect(text()).toContain("異常 0 次");
    expect(text()).toContain("最久隔 6 天");
    expect(text()).not.toContain("草 1 次");

    await actor.selectOptions(screen.getByRole("combobox"), "old");
    expect(await screen.findByText(since(60))).toBeTruthy();
    await waitFor(() => expect(text()).toContain("-0.30 kg"));
    expect(text()).toContain("異常 1 次");
    expect(text()).toContain("平均 34.0 天一次");
    expect(text()).toContain("最久隔 34 天");
    expect(text()).toContain("草 1 次");

    await actor.selectOptions(screen.getByRole("combobox"), "custom");
    expect(await screen.findByText(since(89))).toBeTruthy();
    fireEvent.change(screen.getByLabelText(summary.custom, { selector: "input" }), { target: { value: daysAgo(3) } });
    expect(await screen.findByText(since(3))).toBeTruthy();
    await waitFor(() => expect(screen.getAllByText(summary.none)).toHaveLength(5));
    expect(text()).toContain("4.20");
    expect(text()).not.toContain("共 100 mL");
});

test("改選期間後驗血跟著變", async () => {
    const record = (id: string, days: number, bun: number) => ({ id, recordedAt: at(days), status: "confirmed", bun });
    server.use(
        http.get(`${catPath}/bloodwork-records`, () =>
            HttpResponse.json([record("a", 40, 22), record("b", 5, 33)]),
        ),
    );
    const { actor } = await openPage("/summary");
    expect(await screen.findByRole("cell", { name: "33" })).toBeTruthy();
    expect(screen.queryByRole("cell", { name: "22" })).toBeNull();

    await actor.selectOptions(screen.getByRole("combobox"), "old");
    expect(await screen.findByRole("cell", { name: "22" })).toBeTruthy();
    expect(screen.getByRole("cell", { name: "33" })).toBeTruthy();

    await actor.selectOptions(screen.getByRole("combobox"), "custom");
    fireEvent.change(screen.getByLabelText(summary.custom, { selector: "input" }), { target: { value: daysAgo(3) } });
    expect(await screen.findByText(since(3))).toBeTruthy();
    await waitFor(() => expect(screen.queryByRole("cell", { name: "33" })).toBeNull());
    expect(screen.queryByRole("cell", { name: "22" })).toBeNull();
});

const feeding = (id: string, days: number, food: string, grams: number | null, portions: number | null) =>
    ({ type: "feeding", id, occurredAt: at(days), food, foodOther: null, grams, portions });
const feedings = [
    feeding("e1", 2, "dry", 10, null),
    feeding("e2", 3, "dry", 15, null),
    feeding("e3", 4, "can", null, 1),
    feeding("e4", 4, "can", null, 0.5),
    feeding("e5", 5, "pouch", null, 1),
    feeding("e6", 30, "treat", null, 2),
];

test("餵食只算期間內,列出有的種類,中英文跟著換", async () => {
    serveItems(feedings);
    await openPage("/summary");
    expect(await screen.findByText(summary.dryGiven(2, 25))).toBeTruthy();
    expect(screen.getByText("給了 1.5 份")).toBeTruthy();
    expect(screen.getByText("給了 1 份")).toBeTruthy();
    expect(screen.queryByText(messages.zh.feeding.foods.treat)).toBeNull();
    chooseLanguage("en");
    expect(screen.getByRole("heading", { name: messages.en.timeline.feeding })).toBeTruthy();
    expect(screen.getByText("Given 2 times, 25 g in total")).toBeTruthy();
    expect(screen.getByText("Given 1.5 servings")).toBeTruthy();
    expect(screen.getByText(messages.en.feeding.foods.can)).toBeTruthy();
    expect(text()).not.toContain("給了");
});

test("體重只有一筆時只顯示那一筆", async () => {
    serveItems(items.filter((item) => item.id === "w2"));
    await openPage("/summary");
    expect(await screen.findByText("4.20")).toBeTruthy();
    expect(text()).not.toContain(summary.weightFrom("4.20"));
});

test("沒有紀錄的項目看得到說明", async () => {
    serveItems([]);
    await openPage("/summary");
    await waitFor(() => expect(screen.getAllByText(summary.none)).toHaveLength(6));
});

test("驗血只放已確認的最近兩次", async () => {
    const record = (id: string, days: number, status: string, bun: number) => ({ id, recordedAt: at(days), status, bun });
    server.use(
        http.get(`${catPath}/bloodwork-records`, () =>
            HttpResponse.json([
                record("a", 8, "confirmed", 11),
                record("b", 5, "confirmed", 22),
                record("c", 3, "confirmed", 33),
                record("d", 1, "draft", 99),
            ]),
        ),
    );
    await openPage("/summary");
    expect(await screen.findByRole("cell", { name: "33" })).toBeTruthy();
    expect(screen.getByRole("cell", { name: "22" })).toBeTruthy();
    expect(screen.queryByRole("cell", { name: "11" })).toBeNull();
    expect(screen.queryByRole("cell", { name: "99" })).toBeNull();
});

test.each(["visit-records", "timeline", "bloodwork-records"])("%s 載入失敗時看得到錯誤和重試", async (path) => {
    server.use(failing("get", `${catPath}/${path}`));
    await openPage("/summary");
    expect(await screen.findByText(summary.loadFailed)).toBeTruthy();
    expect(screen.getByRole("button", { name: /重試/ })).toBeTruthy();
    expect(screen.queryByText(summary.none)).toBeNull();
});

test("貓清單載入失敗與沒有貓", async () => {
    server.use(failing("get", "*/api/v1/cat-care/cats"));
    await openPage("/summary");
    expect(await screen.findByText(messages.zh.history.loadFailed)).toBeTruthy();
    server.use(http.get("*/api/v1/cat-care/cats", () => HttpResponse.json([])));
    await act(() => screen.getByRole("button", { name: /重試/ }).click());
    expect(await screen.findByText(messages.zh.history.noCats)).toBeTruthy();
});

test("切換中英文,文字換成對的語言", async () => {
    await openPage("/summary");
    expect(await screen.findByRole("heading", { name: summary.title })).toBeTruthy();
    chooseLanguage("en");
    expect(screen.getByRole("heading", { name: messages.en.summary.title })).toBeTruthy();
    expect(await screen.findByRole("heading", { name: messages.en.summary.weight })).toBeTruthy();
    expect(text()).not.toContain(summary.weight);
});
