import { screen } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { messages } from "@/i18n/messages";
import { PLOT, tickDays } from "@/pages/history/chartScale";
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

test("線圖 4 個日期在圖下方等距,頭尾靠邊、中間置中", async () => {
    const { actor } = await openPage(`/history?view=chart&catId=${cat.id}`);
    await screen.findByTestId("chart-range");

    const step = (PLOT.right - PLOT.left) / 3;
    for (const name of [history.oneMonth, history.threeMonths, history.oneYear]) {
        await actor.click(screen.getByRole("button", { name }));
        const ticks = screen.getAllByTestId("chart-tick");
        expect(ticks.map((tick) => Number(tick.getAttribute("x")))).toEqual([
            PLOT.left,
            PLOT.left + step,
            PLOT.left + step * 2,
            PLOT.right,
        ]);
        expect(ticks.map((tick) => tick.getAttribute("text-anchor"))).toEqual([
            "start",
            "middle",
            "middle",
            "end",
        ]);
    }
});

test("期間停在半天位置時,中間兩個日期仍落在三分之一、三分之二處", () => {
    expect(tickDays({ span: 30, end: 100.5 })).toEqual([70, 80, 90, 100]);
    expect(tickDays({ span: 90, end: 200.25 })).toEqual([110, 140, 170, 200]);
});
