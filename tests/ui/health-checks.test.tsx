import { act, renderHook, screen } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, test } from "vitest";
import { useChooseLanguage } from "@/i18n/language";
import { messages } from "@/i18n/messages";
import { catPath } from "./api";
import { openPage } from "./render";
import { server } from "./setup";

const { zh, en } = messages;

const records = [
    { id: "old", recordedAt: "2026-11-01T03:00:00.000Z", status: "confirmed" },
    { id: "new", recordedAt: "2026-12-01T03:00:00.000Z", status: "draft" },
];

function serveRecords(items: object[]) {
    server.use(http.get(`${catPath}/bloodwork-records`, () => HttpResponse.json(items)));
}

const recordLinks = () =>
    [...document.querySelectorAll("main li a")].map((link) => [link.getAttribute("href"), link.textContent]);

describe("健康檢查頁", () => {
    test("選單有健康檢查,排在歷史紀錄下面,點了到那一頁", async () => {
        serveRecords([]);
        const { actor, pathname } = await openPage("/cats");
        await actor.click(await screen.findByRole("button", { name: zh.layout.openMenu }));
        const link = screen.getByRole("link", { name: "健康檢查" });
        const menu = screen.getAllByRole("link").map((item) => item.textContent);
        expect(menu[menu.indexOf("健康檢查") - 1]).toBe("歷史紀錄");
        await actor.click(link);
        expect(pathname()).toBe("/health-checks");
        expect(await screen.findByRole("heading", { name: "健康檢查" })).toBeTruthy();
    });

    test("舊網址 /bloodwork/table 也到得了", async () => {
        serveRecords([]);
        const { pathname } = await openPage("/bloodwork/table");
        expect(await screen.findByRole("heading", { name: "健康檢查" })).toBeTruthy();
        expect(pathname()).toBe("/health-checks");
    });

    test("新的在前,分得出草稿和已確認,點一筆到詳細頁", async () => {
        serveRecords(records);
        const { actor, pathname } = await openPage("/health-checks");
        await screen.findByText(zh.blood.draft);
        expect(recordLinks()).toEqual([
            ["/bloodwork/new", expect.stringContaining(zh.blood.draft)],
            ["/bloodwork/old", expect.stringContaining(zh.blood.confirmed)],
        ]);
        await actor.click(screen.getByText(zh.blood.confirmed));
        expect(pathname()).toBe("/bloodwork/old");
    });

    test("沒有報告時兩種新增方式都按得到", async () => {
        serveRecords([]);
        await openPage("/health-checks");
        expect(await screen.findByText(zh.blood.empty)).toBeTruthy();
        expect(screen.getByRole("link", { name: zh.blood.addByPhoto }).getAttribute("href")).toBe("/bloodwork/photo");
        expect(screen.getByRole("link", { name: zh.blood.addByHand }).getAttribute("href")).toBe("/bloodwork/new");
    });

    test("歷史頁的篩選與單筆寫健康檢查,切換中英文跟著換", async () => {
        server.use(
            http.get(`${catPath}/timeline`, () =>
                HttpResponse.json({
                    items: [{ id: "b", type: "bloodwork", occurredAt: "2026-12-01T03:00:00.000Z", status: "confirmed" }],
                    previousDate: null,
                }),
            ),
        );
        await openPage("/history?type=bloodwork");
        expect(await screen.findByText("健康檢查 · 驗血")).toBeTruthy();
        expect(screen.getByRole("button", { name: "健康檢查" })).toBeTruthy();

        const { result } = renderHook(() => useChooseLanguage());
        await act(async () => result.current("en"));
        expect(screen.getByText("Health checks · Blood")).toBeTruthy();
        expect(screen.getByRole("button", { name: en.timeline.bloodwork })).toBeTruthy();
        expect(screen.queryByText("健康檢查 · 驗血")).toBeNull();
        await act(async () => result.current("zh"));
        expect(screen.getByText("健康檢查 · 驗血")).toBeTruthy();
    });
});
