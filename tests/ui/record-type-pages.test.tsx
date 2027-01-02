import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { messages } from "@/i18n/messages";
import { catPath, failing, user as player } from "./api";
import { openPage } from "./render";
import { server } from "./setup";

const { common, fluid, layout, nav, vomit } = messages.zh;

type Item = Record<string, unknown> & { id: string; type: string; occurredAt: string };

const at = "2026-01-02T03:04:00.000Z";
const vomitItem = { id: "v1", type: "vomit", occurredAt: at, vomitType: "bile" };
const fluidItem = { id: "f1", type: "fluid", occurredAt: at, site: "left", volumeMl: 90 };
const others: Item[] = [
    { id: "w1", type: "weight", occurredAt: at, weightKg: 4.2 },
    { id: "b1", type: "bowel", occurredAt: at, status: "normal" },
];

const rows = () => [...document.querySelectorAll("main section li a")].map((row) => row.getAttribute("href"));

function serveTimeline(pages: Record<"first" | "older", () => Item[]>) {
    server.use(
        http.get(`${catPath}/timeline`, ({ request }) => {
            const to = new URL(request.url).searchParams.get("to")!;
            return to === "2025-12-01"
                ? HttpResponse.json({ items: pages.older(), previousDate: null })
                : HttpResponse.json({ items: pages.first(), previousDate: "2025-12-01" });
        }),
    );
}

beforeEach(() => {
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
});
afterEach(() => {
    vi.unstubAllGlobals();
});

test.each([
    [nav.fluid, "/fluid-injection"],
    [nav.vomit, "/vomit"],
])("選單點「%s」進到它的頁面,排在健康檢查下面", async (name, path) => {
    serveTimeline({ first: () => [], older: () => [] });
    const { actor, pathname } = await openPage("/cats");
    await actor.click(await screen.findByRole("button", { name: layout.openMenu }));

    const links = screen.getAllByRole("link").map((link) => link.textContent);
    const start = links.indexOf(nav.healthChecks);
    expect(links.slice(start, start + 3)).toEqual([nav.healthChecks, nav.fluid, nav.vomit]);

    await actor.click(screen.getByRole("link", { name }));
    expect(pathname()).toBe(path);
    expect(await screen.findByRole("heading", { level: 1, name })).toBeTruthy();
});

describe.each([
    {
        name: "嘔吐",
        path: "/vomit",
        records: "vomit-records",
        own: vomitItem as Item,
        text: vomit,
        fill: async (actor: Awaited<ReturnType<typeof openPage>>["actor"]) => {
            await actor.selectOptions(screen.getByLabelText(vomit.type), "bile");
        },
        stored: { recordedAt: at, vomitType: "bile", notes: null, recordedBy: player.id },
    },
    {
        name: "點滴",
        path: "/fluid-injection",
        records: "fluid-injections",
        own: fluidItem as Item,
        text: fluid,
        fill: async (actor: Awaited<ReturnType<typeof openPage>>["actor"]) => {
            await actor.click(screen.getByRole("button", { name: fluid.sites.left }));
            await actor.selectOptions(document.querySelector("select")!, "normalSaline");
            const volume = document.querySelector<HTMLInputElement>('input[name="volumeMl"]')!;
            await actor.clear(volume);
            await actor.type(volume, "90");
        },
        stored: { injectedAt: at, injectedBy: player.id, site: "left", fluidType: "normalSaline", volumeMl: 90, notes: null },
    },
])("$name頁", ({ path, records, own, text, fill, stored }) => {
    let items: Item[];

    function serveStore(initial: Item[]) {
        items = initial;
        serveTimeline({ first: () => items, older: () => [] });
        const record = { id: own.id, ...stored };
        server.use(
            http.get(`${catPath}/${records}`, () => HttpResponse.json(items.some((i) => i.id === own.id) ? [record] : [])),
            http.post(`${catPath}/${records}`, () => {
                items = [...items, own];
                return HttpResponse.json(record, { status: 201 });
            }),
            http.patch(`${catPath}/${records}/${own.id}`, () => HttpResponse.json(record)),
            http.delete(`${catPath}/${records}/${own.id}`, () => {
                items = items.filter((i) => i.id !== own.id);
                return new HttpResponse(null, { status: 204 });
            }),
        );
    }

    test("只列這一種紀錄,依日期分組新的在前,可以載入更早的", async () => {
        const older = { ...own, id: "old", occurredAt: "2025-11-20T03:00:00.000Z" };
        serveTimeline({ first: () => [vomitItem, fluidItem, ...others], older: () => [older] });
        await openPage(path);

        await waitFor(() => expect(rows()).toEqual([`${path}/${own.id}`, `${path}/old`]));
        expect(document.querySelectorAll("main section h2")).toHaveLength(2);
        expect(await screen.findByText(messages.zh.history.noEarlier)).toBeTruthy();
    });

    test("沒有紀錄時新增按鈕還在;新增完回到這一頁看得到那一筆", async () => {
        serveStore([...others]);
        const { actor, pathname } = await openPage(path);
        expect(await screen.findByText(text.empty)).toBeTruthy();

        await actor.click(screen.getByRole("link", { name: text.newTitle }));
        const save = () => screen.getByRole("button", { name: common.save }) as HTMLButtonElement;
        await waitFor(() => expect(save().disabled).toBe(false));
        await fill(actor);
        await actor.click(save());

        await waitFor(() => expect(pathname()).toBe(path));
        await waitFor(() => expect(rows()).toEqual([`${path}/${own.id}`]));
    });

    test("編輯存檔後回到這一頁", async () => {
        serveStore([own]);
        const { actor, pathname } = await openPage(`${path}/${own.id}/edit`);
        const save = () => screen.getByRole("button", { name: common.save }) as HTMLButtonElement;
        await waitFor(() => expect(save().disabled).toBe(false));
        await actor.click(save());

        await waitFor(() => expect(pathname()).toBe(path));
        await waitFor(() => expect(rows()).toEqual([`${path}/${own.id}`]));
    });

    test("刪除後回到這一頁", async () => {
        serveStore([own]);
        const { actor, pathname } = await openPage(path);
        await waitFor(() => expect(rows()).toHaveLength(1));
        await actor.click(document.querySelector("main section li a")!);

        await actor.click(await screen.findByRole("button", { name: common.delete }));
        await actor.click(within(screen.getByRole("dialog")).getByRole("button", { name: common.delete }));

        await waitFor(() => expect(pathname()).toBe(path));
        expect(await screen.findByText(text.empty)).toBeTruthy();
        expect(screen.getByRole("link", { name: text.newTitle })).toBeTruthy();
    });

    test("讀取失敗看得到說明,重試後列出紀錄", async () => {
        server.use(failing("get", `${catPath}/timeline`));
        const { actor } = await openPage(path);
        expect(await screen.findByText(messages.zh.history.loadFailed, {}, { timeout: 12000 })).toBeTruthy();
        const retry = within(screen.getByText(messages.zh.history.loadFailed).parentElement!).getByRole("button", { name: messages.zh.retry.clickToRetry });
        expect(screen.getByRole("link", { name: text.newTitle })).toBeTruthy();

        serveStore([own]);
        await actor.click(retry);
        await waitFor(() => expect(rows()).toHaveLength(1));
    }, 20000);
});
