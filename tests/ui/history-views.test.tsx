import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { messages } from "@/i18n/messages";
import { cat, catPath } from "./api";
import { openPage } from "./render";
import { server } from "./setup";

const { history, timeline, layout } = messages.zh;
const COLORS = { bowel: "#b45309", feeding: "#0d9488", vomit: "#16a34a", fluid: "#2563eb", bloodwork: "#9333ea" };
const RGB = {
    visit: "rgb(219, 39, 119)",
    bowel: "rgb(180, 83, 9)",
    feeding: "rgb(13, 148, 136)",
    vomit: "rgb(22, 163, 74)",
    fluid: "rgb(37, 99, 235)",
    bloodwork: "rgb(147, 51, 234)",
    weight: "rgb(17, 24, 39)",
};
const DOT_TYPES = ["bowel", "feeding", "vomit", "fluid", "bloodwork"] as const;
const LEGEND_TYPES = ["weight", "bowel", "feeding", "vomit", "fluid", "visit", "bloodwork"] as const;

type Item = { id: string; type: string; occurredAt: string; [key: string]: unknown };

let records: Item[];
let requests: string[];
let failFrom: string | null;

const at = (day: string, time = "07:00") => new Date(`${day}T${time}:00+08:00`).toISOString();
const taipeiDay = (value: string) =>
    new Date(Date.parse(value) + 8 * 3_600_000).toISOString().slice(0, 10);
const bowel = (id: string, occurredAt: string, isAbnormal = false): Item => ({
    id,
    type: "bowel",
    occurredAt,
    stoolType: "normal",
    isAbnormal,
});
const vomit = (id: string, occurredAt: string, vomitType = "hairball"): Item => ({
    id,
    type: "vomit",
    occurredAt,
    vomitType,
    vomitTypeOther: null,
});
const weight = (id: string, day: string, weightGrams: number): Item => ({
    id,
    type: "weight",
    occurredAt: at(day, "07:02"),
    weightGrams,
    method: "catScale",
});
const fewKinds = (): Item[] => [
    bowel("b1", at("2026-12-21"), true),
    bowel("b2", at("2026-12-01")),
    vomit("v1", at("2026-12-10")),
];
const allKinds = (): Item[] => [
    bowel("b1", at("2026-12-21", "07:05"), true),
    { id: "fe1", type: "feeding", occurredAt: at("2026-12-21", "07:02"), foodType: "dry", foodOther: null, grams: 10, servings: null },
    vomit("v1", at("2026-12-21", "07:04"), "bile"),
    { id: "f1", type: "fluid", occurredAt: at("2026-12-21", "07:03"), site: "right", siteOther: null, volumeMl: 90 },
    { id: "bw1", type: "bloodwork", occurredAt: at("2026-12-21", "07:01"), status: "confirmed" },
    weight("w1", "2026-12-05", 4000),
    weight("w2", "2026-12-15", 4200),
    weight("w3", "2026-12-21", 4300),
    vomit("v2", at("2026-11-15")),
];

beforeEach(() => {
    vi.stubEnv("TZ", "Asia/Taipei");
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-21T12:00:00+08:00"));
    records = fewKinds();
    requests = [];
    failFrom = null;
    server.use(
        http.get(`${catPath}/timeline`, ({ request }) => {
            const { searchParams } = new URL(request.url);
            const from = searchParams.get("from")!;
            const to = searchParams.get("to")!;
            requests.push(`${from}..${to}`);
            if (from === failFrom) return HttpResponse.json({}, { status: 500 });
            const sorted = [...records].sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));
            const days = sorted.map((item) => taipeiDay(item.occurredAt));
            return HttpResponse.json({
                items: sorted.filter((_, i) => days[i]! >= from && days[i]! <= to),
                previousDate: days.filter((day) => day < from).sort().at(-1) ?? null,
            });
        }),
    );
});

afterEach(() => {
    vi.unstubAllEnvs();
    vi.useRealTimers();
});

const open = (query = "") => openPage(`/history?catId=${cat.id}${query}`);
const button = (name: string) => screen.getByRole<HTMLButtonElement>("button", { name });
const pressed = (name: string) => button(name).getAttribute("aria-pressed");
const dot = (type: string, day: string) =>
    document.querySelector(`svg circle[data-type="${type}"][data-day="${day}"]`);
const calendarDay = (day: string) => document.querySelector<HTMLButtonElement>(`button[data-day="${day}"]`)!;
const calendarDots = (day: string) => Array.from(calendarDay(day).querySelectorAll<HTMLElement>("[data-type]"));
const region = () => screen.queryByRole("region", { name: history.dayRecords });
const dayLinks = () => within(region()!).queryAllByRole("link");
const legend = () => screen.getByRole("list", { name: history.legend });
const legendTexts = () => within(legend()).getAllByRole("listitem").map((item) => item.textContent);
const legendColors = () =>
    Array.from(legend().querySelectorAll<HTMLElement>("li > span")).map((span) => span.style.backgroundColor);
