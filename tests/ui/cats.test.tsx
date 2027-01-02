import { renderHook, screen, waitFor, within } from "@testing-library/react";
import { act } from "react";
import { useChooseLanguage } from "@/i18n/language";
import { http, HttpResponse } from "msw";
import { expect, onTestFinished, test, vi } from "vitest";
import { messages } from "@/i18n/messages";
import { cat, catPath, user as player } from "./api";
import { openPage } from "./render";
import { server } from "./setup";

const { cats } = messages.zh;

test("貓咪編輯帶入原值", async () => {
    const full = { ...cat, birthdate: "2020-03-15", notes: "原備註" };
    server.use(
        http.get("*/api/v1/cat-care/cats", () => HttpResponse.json([full])),
    );
    await openPage(`/cats/${cat.id}/edit`);

    const value = (id: string) => document.querySelector<HTMLInputElement>(id)?.value;
    await waitFor(() => expect(value("#name")).toBe(cat.name));
    expect(value("#birthdate")).toBe("2020-03-15");
    expect(value("#notes")).toBe("原備註");
});

test.each([
    ["沒有碰過出生日期", ""],
    ["填了出生日期又清空", "2020-03-15"],
])("新增貓咪%s:只填名字送出,內容沒有出生日期,到新貓的詳情頁", async (_, typed) => {
    const sent: unknown[] = [];
    const created = { ...cat, id: "cat-new", name: "Nori", birthdate: null };
    server.use(
        http.post("*/api/v1/cat-care/cats", async ({ request }) => {
            sent.push(await request.json());
            server.use(http.get("*/api/v1/cat-care/cats", () => HttpResponse.json([created])));
            return HttpResponse.json(created, { status: 201 });
        }),
    );
    const { actor } = await openPage("/cats/new");

    await actor.type(await screen.findByLabelText(cats.name), "Nori");
    if (typed) {
        const birthdate = screen.getByLabelText(cats.birthdateOptional);
        await actor.type(birthdate, typed);
        await actor.clear(birthdate);
    }
    await actor.click(screen.getByRole("button", { name: cats.create }));

    expect(await screen.findByRole("heading", { name: "Nori" })).toBeTruthy();
    expect(sent).toEqual([{ name: "Nori", notes: "" }]);
    expect(screen.getAllByText(cats.notFilled).length).toBeGreaterThan(0);
});

test("新增貓咪有填出生日期:照常送出", async () => {
    const sent: unknown[] = [];
    server.use(
        http.post("*/api/v1/cat-care/cats", async ({ request }) => {
            sent.push(await request.json());
            return HttpResponse.json({ ...cat, id: "cat-new" }, { status: 201 });
        }),
    );
    const { actor } = await openPage("/cats/new");

    await actor.type(await screen.findByLabelText(cats.name), "Nori");
    await actor.type(screen.getByLabelText(cats.birthdateOptional), "2020-03-15");
    await actor.click(screen.getByRole("button", { name: cats.create }));

    await waitFor(() => expect(sent).toEqual([{ name: "Nori", birthdate: "2020-03-15", notes: "" }]));
});

test.each(["zh", "en"] as const)("新增貓咪填台灣明天的出生日期(%s):顯示錯誤文字,不送出;改成今天可以送出", async (language) => {
    const text = messages[language].cats;
    const { result } = renderHook(() => useChooseLanguage());
    act(() => result.current(language));
    onTestFinished(() => {
        vi.useRealTimers();
        act(() => result.current("zh"));
    });
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-20T16:00:00Z"));
    const sent: unknown[] = [];
    server.use(
        http.post("*/api/v1/cat-care/cats", async ({ request }) => {
            sent.push(await request.json());
            return HttpResponse.json({ ...cat, id: "cat-new" }, { status: 201 });
        }),
    );
    const { actor } = await openPage("/cats/new");

    await actor.type(await screen.findByLabelText(text.name), "Nori");
    const birthdate = screen.getByLabelText(text.birthdateOptional);
    await actor.type(birthdate, "2026-12-22");
    await actor.click(screen.getByRole("button", { name: text.create }));

    expect(await screen.findByText(text.errors.birthdateFuture)).toBeTruthy();
    expect(sent).toEqual([]);

    await actor.clear(birthdate);
    await actor.type(birthdate, "2026-12-21");
    await actor.click(screen.getByRole("button", { name: text.create }));

    await waitFor(() => expect(sent).toEqual([{ name: "Nori", birthdate: "2026-12-21", notes: "" }]));
});

