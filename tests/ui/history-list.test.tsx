import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { messages } from "@/i18n/messages";
import { router } from "@/routes/router";
import { cat, catPath } from "./api";
import { openPage } from "./render";
import { server } from "./setup";

const { history, timeline, blood, common, weight, bowel: bowelText, fluid } = messages.zh;

type Item = { id: string; type: string; occurredAt: string; [key: string]: unknown };

let records: Item[];
let ranges: string[];
let failOlder: boolean;
let catRequests: string[];

const taipeiDay = (value: string) =>
    new Date(Date.parse(value) + 8 * 3_600_000).toISOString().slice(0, 10);
const at = (day: string, time = "12:00:00") => new Date(`${day}T${time}+08:00`).toISOString();
const bowel = (id: string, occurredAt: string, extra: object = {}): Item => ({
    id,
    type: "bowel",
    occurredAt,
    stoolType: "hard",
    isAbnormal: false,
    ...extra,
});
const vomit = (id: string, occurredAt: string): Item => ({
    id,
    type: "vomit",
    occurredAt,
    vomitType: "hairball",
    vomitTypeOther: null,
});
const fiveKinds = (): Item[] => [
    { id: "w", type: "weight", occurredAt: at("2026-12-21", "11:00:00"), weightGrams: 4370, method: "catScale" },
    bowel("b", at("2026-12-21", "10:59:00"), { stoolType: "watery", isAbnormal: true }),
    vomit("v", at("2026-12-21", "10:58:00")),
    { id: "f", type: "fluid", occurredAt: at("2026-12-20"), site: "left", siteOther: null, volumeMl: 137 },
    { id: "bw", type: "bloodwork", occurredAt: at("2026-12-19"), status: "confirmed" },
];

beforeEach(() => {
    vi.stubEnv("TZ", "Asia/Taipei");
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(at("2026-12-21")));
    vi.stubGlobal(
        "IntersectionObserver",
        class {
            constructor(private callback: (entries: { isIntersecting: boolean }[]) => void) {}
            observe() {
                setTimeout(() => this.callback([{ isIntersecting: true }]));
            }
            disconnect() {}
        },
    );
    records = [];
    ranges = [];
    catRequests = [];
    failOlder = false;
    server.events.on("request:start", ({ request }) => {
        const { pathname } = new URL(request.url);
        if (pathname.includes("/cat-care/cats/")) catRequests.push(pathname.split("/").pop()!);
    });
    server.use(
        http.get(`${catPath}/timeline`, ({ request }) => {
            const { searchParams } = new URL(request.url);
            const from = searchParams.get("from")!;
            const to = searchParams.get("to")!;
            ranges.push(`${from}..${to}`);
            if (failOlder && to !== "2026-12-21") return HttpResponse.json({}, { status: 500 });
            const days = records.map((item) => taipeiDay(item.occurredAt));
            return HttpResponse.json({
                items: records.filter((_, i) => days[i]! >= from && days[i]! <= to),
                previousDate: days.filter((day) => day < from).sort().at(-1) ?? null,
            });
        }),
    );
});

afterEach(() => {
    server.events.removeAllListeners();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.useRealTimers();
});

const open = (query = "") => openPage(`/history?catId=${cat.id}${query}`);
const rows = () => Array.from(document.querySelectorAll<HTMLAnchorElement>("main section li a"));
const texts = () => rows().map((row) => row.textContent);
const chip = (name: string) => screen.getByRole("button", { name });
const adviceLink = () => screen.queryByRole("link", { name: history.askAi });

test("5 種紀錄由新到舊混排,摘要與異常標示正確,只打 timeline", async () => {
    records = fiveKinds();
    await open();

    expect(await screen.findByText(history.noEarlier)).toBeTruthy();
    expect(texts()).toEqual([
        expect.stringContaining(`4.37kg · ${weight.methodShort.catScale}`),
        expect.stringMatching(/水便/),
        expect.stringMatching(/毛球/),
        expect.stringMatching(/左側 · 137 ml/),
        expect.stringContaining(blood.record),
    ]);
    expect(screen.getByText("水便").className).toContain("text-red-600");
    expect(screen.getByText("毛球").className).not.toContain("text-red-600");
    expect(catRequests).toEqual(["timeline"]);
});

test("驗血草稿標待確認", async () => {
    records = [{ id: "d", type: "bloodwork", occurredAt: at("2026-12-21"), status: "draft" }];
    await open();

    await waitFor(() => expect(texts()).toEqual([expect.stringContaining(blood.pending)]));
});

test("6 種篩選只留對應類型,驗血才有請 AI 給建議", async () => {
    records = fiveKinds();
    const { actor, pathname } = await open();
    await waitFor(() => expect(rows()).toHaveLength(5));

    for (const [type, text] of [
        ["bowel", "水便"],
        ["vomit", "毛球"],
        ["fluid", "137 ml"],
        ["weight", "4.37kg"],
        ["bloodwork", blood.record],
    ] as const) {
        await actor.click(chip(timeline[type]));
        expect(new URLSearchParams(router.state.location.search).get("type")).toBe(type);
        expect(chip(timeline[type]).getAttribute("aria-pressed")).toBe("true");
        expect(texts()).toEqual([expect.stringContaining(text)]);
        expect(adviceLink() !== null).toBe(type === "bloodwork");
    }
    expect(adviceLink()!.getAttribute("href")).toBe("/health-checks");

    await actor.click(chip(history.all));
    expect(rows()).toHaveLength(5);
    expect(adviceLink()).toBeNull();

    await actor.click(chip(timeline.bloodwork));
    server.use(http.get(`${catPath}/bloodwork-records`, () => HttpResponse.json([])));
    server.use(http.get(`${catPath}/health-advice`, () => HttpResponse.json([])));
    await actor.click(adviceLink()!);
    await waitFor(() => expect(pathname()).toBe("/health-checks"));
});