const rangeText = () => screen.getByTestId("chart-range").textContent;
const range = (from: string, to = "2026-12-21") => `${from} ${history.rangeSeparator} ${to}`;

test("切換看法時篩選不變", async () => {
    const { actor } = await open();
    await actor.click(await screen.findByRole("button", { name: timeline.bowel }));
    for (const view of [history.chart, history.calendar, history.list, history.calendar]) {
        await actor.click(button(view));
        expect(pressed(view)).toBe("true");
        expect(pressed(timeline.bowel)).toBe("true");
    }
});

test("篩選驗血時 3 種看法都有請 AI 給建議的連結", async () => {
    const { actor } = await open();
    await actor.click(await screen.findByRole("button", { name: timeline.bloodwork }));
    for (const view of [history.list, history.chart, history.calendar]) {
        await actor.click(button(view));
        expect(await screen.findByRole("link", { name: history.askAi })).toBeTruthy();
    }
});

test("線圖的顏色點只在有紀錄的日子,換 3 種期間只打一次 timeline,篩選後只留該類型", async () => {
    const { actor } = await open("&view=chart");
    await waitFor(() => expect(dot("bowel", "2026-12-21")).toBeTruthy());
    expect(rangeText()).toBe(range("2026-11-22"));
    expect(dot("bowel", "2026-12-21")!.getAttribute("fill")).toBe(COLORS.bowel);
    expect(dot("vomit", "2026-12-10")!.getAttribute("fill")).toBe(COLORS.vomit);
    expect(dot("bowel", "2026-12-10")).toBeNull();
    expect(dot("vomit", "2026-12-21")).toBeNull();
    await actor.click(button(history.threeMonths));
    expect(rangeText()).toBe(range("2026-09-23"));
    await actor.click(button(history.oneYear));
    expect(rangeText()).toBe(range("2025-12-22"));
    expect(requests).toHaveLength(1);
    await actor.click(button(timeline.vomit));
    expect(document.querySelectorAll('svg circle[data-type="bowel"]')).toHaveLength(0);
    expect(dot("vomit", "2026-12-10")).toBeTruthy();
    expect(screen.getByTestId("weight-line").getAttribute("opacity")).toBe("0.15");
});

test("線圖的體重線、下緣分列的顏色點與圖例", async () => {
    records = allKinds();
    await open("&view=chart");
    await waitFor(() => expect(dot("bowel", "2026-12-21")).toBeTruthy());

    const line = screen.getByTestId("weight-line");
    expect(line.getAttribute("opacity")).toBe("1");
    expect(line.querySelectorAll("circle")).toHaveLength(3);
    const points = line
        .querySelector("polyline")!
        .getAttribute("points")!
        .split(" ")
        .map((point) => point.split(",").map(Number));
    expect(points).toHaveLength(3);
    expect(points[0]![0]!).toBeLessThan(points[1]![0]!);
    expect(points[1]![0]!).toBeLessThan(points[2]![0]!);
    expect(points[0]![1]!).toBeGreaterThan(points[1]![1]!);
    expect(points[1]![1]!).toBeGreaterThan(points[2]![1]!);

    const rows = DOT_TYPES.map((type) => {
        expect(dot(type, "2026-12-21")!.getAttribute("fill")).toBe(COLORS[type]);
        expect(dot(type, "2026-12-20")).toBeNull();
        return Number(dot(type, "2026-12-21")!.getAttribute("cy"));
    });
    expect(new Set(rows).size).toBe(5);
    expect(Math.min(...rows)).toBeGreaterThan(Math.max(...points.map((point) => point[1]!)));

    expect(legendTexts()).toEqual(
        LEGEND_TYPES.map((type) => timeline[type]),
    );
    expect(legendColors()).toEqual(LEGEND_TYPES.map((type) => RGB[type]));
});

test("月曆的顏色點、圖例與沒有紀錄的日子", async () => {
    records = allKinds();
    await open("&view=calendar");
    await waitFor(() => expect(calendarDots("2026-12-21")).toHaveLength(6));

    for (const type of [...DOT_TYPES, "weight"] as const) {
        expect(
            calendarDay("2026-12-21").querySelector<HTMLElement>(`[data-type="${type}"]`)!.style.backgroundColor,
        ).toBe(RGB[type]);
    }
    expect(calendarDots("2026-12-05").map((item) => item.dataset.type)).toEqual(["weight"]);
    expect(calendarDots("2026-12-20")).toHaveLength(0);
    expect(calendarDay("2026-12-21").className).toContain("bg-red-100");
    expect(legendTexts()).toEqual(
        (["bowel", "feeding", "vomit", "fluid", "weight", "visit", "bloodwork"] as const).map((type) => timeline[type]),
    );
    expect(screen.getByText(history.abnormalHint)).toBeTruthy();
});