test.each([
    ["早", "Pacific/Auckland", "2026-12-20T14:00:00Z", "2026-12-20", "2026-12-21"],
    ["晚", "America/Los_Angeles", "2026-12-20T16:00:00Z", "2026-12-21", "2026-12-22"],
])("編輯貓咪,手機時區比台灣%s:台灣的明天顯示錯誤且不送出,台灣的今天可以送出", async (_, zone, now, today, tomorrow) => {
    onTestFinished(() => {
        vi.useRealTimers();
        vi.unstubAllEnvs();
    });
    vi.stubEnv("TZ", zone);
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(now));
    const sent: unknown[] = [];
    server.use(
        http.patch(catPath, async ({ request }) => {
            sent.push(await request.json());
            return HttpResponse.json({ ...cat, birthdate: today });
        }),
    );
    const { actor } = await openPage(`/cats/${cat.id}/edit`);

    await waitFor(() => expect(document.querySelector<HTMLInputElement>("#name")?.value).toBe(cat.name));
    const birthdate = screen.getByLabelText(cats.birthdateOptional);
    await actor.type(birthdate, tomorrow);
    await actor.click(screen.getByRole("button", { name: cats.save }));

    expect(await screen.findByText(cats.errors.birthdateFuture)).toBeTruthy();
    expect(sent).toEqual([]);

    await actor.clear(birthdate);
    await actor.type(birthdate, today);
    await actor.click(screen.getByRole("button", { name: cats.save }));

    await waitFor(() => expect(sent).toEqual([{ name: cat.name, birthdate: today, notes: null }]));
});

