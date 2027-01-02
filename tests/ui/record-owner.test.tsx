import { screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { act } from "react";
import { expect, test } from "vitest";
import { messages } from "@/i18n/messages";
import { router } from "@/routes/router";
import { catPath, user as player } from "./api";
import { openPage } from "./render";
import { server } from "./setup";

const { common } = messages.zh;
const at = "2026-01-02T03:04:00.000Z";

const records = [
    {
        name: "排便",
        path: "/bowel/bowel-1",
        collection: "bowel-movements",
        record: { id: "bowel-1", recordedAt: at, recordedBy: player.id, stoolType: "hard", isAbnormal: true, notes: "紀錄備註" },
        owner: "recordedBy",
    },
    {
        name: "點滴",
        path: "/fluid-injection/fluid-1",
        collection: "fluid-injections",
        record: { id: "fluid-1", injectedAt: at, injectedBy: player.id, site: "left", fluidType: "normalSaline", volumeMl: 88, notes: "紀錄備註" },
        owner: "injectedBy",
    },
    {
        name: "餵食",
        path: "/feeding/feeding-1",
        collection: "feeding-records",
        record: { id: "feeding-1", recordedAt: at, recordedBy: player.id, food: "dry", foodOther: null, grams: 10, portions: null, notes: "紀錄備註" },
        owner: "recordedBy",
    },
];

const serve = (collection: string, record: { id: string }) =>
    server.use(
        http.get(`${catPath}/${collection}`, () => HttpResponse.json([record])),
        http.get(`${catPath}/${collection}/:id`, () => HttpResponse.json(record)),
    );

test.each(records)("自己記的$name紀錄有編輯與刪除", async ({ path, collection, record }) => {
    serve(collection, record);
    await openPage(path);

    expect(await screen.findByRole("link", { name: common.edit })).toBeTruthy();
    expect(screen.getByRole("button", { name: common.delete })).toBeTruthy();
});

test.each(records)("別人記的$name紀錄沒有編輯刪除,開編輯網址回詳情頁", async ({ path, collection, record, owner }) => {
    serve(collection, { ...record, [owner]: "user-2" });
    const { pathname } = await openPage(path);

    expect(await screen.findByText("紀錄備註")).toBeTruthy();
    expect(screen.queryByRole("link", { name: common.edit })).toBeNull();
    expect(screen.queryByRole("button", { name: common.delete })).toBeNull();

    await act(() => router.navigate(`${path}/edit`));
    await waitFor(() => expect(pathname()).toBe(path));
});
