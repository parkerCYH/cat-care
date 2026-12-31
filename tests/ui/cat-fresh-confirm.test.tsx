import { screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, expect, test } from "vitest";
import { queryClient } from "@/api/queryClient";
import { messages } from "@/i18n/messages";
import { cat, user as player } from "./api";
import { openPage } from "./render";
import { server } from "./setup";

const { cats } = messages.zh;
const listPath = "*/api/v1/cat-care/cats";
const listed = { ...cat, archivedAt: null, chipPlayerId: player.id };
const other = { ...listed, id: "cat-other", name: "Other" };
const paths = [`/cats/${cat.id}`, `/cats/${cat.id}/edit`];

let latest: (typeof listed)[];
let freshReads: number;
let freshFails: boolean;
let singleReads: number;

beforeEach(() => {
    queryClient.setDefaultOptions({ queries: { retry: false, refetchOnWindowFocus: false } });
    latest = [other, listed];
    freshReads = 0;
    freshFails = false;
    singleReads = 0;
    server.use(
        http.get(listPath, ({ request }) => {
            if (!new URL(request.url).searchParams.has("fresh")) return HttpResponse.json([other]);
            freshReads += 1;
            return freshFails ? HttpResponse.json({}, { status: 500 }) : HttpResponse.json(latest);
        }),
        http.get(`${listPath}/:catId`, () => {
            singleReads += 1;
            return HttpResponse.json({}, { status: 500 });
        }),
        http.get(`${listPath}/:catId/players`, () => HttpResponse.json([player])),
    );
});

async function expectShown(path: string) {
    if (path.endsWith("/edit")) {
        await waitFor(() => expect(document.querySelector<HTMLInputElement>("#name")?.value).toBe(cat.name));
        return;
    }
    expect(await screen.findByRole("heading", { name: cat.name })).toBeTruthy();
}

test.each(paths)("清單沒有牠、最新的清單有牠,%s打得開且沒有跳到清單", async (path) => {
    const view = await openPage(path);

    await expectShown(path);
    expect(view.pathname()).toBe(path);
    expect(freshReads).toBe(1);
    expect(singleReads).toBe(0);
});

test.each(paths)("最新的清單也沒有牠,%s回清單且只確認一次", async (path) => {
    latest = [other];

    const view = await openPage(path);

    await waitFor(() => expect(view.pathname()).toBe("/cats"));
    expect(await screen.findByRole("link", { name: other.name })).toBeTruthy();
    expect(freshReads).toBe(1);
    expect(singleReads).toBe(0);
});

test.each(paths)("確認失敗時%s留在原頁,重試成功後顯示內容", async (path) => {
    freshFails = true;
    const view = await openPage(path);

    expect(await screen.findByText(cats.catFailed)).toBeTruthy();
    expect(view.pathname()).toBe(path);

    freshFails = false;
    await view.actor.click(screen.getByRole("button", { name: messages.zh.retry.clickToRetry }));

    await expectShown(path);
    expect(view.pathname()).toBe(path);
});

test.each(paths)("重試後最新的清單沒有牠,%s回清單", async (path) => {
    freshFails = true;
    const view = await openPage(path);
    await screen.findByText(cats.catFailed);

    freshFails = false;
    latest = [other];
    await view.actor.click(screen.getByRole("button", { name: messages.zh.retry.clickToRetry }));

    await waitFor(() => expect(view.pathname()).toBe("/cats"));
});

test.each(paths)("清單已經有牠,%s馬上顯示,不向後端確認", async (path) => {
    server.use(
        http.get(listPath, ({ request }) => {
            if (new URL(request.url).searchParams.has("fresh")) freshReads += 1;
            return HttpResponse.json([listed]);
        }),
    );

    await openPage(path);

    await expectShown(path);
    expect(freshReads).toBe(0);
});

test.each(paths)("確認最新清單還沒回應時,%s顯示載入中並留在原頁", async (path) => {
    let respond = () => {};
    const gate = new Promise<void>((resolve) => {
        respond = resolve;
    });
    server.use(
        http.get(listPath, async ({ request }) => {
            if (!new URL(request.url).searchParams.has("fresh")) return HttpResponse.json([other]);
            freshReads += 1;
            await gate;
            return HttpResponse.json(latest);
        }),
    );

    const view = await openPage(path);

    await waitFor(() => expect(freshReads).toBe(1));
    expect(await screen.findByText(cats.loading)).toBeTruthy();
    expect(view.pathname()).toBe(path);

    respond();
    await expectShown(path);
    expect(view.pathname()).toBe(path);
});
