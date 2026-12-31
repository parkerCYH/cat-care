import { act, renderHook, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { expect, test } from "vitest";
import { queryClient } from "@/api/queryClient";
import { useChooseLanguage } from "@/i18n/language";
import { messages } from "@/i18n/messages";
import { cat, catPath, failing, user } from "./api";
import { openPage } from "./render";
import { server } from "./setup";

const { cats } = messages.zh;
const other = { id: "user-2", name: "Amy", email: "amy@example.com" };

const deleteButton = () => screen.queryByRole("button", { name: cats.deleteThisCat });

test("只有一位照護者:看得到刪除按鈕,沒有說明", async () => {
    await openPage(`/cats/${cat.id}`);

    expect(await screen.findByRole("button", { name: cats.deleteThisCat })).toBeTruthy();
    expect(screen.queryByText(cats.deleteBlocked)).toBeNull();
});

test("兩位照護者:沒有刪除按鈕,看得到說明,切換英文後換成英文", async () => {
    server.use(http.get(`${catPath}/players`, () => HttpResponse.json([user, other])));
    await openPage(`/cats/${cat.id}`);

    expect(await screen.findByText(cats.deleteBlocked)).toBeTruthy();
    expect(deleteButton()).toBeNull();

    const { result } = renderHook(() => useChooseLanguage());
    act(() => result.current("en"));
    expect(screen.getByText("You can delete this cat after all other caregivers have left")).toBeTruthy();
    expect(screen.queryByText(cats.deleteBlocked)).toBeNull();
    act(() => result.current("zh"));
    expect(screen.getByText(cats.deleteBlocked)).toBeTruthy();
});

test("打開頁面後才有人加入:刪除被拒絕,看得到說明,貓還在清單裡", async () => {
    const { actor, pathname } = await openPage(`/cats/${cat.id}`);
    await actor.click(await screen.findByRole("button", { name: cats.deleteThisCat }));
    server.use(
        http.delete(catPath, () => HttpResponse.json({ error: "has_other_caregivers" }, { status: 409 })),
        http.get(`${catPath}/players`, () => HttpResponse.json([user, other])),
        failing("get", "*/api/v1/cat-care/cats"),
    );

    await actor.click(within(screen.getByRole("dialog")).getByRole("button", { name: cats.confirmDelete }));

    expect(await screen.findByText(cats.deleteBlocked)).toBeTruthy();
    expect(await screen.findByText(other.name)).toBeTruthy();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(deleteButton()).toBeNull();
    expect(pathname()).toBe(`/cats/${cat.id}`);

    await act(() => import("@/routes/router").then(({ router }) => router.navigate("/cats")));
    expect(await screen.findByRole("link", { name: new RegExp(cat.name) })).toBeTruthy();
});

test("刪除被拒絕但照護者名單重抓失敗:仍看得到說明,沒有刪除按鈕", async () => {
    const { actor } = await openPage(`/cats/${cat.id}`);
    await actor.click(await screen.findByRole("button", { name: cats.deleteThisCat }));
    server.use(
        http.delete(catPath, () => HttpResponse.json({ error: "has_other_caregivers" }, { status: 409 })),
        failing("get", `${catPath}/players`),
    );

    await actor.click(within(screen.getByRole("dialog")).getByRole("button", { name: cats.confirmDelete }));

    await waitFor(() => expect(queryClient.isFetching()).toBe(0));
    expect(await screen.findByText(cats.deleteBlocked)).toBeTruthy();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(deleteButton()).toBeNull();
});

test("被拒絕後另一位退出:名單重抓,刪除按鈕回來,說明消失", async () => {
    const { actor } = await openPage(`/cats/${cat.id}`);
    await actor.click(await screen.findByRole("button", { name: cats.deleteThisCat }));
    server.use(
        http.delete(catPath, () => HttpResponse.json({ error: "has_other_caregivers" }, { status: 409 })),
        http.get(`${catPath}/players`, () => HttpResponse.json([user, other])),
    );
    await actor.click(within(screen.getByRole("dialog")).getByRole("button", { name: cats.confirmDelete }));
    expect(await screen.findByText(other.name)).toBeTruthy();

    server.use(http.get(`${catPath}/players`, () => HttpResponse.json([user])));
    await act(() => queryClient.refetchQueries({ type: "active" }));

    expect(await screen.findByRole("button", { name: cats.deleteThisCat })).toBeTruthy();
    expect(screen.queryByText(cats.deleteBlocked)).toBeNull();
    expect(screen.queryByText(other.name)).toBeNull();
});
