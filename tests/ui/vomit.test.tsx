import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { act } from "react";
import { expect, test, vi } from "vitest";
import { messages } from "@/i18n/messages";
import { toDateTimeLocalValue } from "@/lib/date";
import { router } from "@/routes/router";
import { catPath, failing, user as player } from "./api";
import { openPage } from "./render";
import { server } from "./setup";

const { common, vomit } = messages.zh;

const record = {
    id: "vomit-1",
    recordedAt: "2026-01-02T03:04:00.000Z",
    vomitType: "bile",
    notes: "別人的備註",
    recordedBy: player.id,
};

function serveRecords(records: object[]) {
    server.use(http.get(`${catPath}/vomit-records`, () => HttpResponse.json(records)));
}

function capturePosts() {
    const bodies: Record<string, unknown>[] = [];
    server.use(
        http.post(`${catPath}/vomit-records`, async ({ request }) => {
            bodies.push((await request.json()) as Record<string, unknown>);
            return HttpResponse.json(record, { status: 201 });
        }),
    );
    return bodies;
}

async function openNew() {
    const page = await openPage("/vomit/new");
    const save = () => screen.getByRole("button", { name: common.save }) as HTMLButtonElement;
    await waitFor(() => expect(save().disabled).toBe(false));
    const type = () => screen.getByLabelText(vomit.type) as HTMLSelectElement;
    const other = () => screen.queryByPlaceholderText(vomit.otherPlaceholder) as HTMLInputElement | null;
    return { ...page, save, type, other };
}

test("嘔吐新增:沒選型態、選其他沒寫說明都不能送出", async () => {
    const posts = capturePosts();
    const { actor, pathname, save, type } = await openNew();

    await actor.click(save());
    expect(await screen.findByText(vomit.errors.typeRequired)).toBeTruthy();

    await actor.selectOptions(type(), "other");
    await actor.click(save());
    expect(await screen.findByText(vomit.errors.typeOtherRequired)).toBeTruthy();
    expect(pathname()).toBe("/vomit/new");
    expect(posts).toEqual([]);
});

test("嘔吐新增:說明只有空白不能送出,改選別的型態後收起來且不送出", async () => {
    const posts = capturePosts();
    serveRecords([]);
    server.use(http.get("*/api/v1/cat-care/cats/:catId/timeline", () => HttpResponse.json({ items: [], previousDate: null })));
    const { actor, pathname, save, type, other } = await openNew();

    await actor.selectOptions(type(), "other");
    await actor.type(other()!, "   ");
    await actor.click(save());
    expect(await screen.findByText(vomit.errors.typeOtherRequired)).toBeTruthy();
    expect(posts).toEqual([]);

    await actor.clear(other()!);
    await actor.type(other()!, "不該送出的說明");
    await actor.selectOptions(type(), "food");
    expect(other()).toBeNull();
    await actor.selectOptions(type(), "other");
    expect(other()!.value).toBe("");
    await actor.type(other()!, "不該送出的說明");
    await actor.selectOptions(type(), "food");
    await actor.click(save());

    await waitFor(() => expect(pathname()).toBe("/"));
    expect(posts).toHaveLength(1);
    expect(posts[0]!.vomitType).toBe("food");
    expect(posts[0]).not.toHaveProperty("vomitTypeOther");
});

test("嘔吐新增:型態有 6 個選項且不預選,時間預設現在,備註可不填", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 4, 6, 7, 8));
    const posts = capturePosts();
    server.use(http.get("*/api/v1/cat-care/cats/:catId/timeline", () => HttpResponse.json({ items: [], previousDate: null })));
    const { actor, pathname, save, type, other } = await openNew();

    expect(Array.from(type().options, (option) => option.textContent)).toEqual([
        vomit.choose,
        ...["hairball", "food", "liquid", "bile", "bloody", "other"].map(
            (value) => vomit.types[value as keyof typeof vomit.types],
        ),
    ]);
    expect(type().value).toBe("");
    expect(other()).toBeNull();
    const time = screen.getByLabelText(common.time) as HTMLInputElement;
    expect(time.value).toBe(toDateTimeLocalValue(new Date().toISOString()));
    vi.useRealTimers();

    await actor.selectOptions(type(), "bloody");
    await actor.click(save());

    await waitFor(() => expect(pathname()).toBe("/"));
    expect(posts[0]!.vomitType).toBe("bloody");
    expect(posts[0]!.recordedAt).toBe(new Date(2026, 4, 6, 7, 8).toISOString());
    expect(posts[0]).not.toHaveProperty("notes");
});