test("貓咪詳情的退出確認框:按退出開啟,取消後關閉並可再開", async () => {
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

const other = { id: "user-2", name: "Other", email: "other@example.com", image: null };

async function confirmLeave(chipPlayerId: string | null, members: (typeof other | typeof player)[], refusal?: string) {
    const left: string[] = [];
    server.use(
        http.get("*/api/v1/cat-care/cats", () => HttpResponse.json([{ ...cat, chipPlayerId }])),
        http.get(`${catPath}/players`, () => HttpResponse.json(members)),
        http.delete(`${catPath}/players/me`, ({ request }) => {
            left.push(new URL(request.url).pathname);
            return refusal
                ? HttpResponse.json({ error: refusal }, { status: 409 })
                : new HttpResponse(null, { status: 204 });
        }),
    );
    const view = await openPage(`/cats/${cat.id}`);
    await screen.findByText(player.email);
    await view.actor.click(screen.getByRole("button", { name: "退出" }));
    await view.actor.click(screen.getByRole("button", { name: "確定退出" }));
    return { ...view, left };
}

test("晶片登記人退出被擋下,看得到前往轉移", async () => {
    const { left, pathname } = await confirmLeave(player.id, [player, other], "chip_holder");

    expect(await screen.findByRole("button", { name: "前往轉移晶片登記人" })).toBeTruthy();
    expect(screen.getByText("你是這隻貓咪的晶片登記人,請先轉移晶片登記人才能退出")).toBeTruthy();
    expect(screen.getByText("晶片登記人", { selector: "span" })).toBeTruthy();
    expect(screen.queryByText("chip_holder")).toBeNull();
    expect(left).toHaveLength(1);
    expect(pathname()).toBe(`/cats/${cat.id}`);
});

test("沒有登記人的貓只剩自己時退出被擋下,看得到原因,沒有前往轉移", async () => {
    const { left, pathname } = await confirmLeave(null, [player], "would_orphan");

    expect(await screen.findByText("你是這隻貓咪唯一的成員,無法退出")).toBeTruthy();
    expect(screen.queryByText("would_orphan")).toBeNull();
    expect(screen.queryByRole("button", { name: "前往轉移晶片登記人" })).toBeNull();
    expect(left).toHaveLength(1);
    expect(pathname()).toBe(`/cats/${cat.id}`);
});

test("不是晶片登記人的成員可以退出", async () => {
    const { left, pathname } = await confirmLeave(other.id, [player, other]);

    await waitFor(() => expect(pathname()).toBe("/cats"));
    expect(left).toEqual([`/api/v1/cat-care/cats/${cat.id}/players/me`]);
});

test("邀請沒登入過的人,說明請對方先登入一次,輸入的 Email 還在", async () => {
    const sent: unknown[] = [];
    server.use(
        http.post(`${catPath}/players`, async ({ request }) => {
            sent.push(await request.json());
            return HttpResponse.json({ error: "user_not_found" }, { status: 404 });
        }),
    );
    const { actor } = await openPage(`/cats/${cat.id}/invite`);
    const email = "nobody@example.com";
    await actor.type(await screen.findByLabelText("Email"), email);
    await actor.click(screen.getByRole("button", { name: "送出邀請" }));

    expect(await screen.findByText("查無此帳號,請對方先用 Google 登入一次 cat-care,再邀請一次")).toBeTruthy();
    expect(screen.getByLabelText<HTMLInputElement>("Email").value).toBe(email);
    expect(sent).toEqual([{ email }]);
});

test("邀請照護者成功後回詳情頁,馬上看到新成員", async () => {
    const invited = { id: "user-2", name: "Momo Keeper", email: "momo@example.com", image: null };
    const players = [player];
    const sent: unknown[] = [];
    server.use(
        http.get(`${catPath}/players`, () => HttpResponse.json(players)),
        http.post(`${catPath}/players`, async ({ request }) => {
            sent.push(await request.json());
            players.push(invited);
            return HttpResponse.json(invited, { status: 201 });
        }),
    );
    const { actor, pathname } = await openPage(`/cats/${cat.id}`);
    await actor.click(await screen.findByRole("link", { name: cats.invite }));
    await actor.type(await screen.findByLabelText("Email"), invited.email);
    await actor.click(screen.getByRole("button", { name: cats.sendInvite }));

    expect(await screen.findByText(invited.name)).toBeTruthy();
    expect(pathname()).toBe(`/cats/${cat.id}`);
    expect(sent).toEqual([{ email: invited.email }]);
});

test("貓咪編輯清空出生日期與備註(只打空白):送出清空,詳情頁不再顯示舊內容", async () => {
    const sent: unknown[] = [];
    const full = { ...cat, birthdate: "2020-03-15", notes: "原備註" };
    let stored = full;
    server.use(
        http.get("*/api/v1/cat-care/cats", () => HttpResponse.json([stored])),
        http.patch(catPath, async ({ request }) => {
            const body = (await request.json()) as Partial<typeof full>;
            sent.push(body);
            stored = { ...stored, ...body };
            return HttpResponse.json(stored);
        }),
    );
    const { actor, pathname } = await openPage(`/cats/${cat.id}/edit`);

    const birthdate = await screen.findByLabelText(cats.birthdateOptional);
    await waitFor(() => expect((birthdate as HTMLInputElement).value).toBe("2020-03-15"));
    await actor.clear(birthdate);
    const notes = document.querySelector<HTMLTextAreaElement>("#notes")!;
    await actor.clear(notes);
    await actor.type(notes, "   ");
    await actor.click(screen.getByRole("button", { name: messages.zh.common.save }));

    await waitFor(() => expect(sent).toEqual([{ name: cat.name, birthdate: null, notes: null }]));
    await waitFor(() => expect(pathname()).toBe(`/cats/${cat.id}`));
    await waitFor(() => expect(screen.getAllByText(cats.notFilled)).toHaveLength(2));
    expect(screen.queryByText("2020-03-15")).toBeNull();
    expect(screen.queryByText("原備註")).toBeNull();
});
