import { screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { act } from "react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { getGetApiV1CatCareCatsQueryKey } from "@/api/generated/cat-care/cat-care";
import { queryClient } from "@/api/queryClient";
import { messages } from "@/i18n/messages";
import { router } from "@/routes/router";
import { cat, catPath, user as player } from "./api";
import { openPage } from "./render";
import { server } from "./setup";

const { cats } = messages.zh;
const listPath = "*/api/v1/cat-care/cats";
const other = { id: "user-2", name: "Other", email: "other@example.com", image: null };

type Cat = { id: string; name: string; archivedAt: null; chipPlayerId?: string };

let stored: Cat[];
let cached: Cat[] | null;
let singleReads: number;

beforeEach(() => {
    stored = [{ ...cat, archivedAt: null, chipPlayerId: player.id }];
    cached = null;
    singleReads = 0;
    vi.stubGlobal("caches", {
        delete: async () => {
            cached = null;
            return true;
        },
    });
    server.use(
        http.get(listPath, () => {
            const response = cached ?? stored;
            cached = structuredClone(stored);
            return HttpResponse.json(response);
        }),
        http.get(`${listPath}/:catId`, () => {
            singleReads += 1;
            return HttpResponse.json({}, { status: 500 });
        }),
        http.get(`${listPath}/:catId/players`, () => HttpResponse.json([player, other])),
    );
});

afterEach(() => {
    vi.unstubAllGlobals();
});

const heading = (name: string) => screen.findByRole("heading", { name });
const inputValue = () => document.querySelector<HTMLInputElement>("#name")?.value;

test("從清單進詳情頁和編輯頁,不讀單一貓", async () => {
    const { actor } = await openPage("/cats");

    await actor.click(await screen.findByRole("link", { name: cat.name }));
    expect(await heading(cat.name)).toBeTruthy();

    await actor.click(screen.getByRole("link", { name: cats.editBasics }));
    await waitFor(() => expect(inputValue()).toBe(cat.name));
    expect(singleReads).toBe(0);
});

test.each(["詳情頁", "編輯頁"])("清單讀到之後再讀失敗,%s照常顯示", async (page) => {
    const path = page === "編輯頁" ? `/cats/${cat.id}/edit` : `/cats/${cat.id}`;
    const { pathname } = await openPage("/cats");
    await screen.findByRole("link", { name: cat.name });
    server.use(http.get(listPath, () => HttpResponse.json({}, { status: 500 })));

    await act(() => router.navigate(path));

    await waitFor(() =>
        expect(queryClient.getQueryState(getGetApiV1CatCareCatsQueryKey())?.status).toBe("error"),
    );
    if (page === "編輯頁") expect(inputValue()).toBe(cat.name);
    else expect(await heading(cat.name)).toBeTruthy();
    expect(screen.queryByText(cats.catFailed)).toBeNull();
    expect(pathname()).toBe(path);
});

test.each([`/cats/${cat.id}`, `/cats/${cat.id}/edit`])("直接開 %s、清單還在讀時顯示載入中", async (path) => {
    let respond = () => {};
    const gate = new Promise<void>((resolve) => {
        respond = resolve;
    });
    server.use(
        http.get(listPath, async () => {
            await gate;
            return HttpResponse.json(stored);
        }),
    );
    const { pathname } = await openPage(path);

    expect(await screen.findByText(cats.loading)).toBeTruthy();
    expect(pathname()).toBe(path);

    respond();
    if (path.endsWith("edit")) await waitFor(() => expect(inputValue()).toBe(cat.name));
    else expect(await heading(cat.name)).toBeTruthy();
});

test.each([`/cats/${cat.id}`, `/cats/${cat.id}/edit`])("直接開 %s、讀清單失敗,留在原頁可重試", async (path) => {
    let fail = true;
    server.use(http.get(listPath, () => (fail ? HttpResponse.json({}, { status: 500 }) : HttpResponse.json(stored))));
    const { actor, pathname } = await openPage(path);

    expect(await screen.findByText(cats.catFailed)).toBeTruthy();
    expect(pathname()).toBe(path);

    fail = false;
    await actor.click(screen.getByRole("button", { name: messages.zh.retry.clickToRetry }));
    if (path.endsWith("edit")) await waitFor(() => expect(inputValue()).toBe(cat.name));
    else expect(await heading(cat.name)).toBeTruthy();
});

test.each(["/cats/missing", "/cats/missing/edit"])("直接開 %s,清單沒有這隻貓就回清單", async (path) => {
    const { pathname } = await openPage(path);

    await waitFor(() => expect(pathname()).toBe("/cats"));
});

test("新增貓咪後停在新貓的詳情頁", async () => {
    server.use(
        http.post(listPath, () => {
            const added = { id: "cat-2", name: "Nana", archivedAt: null };
            stored = [...stored, added];
            return HttpResponse.json(added, { status: 201 });
        }),
    );
    const { actor, pathname } = await openPage("/cats/new");
    await waitFor(() => expect(cached).not.toBeNull());

    await actor.type(document.querySelector("#name")!, "Nana");
    await actor.click(screen.getByRole("button", { name: cats.create }));

    expect(await heading("Nana")).toBeTruthy();
    expect(pathname()).toBe("/cats/cat-2");
});

test("編輯名字儲存後,詳情頁、清單、貓咪切換都是新名字", async () => {
    server.use(
        http.patch(catPath, () => {
            stored = [{ ...stored[0], name: "Momo" }];
            return HttpResponse.json(stored[0]);
        }),
    );
    const { actor } = await openPage(`/cats/${cat.id}/edit`);
    await waitFor(() => expect(inputValue()).toBe(cat.name));

    await actor.clear(document.querySelector("#name")!);
    await actor.type(document.querySelector("#name")!, "Momo");
    await actor.click(screen.getByRole("button", { name: cats.save }));

    expect(await heading("Momo")).toBeTruthy();
    await act(() => router.navigate("/cats"));
    expect(await screen.findByRole("link", { name: "Momo" })).toBeTruthy();
    expect(screen.queryByText(cat.name)).toBeNull();
    expect(screen.getAllByText("Momo").length).toBeGreaterThan(1);
});

test.each(["成功", "失敗"])("轉移晶片登記人後清單重讀%s,詳情頁標示新的登記人", async (reload) => {
    server.use(
        http.put(`${catPath}/chip-player`, () => {
            stored = [{ ...stored[0], chipPlayerId: other.id }];
            if (reload === "失敗") server.use(http.get(listPath, () => HttpResponse.json({}, { status: 500 })));
            return HttpResponse.json(stored[0]);
        }),
    );
    const { actor, pathname } = await openPage(`/cats/${cat.id}/transfer-chip`);

    await screen.findByRole("option", { name: new RegExp(other.email) });
    await actor.selectOptions(screen.getByRole("combobox"), other.email);
    await actor.click(screen.getByRole("button", { name: cats.confirmTransfer }));

    await waitFor(() => expect(pathname()).toBe(`/cats/${cat.id}`));
    await waitFor(() =>
        expect(screen.getByText(cats.chipHolder, { selector: "span" }).closest("li")?.textContent).toContain(other.name),
    );
});

test.each(["刪除", "退出"])("%s之後清單沒有那隻貓,直接開網址回清單", async (action) => {
    const remove = () => {
        stored = [];
        return new HttpResponse(null, { status: 204 });
    };
    server.use(http.delete(catPath, remove), http.delete(`${catPath}/players/me`, remove));
    if (action === "刪除") server.use(http.get(`${catPath}/players`, () => HttpResponse.json([player])));
    const { actor, pathname } = await openPage(`/cats/${cat.id}`);
    await screen.findByText(player.email);

    const trigger = action === "刪除" ? cats.deleteThisCat : cats.leave;
    await actor.click(await screen.findByRole("button", { name: trigger }));
    const confirm = action === "刪除" ? cats.confirmDelete : "確定退出";
    await actor.click(screen.getByRole("button", { name: confirm }));

    await waitFor(() => expect(pathname()).toBe("/cats"));
    expect(await screen.findByText(cats.empty)).toBeTruthy();
    await act(() => router.navigate(`/cats/${cat.id}`));
    await waitFor(() => expect(pathname()).toBe("/cats"));
});
