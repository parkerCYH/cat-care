import { fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { delay, http, HttpResponse } from "msw";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { queryClient } from "@/api/queryClient";
import { messages } from "@/i18n/messages";
import { cat, catPath, failing, user } from "./api";
import { router } from "@/routes/router";
import { openPage } from "./render";
import { server } from "./setup";

const { common, home, timeline } = messages.zh;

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

const fluid = (id: string, daysAgo: number, volumeMl: number) => ({
    id,
    type: "fluid",
    occurredAt: day(daysAgo),
    site: "left",
    volumeMl,
});

function serveRecentFluids() {
    server.use(
        http.get(`${catPath}/timeline`, () =>
            HttpResponse.json({ items: [fluid("f1", 0, 120), fluid("f2", 1, 90)], previousDate: null }),
        ),
    );
}

async function expectRestOfHomeUsable() {
    await screen.findByText(/120 ml/);
    await screen.findByText(/90 ml/);
    for (const [name, path] of [
        [timeline.bowel, "/bowel/new"],
        [timeline.vomit, "/vomit/new"],
        [timeline.fluid, "/fluid-injection/new"],
        [timeline.weight, "/weight/new"],
        [home.photo, "/bloodwork/photo"],
        [home.manual, "/bloodwork/new"],
    ]) {
        expect(screen.getByRole("link", { name }).getAttribute("href")).toBe(path);
    }
    expect(document.querySelector('main a[href^="/visit"]')).not.toBeNull();
    expect(screen.getByRole("link", { name: home.allHistory }).getAttribute("href")).toBe("/history");
}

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

test("昨天寫成昨天,沒有 3 個月前的體重時那一段不出現", async () => {
    serve(catPath, { bowels: [1], weights: [[1, 4200]] });
    await openPage("/");
    await waitFor(() => expect(block()).not.toBeNull());
    await settled();

    expect(headings()).toEqual([`💩 ${timeline.bowel}`, `⚖️ ${timeline.weight}`]);
    expect(lines()).toEqual(["上次 昨天", "上次 4.2 公斤(昨天)"]);
});

test("近況讀取中時,新增按鈕和其他區塊照常可用", async () => {
    serve(catPath, full);
    serveRecentFluids();
    server.use(http.get(`${catPath}/bowel-movements`, () => delay("infinite")));
    await openPage("/");
    await expectRestOfHomeUsable();

    expect(queryClient.isFetching()).toBeGreaterThan(0);
    expect(block()).toBeNull();
});

test("近況讀取失敗時,新增按鈕和今天昨天的紀錄照常可用", async () => {
    serve(catPath, full);
    serveRecentFluids();
    server.use(failing("get", `${catPath}/bowel-movements`));
    await openPage("/");
    await screen.findByText(/120 ml/);
    await settled();
    await expectRestOfHomeUsable();

    expect(block()).toBeNull();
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

test("修改和刪除排便後回到首頁,數字更新", async () => {
    let bowels = [{ id: "b0", recordedAt: day(4), recordedBy: user.id, stoolType: "hard", isAbnormal: false, notes: "" }];
    serve(catPath, {});
    server.use(
        http.get(`${catPath}/bowel-movements`, () => HttpResponse.json(bowels)),
        http.patch(`${catPath}/bowel-movements/b0`, async ({ request }) => {
            const changes = (await request.json()) as { recordedAt: string };
            bowels = [{ ...bowels[0], ...changes }];
            return HttpResponse.json(bowels[0]);
        }),
        http.delete(`${catPath}/bowel-movements/b0`, () => {
            bowels = [];
            return new HttpResponse(null, { status: 204 });
        }),
    );
    const actor = userEvent.setup();
    await openPage("/");
    await waitFor(() => expect(lines()).toEqual(["上次 4 天前"]));

    await router.navigate("/bowel/b0/edit");
    const time = await waitFor(() => {
        const field = document.querySelector<HTMLInputElement>("#recordedAt");
        expect(field?.value).toBeTruthy();
        return field!;
    });
    fireEvent.change(time, { target: { value: "2026-06-30T12:00" } });
    await actor.click(screen.getByRole("button", { name: common.save }));
    await screen.findByRole("button", { name: common.delete });
    await router.navigate("/");
    await waitFor(() => expect(lines()).toEqual(["上次 昨天"]));

    await router.navigate("/bowel/b0");
    await actor.click(await screen.findByRole("button", { name: common.delete }));
    const confirm = screen.getAllByRole("button", { name: common.delete }).at(-1)!;
    await actor.click(confirm);
    await waitFor(() => expect(router.state.location.pathname).toBe("/history"));
    await router.navigate("/");
    await screen.findByText(home.noRecent);
    await settled();

    expect(block()).toBeNull();
});
