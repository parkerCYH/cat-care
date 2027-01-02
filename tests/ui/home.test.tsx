import { screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { messages } from "@/i18n/messages";
import { catPath, failing } from "./api";
import { openPage } from "./render";
import { server } from "./setup";

const { home, history, timeline } = messages.zh;

const actions = [
    [timeline.bowel, "/bowel/new"],
    [timeline.weight, "/weight/new"],
    [timeline.feeding, "/feeding/new"],
] as const;

const fluid = (occurredAt: string, volumeMl: number) => ({
    id: `fluid-${volumeMl}`,
    type: "fluid",
    occurredAt: new Date(occurredAt).toISOString(),
    site: "left",
    volumeMl,
});

const rows = () => [...document.querySelectorAll("main section li a")].map((row) => row.textContent);
const headings = () => [...document.querySelectorAll("main section h2")].map((heading) => heading.textContent);

let ranges: string[];

function serveTimeline(items: object[]) {
    server.use(
        http.get(`${catPath}/timeline`, ({ request }) => {
            const { searchParams } = new URL(request.url);
            ranges.push(`${searchParams.get("from")}..${searchParams.get("to")}`);
            return HttpResponse.json({ items, previousDate: null });
        }),
    );
}

beforeEach(() => {
    ranges = [];
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-03-10T00:30:00+08:00"));
});
afterEach(() => {
    vi.useRealTimers();
});

test("首頁按台北時間查昨天到今天,分組標題帶日期,前天的不顯示", async () => {
    serveTimeline([
        fluid("2026-03-10T00:00:00+08:00", 201),
        fluid("2026-03-09T23:59:59+08:00", 202),
        fluid("2026-03-09T00:00:00+08:00", 203),
        fluid("2026-03-08T23:59:59+08:00", 204),
    ]);
    await openPage("/");

    await waitFor(() => expect(rows()).toHaveLength(3));
    expect(ranges).toEqual(["2026-03-09..2026-03-10"]);
    expect(headings()).toEqual(["今天 2026-03-10", "昨天 2026-03-09"]);
    expect(rows()).toEqual([
        expect.stringContaining("201 ml"),
        expect.stringContaining("202 ml"),
        expect.stringContaining("203 ml"),
    ]);
    expect(document.querySelectorAll("main section")[0]!.querySelectorAll("li a")).toHaveLength(1);
    expect(screen.queryByText(/204 ml/)).toBeNull();
});

test("首頁只有昨天有紀錄時,今天那組顯示當天無紀錄,不顯示兩天都空的說明", async () => {
    serveTimeline([fluid("2026-03-09T12:00:00+08:00", 100)]);
    await openPage("/");

    await waitFor(() => expect(rows()).toHaveLength(1));
    const sections = document.querySelectorAll("main section");
    expect(sections[0]!.textContent).toContain(home.noneThatDay);
    expect(sections[1]!.querySelectorAll("li a")).toHaveLength(1);
    expect(screen.queryByText(home.noRecent)).toBeNull();
});

test("首頁只有前天以前的紀錄時顯示一句說明,舊的大按鈕與摘要卡不在", async () => {
    serveTimeline([fluid("2026-03-08T12:00:00+08:00", 100)]);
    await openPage("/");

    expect(await screen.findByText(home.noRecent)).toBeTruthy();
    expect(rows()).toHaveLength(0);
    expect(headings()).toHaveLength(0);
    expect(screen.queryByRole("link", { name: /記一筆|拍照辨識驗血報告|手動填寫驗血報告/ })).toBeNull();
    expect(screen.queryByText(/最近紀錄|尚無.+紀錄/)).toBeNull();
    expect(screen.getByRole("link", { name: home.allHistory })).toBeTruthy();
});

test("首頁新增體重存成功回首頁,看得到那一筆,紀錄只重新查一次", async () => {
    const items: object[] = [];
    serveTimeline(items);
    server.use(
        http.get(`${catPath}/weight-records`, () => HttpResponse.json([])),
        http.post(`${catPath}/weight-records`, () => {
            const record = { id: "w", type: "weight", occurredAt: new Date().toISOString(), weightGrams: 4560 };
            items.push(record);
            return HttpResponse.json(record, { status: 201 });
        }),
    );
    const { actor, pathname } = await openPage("/");
    await screen.findByText(home.noRecent);
    await actor.click(screen.getByRole("link", { name: timeline.weight }));
    ranges = [];

    await actor.type(await screen.findByRole("spinbutton"), "4.56");
    await actor.click(screen.getByRole("button", { name: messages.zh.common.save }));

    await waitFor(() => expect(pathname()).toBe("/"));
    await waitFor(() => expect(rows()).toEqual([expect.stringContaining("4.56kg")]));
    expect(ranges).toHaveLength(1);
});

test.each(actions)("首頁載入失敗時「%s」按鈕能按", async (name, path) => {
    server.use(failing("get", `${catPath}/timeline`));
    const { actor, pathname } = await openPage("/");

    expect(await screen.findByText(history.loadFailed)).toBeTruthy();
    expect(screen.getByRole("button", { name: "點擊重試" })).toBeTruthy();
    await actor.click(screen.getByRole("link", { name }));

    await waitFor(() => expect(pathname()).toBe(path));
});

test("首頁載入失敗時看全部歷史能進,重試後列出紀錄", async () => {
    server.use(failing("get", `${catPath}/timeline`));
    const { actor, pathname } = await openPage("/");
    await screen.findByText(history.loadFailed);

    await actor.click(screen.getByRole("link", { name: home.allHistory }));
    await waitFor(() => expect(pathname()).toBe("/history"));
    const retry = await screen.findByRole("button", { name: "點擊重試" });
    expect(screen.getByText(history.loadFailed)).toBeTruthy();

    serveTimeline([{ id: "b", type: "bowel", occurredAt: new Date().toISOString(), stoolType: "soft", isAbnormal: false }]);
    await actor.click(retry);

    expect(await screen.findByText("偏軟")).toBeTruthy();
});

test("還沒有貓咪時按新增貓咪進到新增頁", async () => {
    server.use(http.get("*/api/v1/cat-care/cats", () => HttpResponse.json([])));
    const { actor, pathname } = await openPage("/");

    await actor.click(await screen.findByRole("link", { name: home.addCat }));

    await waitFor(() => expect(pathname()).toBe("/cats/new"));
});

test.each(actions)("首頁紀錄載入後按「%s」進到記錄頁", async (name, path) => {
    serveTimeline([fluid("2026-03-10T00:00:00+08:00", 100)]);
    const { actor, pathname } = await openPage("/");
    await screen.findByText(/100 ml/);

    await actor.click(screen.getByRole("link", { name }));

    await waitFor(() => expect(pathname()).toBe(path));
});

test("首頁沒有驗血的兩顆按鈕,其他按鈕都在", async () => {
    serveTimeline([]);
    await openPage("/");
    await screen.findByText(home.noRecent);

    for (const [name, path] of actions) {
        expect(screen.getByRole("link", { name }).getAttribute("href")).toBe(path);
    }
    expect(document.querySelector('main a[href^="/bloodwork"]')).toBeNull();
});

test("首頁餵食按鈕排在排便、體重後面", async () => {
    serveTimeline([]);
    await openPage("/");
    await screen.findByRole("link", { name: timeline.feeding });

    const paths = actions.map(([, path]) => path);
    const links = [...document.querySelectorAll("main a")].map((link) => link.getAttribute("href"));
    expect(links.filter((href) => paths.some((path) => path === href))).toEqual(["/bowel/new", "/weight/new", "/feeding/new"]);
});

test("首頁沒有點滴、嘔吐按鈕,排便和體重都在", async () => {
    serveTimeline([]);
    await openPage("/");

    expect((await screen.findByRole("link", { name: timeline.bowel })).getAttribute("href")).toBe("/bowel/new");
    expect(screen.getByRole("link", { name: timeline.weight }).getAttribute("href")).toBe("/weight/new");
    expect(document.querySelector('main a[href^="/vomit"], main a[href^="/fluid-injection"]')).toBeNull();
});