test.each([
    ["vomit", "毛球"],
    ["fluid", "137 ml"],
    ["weight", "4.37kg"],
    ["bloodwork", blood.record],
] as const)("帶著篩選開頁只留對應類型:%s", async (type, text) => {
    records = fiveKinds();
    await open(`&type=${type}`);

    await waitFor(() => expect(texts()).toEqual([expect.stringContaining(text)]));
    expect(chip(timeline[type]).getAttribute("aria-pressed")).toBe("true");
    expect(adviceLink() !== null).toBe(type === "bloodwork");
});

test("沒有紀錄顯示空白狀態", async () => {
    await open();

    expect(await screen.findByText(history.empty)).toBeTruthy();
});

test("沒有任何紀錄時,選了類型一樣顯示空白狀態", async () => {
    const { actor } = await open();
    await screen.findByText(history.empty);

    await actor.click(screen.getByRole("button", { name: timeline.vomit }));

    await waitFor(() => expect(router.state.location.search).toContain("type=vomit"));
    expect(await screen.findByText(history.empty)).toBeTruthy();
    expect(screen.queryByText(history.noEarlier)).toBeNull();
});

test("載入失敗顯示錯誤,重試後恢復", async () => {
    records = fiveKinds();
    server.use(http.get(`${catPath}/timeline`, () => HttpResponse.json({}, { status: 500 }), { once: true }));
    const { actor } = await open();

    expect(await screen.findByText(history.loadFailed)).toBeTruthy();
    await actor.click(screen.getByRole("button", { name: /重試/ }));
    await waitFor(() => expect(rows()).toHaveLength(5));
});

test("依日期分組由新到舊,每列有圖示與時間", async () => {
    records = [
        bowel("a", at("2026-12-21", "00:00:00.001")),
        bowel("b", at("2026-12-20", "23:59:00")),
        bowel("c", at("2026-12-20", "09:10:00")),
        bowel("d", at("2026-12-18", "07:08:00")),
    ];
    await open();

    await waitFor(() => expect(rows()).toHaveLength(4));
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual([
        common.today,
        common.yesterday,
        "2026/12/18",
    ]);
    expect(texts()).toEqual(
        ["00:00", "23:59", "09:10", "07:08"].map((time) => expect.stringContaining(time)),
    );
    expect(within(rows()[0]!).getByRole("img", { name: timeline.bowel }).textContent).toBe("💩");
});

test("先載 30 天,再用 previousDate 跨過空白期間,每段只打一次 timeline", async () => {
    records = [
        bowel("a", at("2026-12-21", "00:00:00.001")),
        bowel("b", at("2026-11-22", "00:00:00")),
        bowel("c", at("2026-11-21", "23:59:00")),
        bowel("d", at("2025-11-16")),
    ];
    await open();

    expect(await screen.findByText(history.noEarlier)).toBeTruthy();
    expect(rows()).toHaveLength(4);
    expect(ranges).toEqual([
        "2026-11-22..2026-12-21",
        "2026-10-23..2026-11-21",
        "2025-10-18..2025-11-16",
    ]);
    expect(catRequests.filter((name) => name !== "timeline")).toEqual([]);
});

test("篩選後連續好幾段都沒有該類型,仍一路載到為止", async () => {
    records = [
        vomit("a", at("2026-12-21", "00:00:00.001")),
        vomit("b", at("2026-10-22")),
        vomit("c", at("2026-08-23")),
        vomit("d", at("2026-06-24")),
        bowel("e", at("2026-02-24")),
    ];
    await open("&type=bowel");

    expect(await screen.findByText(history.noEarlier)).toBeTruthy();
    expect(texts()).toEqual([expect.stringContaining("偏硬")]);
});

test("載入更早的那段失敗看得到錯誤,按重試後恢復", async () => {
    records = [bowel("a", at("2026-12-21", "00:00:00.001")), bowel("b", at("2026-09-12"))];
    failOlder = true;
    const { actor } = await open();

    expect(await screen.findByText(history.loadFailed)).toBeTruthy();
    expect(rows()).toHaveLength(1);
    failOlder = false;
    await actor.click(screen.getByRole("button", { name: /重試/ }));
    await waitFor(() => expect(rows()).toHaveLength(2));
    expect(screen.queryByText(history.loadFailed)).toBeNull();
});

test.each([
    ["/bowel/missing", "bowel-movements", "bowel", bowelText.backToHistory],
    ["/weight/missing", "weight-records", "weight", weight.backToHistory],
    ["/fluid-injection/missing", "fluid-injections", "fluid", fluid.backToHistory],
])("找不到紀錄的返回連結連到歷史頁:%s", async (path, resource, type, name) => {
    server.use(
        http.get(`${catPath}/${resource}`, () => HttpResponse.json([])),
        http.get(`${catPath}/${resource}/missing`, () => HttpResponse.json({}, { status: 404 })),
    );
    await openPage(`${path}?catId=${cat.id}`);

    const link = await screen.findByRole("link", { name });
    expect(link.getAttribute("href")).toBe(`/history?type=${type}`);
});