test("月曆異常紅底、未來與第一筆以前不能點、換月與點某一天", async () => {
    records = [...fewKinds(), bowel("b3", at("2026-11-30")), bowel("b4", at("2026-11-05"))];
    const { actor } = await open("&view=calendar");
    await waitFor(() => expect(button(history.previousMonth).disabled).toBe(false));
    expect(calendarDay("2026-12-21").className).toContain("bg-red-100");
    expect(calendarDay("2026-12-01").className).not.toContain("bg-red-100");
    expect(calendarDots("2026-12-10").map((item) => item.dataset.type)).toEqual(["vomit"]);
    expect(calendarDots("2026-12-11")).toHaveLength(0);
    expect(calendarDay("2026-12-22").disabled).toBe(true);
    expect(button(history.nextMonth).disabled).toBe(true);

    await actor.click(button(history.previousMonth));
    expect(screen.getByText("2026 年 11 月")).toBeTruthy();
    expect(calendarDay("2026-11-30").getAttribute("aria-pressed")).toBe("true");
    await waitFor(() => expect(dayLinks()).toHaveLength(1));
    await waitFor(() => expect(button(history.previousMonth).disabled).toBe(true));
    expect(calendarDay("2026-11-04").disabled).toBe(true);
    expect(calendarDay("2026-11-05").disabled).toBe(false);
    await actor.click(calendarDay("2026-11-15"));
    expect(screen.getByText(history.noneThisDay)).toBeTruthy();

    await actor.click(button(history.nextMonth));
    expect(calendarDay("2026-12-21").getAttribute("aria-pressed")).toBe("true");
    await actor.click(calendarDay("2026-12-01"));
    await waitFor(() => expect(dayLinks()).toHaveLength(1));
    expect(dayLinks()[0]!.textContent).toContain("07:00");
});

test("月曆期間外的那一天遇到查詢失敗時,仍看得到錯誤與重試", async () => {
    records = [...fewKinds(), bowel("b4", at("2026-11-05"))];
    failFrom = "2026-11-01";
    const { actor } = await open("&view=calendar");
    await waitFor(() => expect(button(history.previousMonth).disabled).toBe(false));
    await actor.click(button(history.previousMonth));
    expect(await screen.findByText(history.loadFailed, {}, { timeout: 5000 })).toBeTruthy();
    expect(button("點擊重試")).toBeTruthy();
});

test("沒有體重時線圖的其他點照樣顯示", async () => {
    await open("&view=chart");
    await waitFor(() => expect(dot("bowel", "2026-12-21")).toBeTruthy());
    expect(dot("vomit", "2026-12-10")).toBeTruthy();
});

test("網址的期間超出範圍時收回限制內,期間外的那一天不顯示紀錄", async () => {
    await open("&view=chart&span=1000&end=1000000000&day=2020-01-01");
    await waitFor(() => expect(dot("vomit", "2026-12-10")).toBeTruthy());
    expect(rangeText()).toBe(range("2025-12-22"));
    expect(region()).toBeNull();
});

test("網址的結束日早於下限時收回到最早可選的期間", async () => {
    await open("&view=chart&end=-1000000000");
    await waitFor(() => expect(rangeText()).toBe(range("1970-01-01", "1970-01-30")));
});

test.each(["chart", "calendar"])("%s 選定那一天列出全部紀錄,篩選後只列該類型", async (view) => {
    records = allKinds();
    const { actor } = await open(`&view=${view}`);
    await waitFor(() => expect(dayLinks()).toHaveLength(6));
    for (const [type, path] of [
        ["bowel", "bowel"],
        ["feeding", "feeding"],
        ["vomit", "vomit"],
        ["fluid", "fluid-injection"],
        ["weight", "weight"],
        ["bloodwork", "bloodwork"],
    ] as const) {
        await actor.click(button(timeline[type]));
        expect(dayLinks()).toHaveLength(1);
        expect(dayLinks()[0]!.getAttribute("href")).toMatch(new RegExp(`^/${path}/`));
    }
});

test("網址帶未來的月份時停在本月", async () => {
    await open("&view=calendar&month=2027-03");
    expect(await screen.findByText("2026 年 12 月")).toBeTruthy();
    expect(button(history.nextMonth).disabled).toBe(true);
});

test.each(["chart", "calendar"])("%s 顯示一段期間只呼叫一次 timeline", async (view) => {
    records = allKinds();
    const { actor } = await open(`&view=${view}`);
    await waitFor(() => expect(dayLinks()).toHaveLength(6));
    expect(requests).toHaveLength(1);
    if (view !== "calendar") return;
    await actor.click(button(history.previousMonth));
    await waitFor(() => expect(calendarDots("2026-11-15")).toHaveLength(1));
    expect(requests).toHaveLength(2);
});

test("漢堡選單只留歷史紀錄", async () => {
    const { actor } = await openPage("/");
    await actor.click(await screen.findByRole("button", { name: layout.openMenu }));
    expect(screen.getByRole("link", { name: history.title })).toBeTruthy();
    expect(
        screen.queryAllByRole("link", { name: /排便歷史|體重歷史|點滴歷史|驗血歷史|圖表|日曆|月曆/ }),
    ).toHaveLength(0);
});
