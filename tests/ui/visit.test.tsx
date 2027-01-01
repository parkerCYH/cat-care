import { renderHook, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { act } from "react";
import { afterEach, beforeEach, expect, test } from "vitest";
import { getGetApiV1CatCareCatsCatIdVisitRecordsQueryKey } from "@/api/generated/cat-care/cat-care";
import { queryClient } from "@/api/queryClient";
import { useChooseLanguage } from "@/i18n/language";
import { messages } from "@/i18n/messages";
import { cat, catPath, failing } from "./api";
import { openPage } from "./render";
import { server } from "./setup";

const { common, visit } = messages.zh;

const record = {
    id: "visit-1",
    catId: cat.id,
    visitDate: "2026-03-02",
    hospital: "安心動物醫院",
    reason: "回診",
    vetAdvice: "多喝水",
    medication: "益生菌",
    nextVisitDate: "2999-01-01",
    recordedBy: "user-2",
    recordedByName: "阿美",
    bloodworkRecordId: null as string | null,
    createdAt: "2026-03-02T05:00:00.000Z",
};

let sent: unknown[] = [];

function serve(records: unknown[]) {
    server.use(http.get(`${catPath}/visit-records`, () => HttpResponse.json(records)));
}

beforeEach(() => {
    sent = [];
    serve([record]);
    server.use(
        http.get(`${catPath}/timeline`, () =>
            HttpResponse.json({
                items: [
                    { type: "visit", id: record.id, occurredAt: "2026-03-02T04:00:00.000Z", hospital: record.hospital, reason: record.reason },
                ],
                previousDate: null,
            }),
        ),
        http.post(`${catPath}/visit-records`, async ({ request }) => {
            sent.push(await request.json());
            return HttpResponse.json(record, { status: 201 });
        }),
        http.patch(`${catPath}/visit-records/${record.id}`, async ({ request }) => {
            sent.push(await request.json());
            return HttpResponse.json(record);
        }),
        http.delete(`${catPath}/visit-records/${record.id}`, () => {
            sent.push("deleted");
            return HttpResponse.json({});
        }),
    );
});

function chooseLanguage(language: "zh" | "en") {
    const { result } = renderHook(() => useChooseLanguage());
    act(() => result.current(language));
}

afterEach(() => chooseLanguage("zh"));

const save = () => screen.getByRole("button", { name: common.save });

test("新增就醫紀錄:只填日期就能存", async () => {
    const { actor, pathname } = await openPage("/visit/new");

    await waitFor(() => expect(screen.getByLabelText(visit.date)).toBeTruthy());
    await actor.click(save());

    await waitFor(() => expect(pathname()).toBe("/"));
    expect(sent[0]).toEqual({
        visitDate: expect.any(String),
        hospital: null,
        reason: null,
        vetAdvice: null,
        medication: null,
        nextVisitDate: null,
        bloodworkRecordId: null,
    });
});

test("新增就醫紀錄:每個欄位打的字都送出去", async () => {
    const { actor, pathname } = await openPage("/visit/new");

    const date = await screen.findByLabelText(visit.date);
    await actor.clear(date);
    await actor.type(date, record.visitDate);
    await actor.type(screen.getByLabelText(visit.hospital), record.hospital);
    await actor.type(screen.getByLabelText(visit.reason), record.reason);
    await actor.type(screen.getByLabelText(visit.advice), record.vetAdvice);
    await actor.type(screen.getByLabelText(visit.medication), record.medication);
    await actor.type(screen.getByLabelText(visit.nextVisit), record.nextVisitDate);
    await actor.click(save());

    await waitFor(() => expect(pathname()).toBe("/"));
    const { visitDate, hospital, reason, vetAdvice, medication, nextVisitDate } = record;
    expect(sent).toEqual([{ visitDate, hospital, reason, vetAdvice, medication, nextVisitDate, bloodworkRecordId: null }]);
});

test.each([
    ["", "", visit.errors.dateRequired],
    ["2999-01-01", "", visit.errors.dateInFuture],
    ["2026-03-02", "2026-03-01", visit.errors.nextBeforeDate],
])("欄位錯誤:看診日 %s、回診日 %s", async (date, next, message) => {
    const { actor, pathname } = await openPage("/visit/new");

    const input = await screen.findByLabelText(visit.date);
    await actor.clear(input);
    if (date) await actor.type(input, date);
    if (next) await actor.type(screen.getByLabelText(visit.nextVisit), next);
    await actor.click(save());

    expect(await screen.findByText(message)).toBeTruthy();
    expect(pathname()).toBe("/visit/new");
    expect(sent).toEqual([]);
});

test("新增失敗:顯示訊息、留在原頁", async () => {
    server.use(failing("post", `${catPath}/visit-records`));
    const { actor, pathname } = await openPage("/visit/new");

    await screen.findByLabelText(visit.date);
    await actor.click(save());

    expect(await screen.findByText(common.saveFailed)).toBeTruthy();
    expect(pathname()).toBe("/visit/new");
});

test("詳情頁看得到是誰記的,別人記的也能改,清空欄位送 null", async () => {
    const { actor, pathname } = await openPage(`/visit/${record.id}`);

    expect(await screen.findByText("阿美")).toBeTruthy();
    await actor.click(screen.getByRole("link", { name: common.edit }));
    await actor.clear(await screen.findByLabelText(visit.medication));
    await actor.click(save());

    await waitFor(() => expect(pathname()).toBe(`/visit/${record.id}`));
    expect(sent[0]).toMatchObject({ visitDate: record.visitDate, medication: null, hospital: record.hospital });
});

test("刪除就醫紀錄:確認後才刪", async () => {
    const { actor, pathname } = await openPage(`/visit/${record.id}`);

    await actor.click(await screen.findByRole("button", { name: common.delete }));
    expect(sent).toEqual([]);
    await actor.click(within(screen.getByRole("dialog")).getByRole("button", { name: common.delete }));

    await waitFor(() => expect(pathname()).toBe("/history"));
    expect(sent).toEqual(["deleted"]);
});

test("歷史頁看得到就醫紀錄,可以篩選,點了進詳情頁", async () => {
    server.use(
        http.get(`${catPath}/timeline`, () =>
            HttpResponse.json({
                items: [
                    { type: "visit", id: record.id, occurredAt: "2026-03-02T04:00:00.000Z", hospital: record.hospital, reason: record.reason },
                    { type: "weight", id: "weight-1", occurredAt: "2026-03-02T03:00:00.000Z", weightGrams: 4000, method: null },
                ],
                previousDate: null,
            }),
        ),
    );
    const { actor, pathname } = await openPage("/history");
    const visitRow = { name: /安心動物醫院 · 回診/ };
    const weightRow = { name: /4\.0+ ?kg|4 ?kg/ };

    expect(await screen.findByRole("link", visitRow)).toBeTruthy();
    expect(screen.getByRole("link", weightRow)).toBeTruthy();
    await actor.click(screen.getByRole("button", { name: messages.zh.timeline.weight }));
    expect(screen.queryByRole("link", visitRow)).toBeNull();
    await actor.click(screen.getByRole("button", { name: messages.zh.timeline.visit }));
    expect(screen.queryByRole("link", weightRow)).toBeNull();
    await actor.click(screen.getByRole("link", visitRow));

    await waitFor(() => expect(pathname()).toBe(`/visit/${record.id}`));
    expect(await screen.findByText("阿美")).toBeTruthy();
});

test("首頁卡片:取最近一筆和它的回診日", async () => {
    serve([record, { ...record, id: "visit-0", visitDate: "2026-01-01", nextVisitDate: "2999-02-02" }]);
    await openPage("/");

    expect(await screen.findByText(`${visit.lastVisit} 2026-03-02`)).toBeTruthy();
    expect(screen.getByText(`${visit.nextVisit} 2999-01-01`)).toBeTruthy();
    expect(screen.queryByText(/2999-02-02/)).toBeNull();
});

test.each([
    ["回診日已過", "2000-01-01"],
    ["沒填回診日", null],
])("首頁卡片:%s就不顯示那一行", async (_, nextVisitDate) => {
    serve([{ ...record, nextVisitDate }]);
    await openPage("/");

    expect(await screen.findByText(`${visit.lastVisit} 2026-03-02`)).toBeTruthy();
    expect(screen.queryByText(new RegExp(visit.nextVisit))).toBeNull();
});

test("首頁卡片:回診日是今天照樣顯示", async () => {
    const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Taipei" }).format(new Date());
    serve([{ ...record, nextVisitDate: today }]);
    await openPage("/");

    expect(await screen.findByText(`${visit.nextVisit} ${today}`)).toBeTruthy();
});

test("首頁卡片:沒有紀錄", async () => {
    serve([]);
    await openPage("/");

    expect(await screen.findByText(visit.noVisit)).toBeTruthy();
});

test("首頁卡片:載入失敗仍可按記就醫,不寫成沒有紀錄", async () => {
    server.use(failing("get", `${catPath}/visit-records`));
    const { actor, pathname } = await openPage("/");

    const add = await screen.findByRole("link", { name: visit.addButton });
    const key = getGetApiV1CatCareCatsCatIdVisitRecordsQueryKey(cat.id);
    await waitFor(() => expect(queryClient.getQueryState(key)?.status).toBe("error"));
    expect(screen.queryByText(visit.noVisit)).toBeNull();
    await actor.click(add);

    await waitFor(() => expect(pathname()).toBe("/visit/new"));
});

test("切換成英文,文字換成英文", async () => {
    chooseLanguage("en");
    await openPage(`/visit/${record.id}`);

    expect(await screen.findByText(messages.en.visit.advice)).toBeTruthy();
    expect(screen.getByText(messages.en.visit.recordedBy)).toBeTruthy();
});


const bloodworks = [
    { id: "blood-old", catId: cat.id, status: "confirmed", recordedAt: "2026-01-05T04:00:00.000Z", recordedBy: "user-1" },
    { id: "blood-draft", catId: cat.id, status: "draft", recordedAt: "2026-03-01T04:00:00.000Z", recordedBy: "user-1" },
    { id: "blood-new", catId: cat.id, status: "confirmed", recordedAt: "2026-02-10T04:00:00.000Z", recordedBy: "user-1" },
];

const serveBloodworks = () => server.use(http.get(`${catPath}/bloodwork-records`, () => HttpResponse.json(bloodworks)));

const picker = () => screen.getByRole("combobox", { name: new RegExp(visit.bloodworkLink) }) as HTMLSelectElement;

test("驗血選單:只有已確認的紀錄、日期從新到舊,選了就送出", async () => {
    serveBloodworks();
    const { actor, pathname } = await openPage("/visit/new");

    await waitFor(() => expect(within(picker()).getAllByRole("option")).toHaveLength(3));
    expect(within(picker()).getAllByRole("option").map((option) => option.textContent)).toEqual([
        visit.noBloodworkLink,
        "2026-02-10",
        "2026-01-05",
    ]);
    await actor.selectOptions(picker(), "blood-old");
    await actor.click(save());

    await waitFor(() => expect(pathname()).toBe("/"));
    expect(sent[0]).toMatchObject({ bloodworkRecordId: "blood-old" });
});

test.each([
    ["改連別筆", "blood-old", "blood-old"],
    ["拿掉連結", "", null],
])("編輯頁%s", async (_, choice, expected) => {
    serveBloodworks();
    serve([{ ...record, bloodworkRecordId: "blood-new" }]);
    const { actor } = await openPage(`/visit/${record.id}/edit`);

    await waitFor(() => expect(picker().disabled).toBe(false));
    expect(picker().value).toBe("blood-new");
    await actor.selectOptions(picker(), choice);
    await actor.click(save());

    await waitFor(() => expect(sent[0]).toMatchObject({ bloodworkRecordId: expected }));
});

test("詳情頁看得到連到的驗血日期,點了進那筆驗血紀錄", async () => {
    serveBloodworks();
    serve([{ ...record, bloodworkRecordId: "blood-new" }]);
    const { actor, pathname } = await openPage(`/visit/${record.id}`);

    await actor.click(await screen.findByRole("link", { name: /2026-02-10/ }));

    await waitFor(() => expect(pathname()).toBe("/bloodwork/blood-new"));
});

test("驗血連結的文字跟著語言", async () => {
    chooseLanguage("en");
    await openPage("/visit/new");

    expect(await screen.findByRole("combobox", { name: new RegExp(messages.en.visit.bloodworkLink) })).toBeTruthy();
});

test("驗血清單讀取中:選單停用,不顯示成不連結", async () => {
    server.use(http.get(`${catPath}/bloodwork-records`, () => new Promise<never>(() => {})));
    serve([{ ...record, bloodworkRecordId: "blood-new" }]);
    await openPage(`/visit/${record.id}/edit`);

    await waitFor(() => expect(picker().disabled).toBe(true));
    expect(picker().value).toBe("blood-new");
    expect(within(picker()).getByRole("option").textContent).toBe(visit.bloodworkLoading);
});

test("編輯頁驗血清單讀取失敗:選單停用,重試後回到原本連的那筆", async () => {
    server.use(failing("get", `${catPath}/bloodwork-records`));
    serve([{ ...record, bloodworkRecordId: "blood-new" }]);
    const { actor } = await openPage(`/visit/${record.id}/edit`);

    const retry = await screen.findByRole("button", { name: messages.zh.retry.clickToRetry });
    expect(picker().disabled).toBe(true);
    expect(within(picker()).getByRole("option").textContent).toBe(visit.bloodworkLoadFailed);

    serveBloodworks();
    await actor.click(retry);

    await waitFor(() => expect(picker().disabled).toBe(false));
    expect(picker().value).toBe("blood-new");
});

test("詳情頁驗血清單讀取失敗:顯示失敗,重試後出現連結", async () => {
    server.use(failing("get", `${catPath}/bloodwork-records`));
    serve([{ ...record, bloodworkRecordId: "blood-new" }]);
    const { actor } = await openPage(`/visit/${record.id}`);

    expect(await screen.findByText(visit.bloodworkLoadFailed)).toBeTruthy();
    serveBloodworks();
    await actor.click(screen.getByRole("button", { name: messages.zh.retry.clickToRetry }));

    expect(await screen.findByRole("link", { name: /2026-02-10/ })).toBeTruthy();
});

test("清單讀完是空的:選單只有不連結,照樣可以存", async () => {
    const { actor, pathname } = await openPage("/visit/new");

    await waitFor(() => expect(picker().disabled).toBe(false));
    expect(within(picker()).getAllByRole("option").map((option) => option.textContent)).toEqual([visit.noBloodworkLink]);
    await actor.click(save());

    await waitFor(() => expect(pathname()).toBe("/"));
    expect(sent[0]).toMatchObject({ bloodworkRecordId: null });
});
