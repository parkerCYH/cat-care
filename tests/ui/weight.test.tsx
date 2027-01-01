import { renderHook, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { act } from "react";
import { afterEach, beforeEach, expect, test } from "vitest";
import { messages } from "@/i18n/messages";
import { useChooseLanguage } from "@/i18n/language";
import { router } from "@/routes/router";
import { cat, catPath, failing, user as player } from "./api";
import { openPage } from "./render";
import { server } from "./setup";

const { common, weight } = messages.zh;

const record = {
    id: "weight-1",
    measuredAt: "2026-01-02T03:04:00.000Z",
    weightGrams: 4200,
    method: "catScale",
    notes: "飯前量",
    measuredBy: player.id,
};

beforeEach(() => {
    server.use(http.get(`${catPath}/weight-records`, () => HttpResponse.json([record])));
});

test("儲存體重失敗:顯示訊息、留在原頁、填的內容還在", async () => {
    server.use(failing("patch", `${catPath}/weight-records/${record.id}`));
    const { actor, pathname } = await openPage(`/weight/${record.id}/edit`);

    const input = await screen.findByLabelText(weight.weightKilograms);
    await actor.clear(input);
    await actor.type(input, "4.5");
    await actor.click(screen.getByRole("button", { name: common.save }));

    expect(await screen.findByText(common.saveFailed)).toBeTruthy();
    expect(pathname()).toBe(`/weight/${record.id}/edit`);
    expect((input as HTMLInputElement).value).toBe("4.5");
});

test("刪除體重失敗:顯示訊息、留在原頁", async () => {
    server.use(failing("delete", `${catPath}/weight-records/${record.id}`));
    const { actor, pathname } = await openPage(`/weight/${record.id}`);

    await actor.click(await screen.findByRole("button", { name: common.delete }));
    const dialog = screen.getByRole("dialog");
    await actor.click(within(dialog).getByRole("button", { name: common.delete }));

    expect(await screen.findByText(common.deleteFailed)).toBeTruthy();
    expect(pathname()).toBe(`/weight/${record.id}`);
});

test.each(["/weight/missing", "/weight/missing/edit"])("找不到體重紀錄:%s", async (path) => {
    const { pathname } = await openPage(path);

    expect(await screen.findByText(weight.notFound)).toBeTruthy();
    expect(pathname()).toBe(path);
});

function chooseLanguage(language: "zh" | "en") {
    const { result } = renderHook(() => useChooseLanguage());
    act(() => result.current(language));
}

afterEach(() => chooseLanguage("zh"));

async function fillNewWeight() {
    const { actor, pathname } = await openPage("/weight/new");
    const submit = () => document.querySelector<HTMLButtonElement>('form button[type="submit"]')!;
    await waitFor(() => expect(submit().disabled).toBe(false));
    const time = document.querySelector<HTMLInputElement>('input[type="datetime-local"]')!;
    const kg = document.querySelector<HTMLInputElement>('input[type="number"]')!;
    const method = document.querySelector("select")!;
    const notes = document.querySelector("textarea")!;
    await actor.clear(time);
    await actor.type(time, "2026-01-02T03:04");
    await actor.type(kg, "4.5");
    await actor.selectOptions(method, "holdAndSubtract");
    await actor.type(notes, "飯後量");
    return { actor, pathname, submit, time, kg, method, notes };
}

test.each(["zh", "en"] as const)("新增體重失敗(%s):留在表單、顯示訊息、填的內容還在", async (language) => {
    chooseLanguage(language);
    server.use(failing("post", `${catPath}/weight-records`));
    const { actor, pathname, submit, time, kg, method, notes } = await fillNewWeight();
    await actor.click(submit());

    expect(await screen.findByText(messages[language].weight.createFailed)).toBeTruthy();
    expect(pathname()).toBe("/weight/new");
    expect(time.value).toBe("2026-01-02T03:04");
    expect(kg.value).toBe("4.5");
    expect(method.value).toBe("holdAndSubtract");
    expect(notes.value).toBe("飯後量");
    expect(submit().disabled).toBe(false);
});

test("新增體重失敗後再按一次成功:回到首頁", async () => {
    server.use(failing("post", `${catPath}/weight-records`));
    const { actor, pathname, submit } = await fillNewWeight();
    await actor.click(submit());
    await screen.findByText(weight.createFailed);

    let saved = 0;
    server.use(
        http.post(`${catPath}/weight-records`, () => {
            saved += 1;
            return HttpResponse.json(record, { status: 201 });
        }),
    );
    await actor.click(submit());

    await waitFor(() => expect(pathname()).toBe("/"));
    expect(saved).toBe(1);
});

test.each(["zh", "en"] as const)("新增體重等回應時(%s):留在表單、按鈕不能按、連點只送出一次", async (language) => {
    chooseLanguage(language);
    let release = () => {};
    const released = new Promise<void>((resolve) => {
        release = resolve;
    });
    let posts = 0;
    server.use(
        http.post(`${catPath}/weight-records`, async () => {
            posts += 1;
            await released;
            return HttpResponse.json(record, { status: 201 });
        }),
    );
    const { actor, pathname, submit } = await fillNewWeight();
    await actor.dblClick(submit());

    await waitFor(() => expect(submit().textContent).toBe(messages[language].weight.sending));
    expect(submit().disabled).toBe(true);
    await actor.click(submit());
    expect(pathname()).toBe("/weight/new");
    expect(posts).toBe(1);

    release();
    await waitFor(() => expect(pathname()).toBe("/"));
});

test("新增體重後下次打開表單帶入上次選的量測方式", async () => {
    server.use(http.post(`${catPath}/weight-records`, () => HttpResponse.json(record, { status: 201 })));
    const { actor, pathname, submit } = await fillNewWeight();
    await actor.click(submit());
    await waitFor(() => expect(pathname()).toBe("/"));

    await act(() => router.navigate("/weight/new"));

    await waitFor(() => expect(document.querySelector("select")?.value).toBe("holdAndSubtract"));
});

test("新增體重存成功後按上一頁,不會回到填過的表單", async () => {
    server.use(http.post(`${catPath}/weight-records`, () => HttpResponse.json(record, { status: 201 })));
    const { actor, pathname, submit } = await fillNewWeight();
    await actor.click(submit());
    await waitFor(() => expect(pathname()).toBe("/"));

    act(() => window.history.back());

    await waitFor(() => expect(pathname()).toBe("/weight/new"));
    expect(document.querySelector<HTMLInputElement>('input[type="number"]')?.value).toBe("");
    expect(document.querySelector("textarea")?.value).toBe("");
    expect(document.querySelector<HTMLInputElement>('input[type="datetime-local"]')?.value).not.toBe("2026-01-02T03:04");
});

test("體重編輯帶入原值", async () => {
    await openPage(`/weight/${record.id}/edit`);

    const input = await screen.findByLabelText(weight.weightKilograms);
    await waitFor(() => expect((input as HTMLInputElement).value).toBe("4.2"));
    expect(document.querySelector<HTMLTextAreaElement>("#notes")!.value).toBe(record.notes);
    expect(document.querySelector<HTMLSelectElement>("#method")!.value).toBe(record.method);
});

test("自己建立的體重紀錄有編輯刪除按鈕", async () => {
    await openPage(`/weight/${record.id}`);

    expect(await screen.findByRole("link", { name: common.edit })).toBeTruthy();
    expect(screen.getByRole("button", { name: common.delete })).toBeTruthy();
});

test("別人建立的體重紀錄沒有編輯刪除按鈕,直接開編輯網址回到詳細頁", async () => {
    server.use(
        http.get(`${catPath}/weight-records`, () => HttpResponse.json([{ ...record, measuredBy: "user-2" }])),
    );
    const { pathname } = await openPage(`/weight/${record.id}`);

    expect(await screen.findByText(record.notes)).toBeTruthy();
    expect(screen.queryByRole("link", { name: common.edit })).toBeNull();
    expect(screen.queryByRole("button", { name: common.delete })).toBeNull();

    await act(() => router.navigate(`/weight/${record.id}/edit`));
    await waitFor(() => expect(pathname()).toBe(`/weight/${record.id}`));
});

test("切換貓咪後,體重紀錄頁換成那隻貓的紀錄", async () => {
    const second = { id: "cat-2", name: "Momo", archivedAt: null };
    const timeline = (id: string, weightGrams: number) =>
        http.get(`*/api/v1/cat-care/cats/${id}/timeline`, () =>
            HttpResponse.json({
                items: [{ id: `w-${id}`, type: "weight", occurredAt: record.measuredAt, weightGrams, method: null }],
                previousDate: null,
            }),
        );
    server.use(
        http.get("*/api/v1/cat-care/cats", () => HttpResponse.json([cat, second])),
        timeline(cat.id, 4100),
        timeline(second.id, 5200),
    );
    const { actor } = await openPage("/history?type=weight");
    const switcher = await screen.findByLabelText(messages.zh.layout.switchCat);

    await actor.selectOptions(switcher, cat.id);
    expect(await screen.findByText(/4\.1/)).toBeTruthy();
    expect(screen.queryByText(/5\.2/)).toBeNull();

    await actor.selectOptions(switcher, second.id);
    expect(await screen.findByText(/5\.2/)).toBeTruthy();
    expect(screen.queryByText(/4\.1/)).toBeNull();
});

test("體重編輯清空備註(只打空白):送出清空,詳情頁不再顯示舊內容", async () => {
    const sent: unknown[] = [];
    let stored: Omit<typeof record, "notes"> & { notes: string | null } = record;
    server.use(
        http.get(`${catPath}/weight-records`, () => HttpResponse.json([stored])),
        http.patch(`${catPath}/weight-records/${record.id}`, async ({ request }) => {
            const body = (await request.json()) as Partial<typeof stored>;
            sent.push(body);
            stored = { ...stored, ...body };
            return HttpResponse.json(stored);
        }),
    );
    const { actor, pathname } = await openPage(`/weight/${record.id}/edit`);

    const input = await screen.findByLabelText(weight.weightKilograms);
    await waitFor(() => expect((input as HTMLInputElement).value).toBe("4.2"));
    const notes = document.querySelector<HTMLTextAreaElement>("#notes")!;
    await actor.clear(notes);
    await actor.type(notes, "   ");
    await actor.click(screen.getByRole("button", { name: common.save }));

    await waitFor(() => expect(sent).toMatchObject([{ notes: null }]));
    await waitFor(() => expect(pathname()).toBe(`/weight/${record.id}`));
    await waitFor(() => expect(screen.queryByText(common.notes)).toBeNull());
    expect(screen.getAllByText(/4\.2/).length).toBeGreaterThan(0);
    expect(screen.queryByText(record.notes)).toBeNull();
});
