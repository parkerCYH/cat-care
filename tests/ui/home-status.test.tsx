import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { queryClient } from "@/api/queryClient";
import { messages } from "@/i18n/messages";
import { cat, catPath, failing } from "./api";
import { openPage } from "./render";
import { server } from "./setup";

const { home, timeline } = messages.zh;

const day = (daysAgo: number) => new Date(Date.parse("2026-07-01T12:00:00+08:00") - daysAgo * 86_400_000).toISOString();

function serve(path: string, { bowels = [] as number[], weights = [] as [number, number][], vomits = [] as number[] }) {
    server.use(
        http.get(`${path}/bowel-movements`, () =>
            HttpResponse.json(bowels.map((ago, id) => ({ id: `b${id}`, recordedAt: day(ago) }))),
        ),
        http.get(`${path}/weight-records`, () =>
            HttpResponse.json(weights.map(([ago, weightGrams], id) => ({ id: `w${id}`, measuredAt: day(ago), weightGrams }))),
        ),
        http.get(`${path}/vomit-records`, () =>
            HttpResponse.json(vomits.map((ago, id) => ({ id: `v${id}`, recordedAt: day(ago) }))),
        ),
        http.get(`${path}/timeline`, () => HttpResponse.json({ items: [], previousDate: null })),
    );
}

const full = {
    bowels: [2, 5, 8, 190, 191],
    weights: [[2, 4200], [90, 4400]] as [number, number][],
    vomits: [1, 10, 40],
};

const block = () => screen.queryByRole("region", { name: home.statusTitle });
const lines = () => [...block()!.querySelectorAll("p")].map((line) => line.textContent);
const headings = () => [...block()!.querySelectorAll("h2")].map((heading) => heading.textContent);
const settled = () => waitFor(() => expect(queryClient.isFetching()).toBe(0));

beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-07-01T13:00:00+08:00"));
});
afterEach(() => {
    vi.useRealTimers();
});

test("三種紀錄都夠時顯示三行數字,排在新增按鈕下面、就醫紀錄卡片上面", async () => {
    serve(catPath, full);
    await openPage("/");
    await waitFor(() => expect(block()).not.toBeNull());
    await settled();

    expect(lines()).toEqual([
        "上次 2 天前",
        "最近 30 天平均 3 天一次",
        "半年前平均 1 天一次",
        "上次 4.2 公斤(2 天前)",
        "3 個月前 4.4 公斤(4/2)",
        "最近 30 天 2 次",
    ]);
    const button = screen.getByRole("link", { name: timeline.bowel });
    expect(button.compareDocumentPosition(block()!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const visit = document.querySelector('main a[href^="/visit"]')!;
    expect(visit).not.toBeNull();
    expect(block()!.compareDocumentPosition(visit) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
});

test("不夠算的段落和沒記過的那一行不出現,最近沒吐寫 0 次", async () => {
    serve(catPath, { bowels: [3], vomits: [45] });
    await openPage("/");
    await waitFor(() => expect(block()).not.toBeNull());

    expect(headings()).toEqual([`💩 ${timeline.bowel}`, `🤮 ${timeline.vomit}`]);
    expect(lines()).toEqual(["上次 3 天前", "最近 30 天 0 次"]);
});

test("三種都沒有紀錄時整塊不出現", async () => {
    serve(catPath, {});
    await openPage("/");
    await screen.findByText(home.noRecent);
    await settled();

    expect(block()).toBeNull();
});

test("近況讀取失敗時,新增按鈕和今天昨天的紀錄照常可用", async () => {
    serve(catPath, full);
    server.use(
        failing("get", `${catPath}/bowel-movements`),
        http.get(`${catPath}/timeline`, () =>
            HttpResponse.json({
                items: [{ id: "f1", type: "fluid", occurredAt: day(0), site: "left", volumeMl: 120 }],
                previousDate: null,
            }),
        ),
    );
    await openPage("/");
    await screen.findByText(/120 ml/);

    expect(block()).toBeNull();
    expect(screen.getByRole("link", { name: timeline.bowel }).getAttribute("href")).toBe("/bowel/new");
});

test("換貓後換成那隻貓的數字", async () => {
    const other = { id: "cat-2", name: "Nana", archivedAt: null };
    server.use(http.get("*/api/v1/cat-care/cats", () => HttpResponse.json([cat, other])));
    serve(catPath, { vomits: [1] });
    server.use(http.get(`*/api/v1/cat-care/cats/${other.id}/*`, () => HttpResponse.json([])));
    serve(`*/api/v1/cat-care/cats/${other.id}`, { vomits: [1, 2, 3] });
    const actor = userEvent.setup();
    await openPage("/");
    await waitFor(() => expect(lines()).toEqual(["最近 30 天 1 次"]));

    await actor.selectOptions(screen.getByLabelText(messages.zh.layout.switchCat), other.id);

    await waitFor(() => expect(lines()).toEqual(["最近 30 天 3 次"]));
});

test("新增一筆排便後回到首頁,數字更新", async () => {
    let bowels = [{ id: "b0", recordedAt: day(4) }];
    serve(catPath, {});
    server.use(
        http.get(`${catPath}/bowel-movements`, () => HttpResponse.json(bowels)),
        http.post(`${catPath}/bowel-movements`, () => {
            bowels = [...bowels, { id: "b1", recordedAt: day(0) }];
            return HttpResponse.json(bowels[1], { status: 201 });
        }),
    );
    const actor = userEvent.setup();
    await openPage("/");
    await waitFor(() => expect(lines()).toEqual(["上次 4 天前"]));

    await actor.click(screen.getByRole("link", { name: timeline.bowel }));
    await actor.click(await screen.findByRole("button", { name: messages.zh.common.save }));

    await waitFor(() => expect(lines()).toEqual(["上次 今天", "最近 30 天平均 4 天一次"]));
});
