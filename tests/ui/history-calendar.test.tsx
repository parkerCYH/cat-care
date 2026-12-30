import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { messages } from "@/i18n/messages";
import { cat, catPath } from "./api";
import { openPage } from "./render";
import { server } from "./setup";

const { history } = messages.zh;
const bowel = (id: string, day: string) => ({
    type: "bowel",
    id,
    occurredAt: `${day}T04:00:00.000Z`,
    stoolType: "normal",
    isAbnormal: false,
});

let records: ReturnType<typeof bowel>[];
let requests: string[];

beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-21T04:00:00.000Z"));
    records = [bowel("a", "2026-10-10"), bowel("b", "2026-11-30")];
    requests = [];
    server.use(
        http.get(`${catPath}/timeline`, ({ request }) => {
            const { searchParams } = new URL(request.url);
            const from = searchParams.get("from")!;
            const to = searchParams.get("to")!;
            requests.push(from);
            const dayOf = (item: { occurredAt: string }) => item.occurredAt.slice(0, 10);
            return HttpResponse.json({
                items: records.filter((item) => dayOf(item) >= from && dayOf(item) <= to),
                previousDate: records.map(dayOf).filter((day) => day < from).sort().at(-1) ?? null,
            });
        }),
    );
});

afterEach(() => {
    vi.useRealTimers();
});

const previous = () => screen.getByRole<HTMLButtonElement>("button", { name: history.previousMonth });
const next = () => screen.getByRole<HTMLButtonElement>("button", { name: history.nextMonth });
const day = (value: string) => document.querySelector<HTMLButtonElement>(`button[data-day="${value}"]`)!;
const dayRecords = () => screen.queryByRole("region", { name: history.dayRecords });
const open = (query = "") => openPage(`/history?view=calendar&catId=${cat.id}${query}`);

test("換到上個月選該月最後一天並列出紀錄,換回本月選今天,每個月只呼叫一次 timeline", async () => {
    const { actor } = await open();
    await waitFor(() => expect(previous().disabled).toBe(false));

    await actor.click(previous());
    expect(day("2026-11-30").getAttribute("aria-pressed")).toBe("true");
    await waitFor(() => expect(within(dayRecords()!).getAllByRole("link")).toHaveLength(1));

    await waitFor(() => expect(previous().disabled).toBe(false));
    await actor.click(next());
    expect(day("2026-12-21").getAttribute("aria-pressed")).toBe("true");
    await screen.findByText(history.noneThisDay);
    expect(requests).toEqual(["2026-12-01", "2026-11-01", "2026-12-01"]);
});

test.each(["", "&type=vomit"])(
    "翻到第一筆紀錄的月份後不能再往前,第一筆以前的日期不能點 (%s)",
    async (filter) => {
        const { actor } = await open(filter);
        await waitFor(() => expect(previous().disabled).toBe(false));
        await actor.click(previous());
        await waitFor(() => expect(previous().disabled).toBe(false));
        await actor.click(previous());

        await waitFor(() => expect(day("2026-10-09").disabled).toBe(true));
        expect(day("2026-10-10").disabled).toBe(false);
        expect(previous().disabled).toBe(true);
    },
);

test("完全沒有紀錄的貓不能往前翻", async () => {
    records = [];
    await open();
    await screen.findByText(history.noneThisDay);
    expect(previous().disabled).toBe(true);
    expect(day("2026-12-01").disabled).toBe(false);
});

test("網址帶比第一筆更早的月份時,日期都不能點,只能往後翻", async () => {
    const { actor } = await open("&month=2026-08");
    await waitFor(() => expect(day("2026-08-31").disabled).toBe(true));
    expect(day("2026-08-01").disabled).toBe(true);
    expect(previous().disabled).toBe(true);
    expect(next().disabled).toBe(false);

    await actor.click(next());
    expect(day("2026-09-30").getAttribute("aria-pressed")).toBe("true");
});

test.each([
    { type: "vomit", vomitType: "food" },
    { type: "fluid", site: "neck", siteOther: null, volumeMl: 100 },
    { type: "weight", weightGrams: 4200, method: "catScale" },
    { type: "bloodwork", status: "confirmed" },
])("第一筆紀錄是 $type 且被類型篩掉時,最早能翻到的日期仍是那一天", async (summary) => {
    records = [
        { ...summary, id: "first", occurredAt: "2026-11-05T04:00:00.000Z" } as unknown as ReturnType<typeof bowel>,
        bowel("b", "2026-11-30"),
    ];
    const { actor } = await open("&type=bowel");
    await waitFor(() => expect(previous().disabled).toBe(false));
    await actor.click(previous());

    await waitFor(() => expect(day("2026-11-04").disabled).toBe(true));
    expect(day("2026-11-05").disabled).toBe(false);
    expect(previous().disabled).toBe(true);
});

test("完全沒有紀錄的貓,網址帶更早的月份時畫面照常顯示,只能往後翻到本月", async () => {
    records = [];
    const { actor } = await open("&month=2026-11");
    await waitFor(() => expect(day("2026-11-01").disabled).toBe(true));
    screen.getByText(history.monthTitle(new Date("2026-11-01T00:00:00")));
    expect(previous().disabled).toBe(true);
    expect(next().disabled).toBe(false);

    await actor.click(next());
    expect(day("2026-12-21").getAttribute("aria-pressed")).toBe("true");
    expect(next().disabled).toBe(true);
    await waitFor(() => expect(day("2026-12-01").disabled).toBe(false));
    expect(previous().disabled).toBe(true);
});