test("嘔吐詳情:沒有備註時只列型態與時間", async () => {
    const recordedAt = new Date(2026, 4, 6, 7, 8).toISOString();
    serveRecords([{ ...record, recordedAt, vomitType: "bloody", notes: null }]);
    await openPage(`/vomit/${record.id}`);

    expect(await screen.findByText(vomit.types.bloody)).toBeTruthy();
    expect(screen.getByText("2026/05/06 07:08")).toBeTruthy();
    expect(screen.getAllByRole("term").map((term) => term.textContent)).toEqual([vomit.type, common.time]);
});

test("嘔吐詳情:別人記的紀錄看得到內容,沒有編輯與刪除,開編輯網址回詳情", async () => {
    serveRecords([{ ...record, recordedBy: "user-2" }]);
    const { pathname } = await openPage(`/vomit/${record.id}/edit`);

    await waitFor(() => expect(pathname()).toBe(`/vomit/${record.id}`));
    expect(await screen.findByText(record.notes)).toBeTruthy();
    expect(screen.getByText(vomit.types.bile)).toBeTruthy();
    expect(screen.queryByRole("link", { name: common.edit })).toBeNull();
    expect(screen.queryByRole("button", { name: common.delete })).toBeNull();
});

test("嘔吐:新增、編輯、刪除失敗時顯示錯誤並留在原頁", async () => {
    serveRecords([record]);
    server.use(
        failing("post", `${catPath}/vomit-records`),
        failing("patch", `${catPath}/vomit-records/${record.id}`),
        failing("delete", `${catPath}/vomit-records/${record.id}`),
    );
    const { actor, pathname, save, type } = await openNew();

    await actor.selectOptions(type(), "hairball");
    await actor.click(save());
    expect(await screen.findByText(vomit.createFailed)).toBeTruthy();
    expect(pathname()).toBe("/vomit/new");

    await act(() => router.navigate(`/vomit/${record.id}/edit`));
    await actor.click(await screen.findByRole("button", { name: common.save }));
    expect(await screen.findByText(vomit.saveFailed)).toBeTruthy();
    expect(pathname()).toBe(`/vomit/${record.id}/edit`);

    await act(() => router.navigate(`/vomit/${record.id}`));
    await actor.click(await screen.findByRole("button", { name: common.delete }));
    await actor.click(within(screen.getByRole("dialog")).getByRole("button", { name: common.delete }));
    expect(await screen.findByText(common.deleteFailed)).toBeTruthy();
    expect(pathname()).toBe(`/vomit/${record.id}`);
});

test("嘔吐編輯:帶入其他型態的說明與備註,改選別的型態後說明欄消失", async () => {
    serveRecords([{ ...record, vomitType: "other", vomitTypeOther: "草團", notes: "原備註" }]);
    const { actor } = await openPage(`/vomit/${record.id}/edit`);

    const other = (await screen.findByPlaceholderText(vomit.otherPlaceholder)) as HTMLInputElement;
    expect(other.value).toBe("草團");
    expect((document.querySelector("textarea") as HTMLTextAreaElement).value).toBe("原備註");
    await actor.selectOptions(screen.getByLabelText(vomit.type), "hairball");
    expect(screen.queryByPlaceholderText(vomit.otherPlaceholder)).toBeNull();
});

test("嘔吐詳情:刪除要先確認,按取消後關閉且不送出刪除", async () => {
    serveRecords([record]);
    let deletes = 0;
    server.use(
        http.delete(`${catPath}/vomit-records/${record.id}`, () => {
            deletes += 1;
            return new HttpResponse(null, { status: 204 });
        }),
    );
    const { actor, pathname } = await openPage(`/vomit/${record.id}`);

    await actor.click(await screen.findByRole("button", { name: common.delete }));
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByText("刪除這筆嘔吐紀錄?")).toBeTruthy();
    expect(pathname()).toBe(`/vomit/${record.id}`);
    await actor.click(within(dialog).getByRole("button", { name: "取消" }));

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByText(record.notes)).toBeTruthy();
    expect(deletes).toBe(0);
});
