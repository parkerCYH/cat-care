import { screen } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { messages } from "@/i18n/messages";
import { cat, catPath } from "./api";
import { openPage } from "./render";
import { server } from "./setup";

const { history } = messages.zh;

beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-21T04:00:00.000Z"));
    server.use(
        http.get(`${catPath}/timeline`, () => HttpResponse.json({ items: [], previousDate: null })),
    );
});

afterEach(() => {
    vi.useRealTimers();
});

test("線圖 3 種期間各標 4 個日期,頭尾等於期間文字的起訖日", async () => {
    const { actor } = await openPage(`/history?view=chart&catId=${cat.id}`);
    await screen.findByTestId("chart-range");

    for (const [name, from, dates] of [
        [history.oneMonth, "2026-11-22", ["11/22", "12/02", "12/12", "12/21"]],
        [history.threeMonths, "2026-09-23", ["09/23", "10/23", "11/22", "12/21"]],
        [history.oneYear, "2025-12-22", ["12/22", "04/22", "08/22", "12/21"]],
    ] as const) {
        await actor.click(screen.getByRole("button", { name }));
        expect(screen.getByTestId("chart-range").textContent).toBe(
            `${from} ${history.rangeSeparator} 2026-12-21`,
        );
        expect(screen.getAllByTestId("chart-tick").map((tick) => tick.textContent)).toEqual(dates);
    }
});
