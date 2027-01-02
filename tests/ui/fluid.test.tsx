import { act } from "react";
import { screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { expect, test } from "vitest";
import { messages } from "@/i18n/messages";
import { router } from "@/routes/router";
import { catPath, user as player } from "./api";
import { openPage } from "./render";
import { server } from "./setup";

const { fluid } = messages.zh;

const record = {
    id: "fluid-1",
    injectedAt: "2026-01-02T03:04:00.000Z",
    injectedBy: player.id,
    site: "other",
    siteOther: "腹側",
    fluidType: "other",
    fluidTypeOther: "特殊液",
    volumeMl: 88,
    notes: "原備註",
};

const button = (name: string) => screen.getByRole("button", { name });
const select = () => document.querySelector("select")!;
const siteText = () => screen.getByPlaceholderText(fluid.siteOtherPlaceholder) as HTMLInputElement;
const typeText = () => screen.getByPlaceholderText(fluid.fluidOtherPlaceholder) as HTMLInputElement;

async function switchAwayAndBack(actor: Awaited<ReturnType<typeof openPage>>["actor"], side: string) {
    await actor.click(button(side));
    await actor.selectOptions(select(), "normalSaline");
    await actor.click(button(fluid.sites.other));
    await actor.selectOptions(select(), "other");
}

test("點滴新增:部位與輸液種類從「其他」改選別的後,文字欄清空", async () => {
    const { actor } = await openPage("/fluid-injection/new");
    await actor.click(await screen.findByRole("button", { name: fluid.sites.other }));
    await actor.type(siteText(), "部位");
    await actor.selectOptions(select(), "other");
    await actor.type(typeText(), "輸液");

    await switchAwayAndBack(actor, fluid.sites.left);

    expect(siteText().value).toBe("");
    expect(typeText().value).toBe("");
});

test("點滴編輯:帶入原值,改選項後「其他」文字清空", async () => {
    server.use(http.get(`${catPath}/fluid-injections`, () => HttpResponse.json([record])));
    const { actor } = await openPage(`/fluid-injection/${record.id}/edit`);

    await waitFor(() => expect(siteText().value).toBe("腹側"));
    expect(typeText().value).toBe("特殊液");
    expect(select().value).toBe("other");
    expect(document.querySelector<HTMLInputElement>("#volumeMl")!.value).toBe("88");
    expect(document.querySelector<HTMLTextAreaElement>("#notes")!.value).toBe("原備註");

    await switchAwayAndBack(actor, fluid.sites.right);

    expect(siteText().value).toBe("");
    expect(typeText().value).toBe("");
});

test("點滴編輯清空備註:送出清空,詳情頁不再顯示舊內容", async () => {
    const sent: unknown[] = [];
    let stored: Omit<typeof record, "notes"> & { notes: string | null } = record;
    server.use(
        http.get(`${catPath}/fluid-injections`, () => HttpResponse.json([stored])),
        http.patch(`${catPath}/fluid-injections/${record.id}`, async ({ request }) => {
            const body = (await request.json()) as Partial<typeof stored>;
            sent.push(body);
            stored = { ...stored, ...body };
            return HttpResponse.json(stored);
        }),
    );
    const { actor, pathname } = await openPage(`/fluid-injection/${record.id}/edit`);

    await waitFor(() => expect(siteText().value).toBe("腹側"));
    await actor.clear(document.querySelector<HTMLTextAreaElement>("#notes")!);
    await actor.click(button(messages.zh.common.save));

    await waitFor(() => expect(sent).toMatchObject([{ notes: null }]));
    await waitFor(() => expect(pathname()).toBe("/fluid-injection"));
    await act(() => router.navigate(`/fluid-injection/${record.id}`));
    expect(screen.getAllByText(/88/).length).toBeGreaterThan(0);
    expect(screen.queryByText(record.notes)).toBeNull();
    expect(screen.queryByText(messages.zh.common.notes)).toBeNull();
});
