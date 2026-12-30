import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { expect, test } from "vitest";
import { messages } from "@/i18n/messages";
import { cat, catPath } from "./api";
import { openPage } from "./render";
import { server } from "./setup";

const { cats } = messages.zh;

test("貓咪編輯帶入原值", async () => {
    const full = { ...cat, birthdate: "2020-03-15", notes: "原備註" };
    server.use(
        http.get("*/api/v1/cat-care/cats", () => HttpResponse.json([full])),
        http.get(catPath, () => HttpResponse.json(full)),
    );
    await openPage(`/cats/${cat.id}/edit`);

    const value = (id: string) => document.querySelector<HTMLInputElement>(id)?.value;
    await waitFor(() => expect(value("#name")).toBe(cat.name));
    expect(value("#birthdate")).toBe("2020-03-15");
    expect(value("#notes")).toBe("原備註");
});

test("貓咪詳情的退出確認框:按退出開啟,取消後關閉並可再開", async () => {
    server.use(http.get(catPath, () => HttpResponse.json(cat)));
    const { actor } = await openPage(`/cats/${cat.id}`);

    const open = await screen.findByRole("button", { name: cats.leave });
    expect(screen.queryByRole("dialog")).toBeNull();

    await actor.click(open);
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByText(cats.leaveQuestion)).toBeTruthy();

    await actor.click(within(dialog).getByRole("button", { name: cats.cancel }));
    expect(screen.queryByRole("dialog")).toBeNull();

    await actor.click(open);
    expect(screen.getByRole("dialog")).toBeTruthy();
});
