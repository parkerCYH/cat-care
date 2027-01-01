import { act, cleanup, screen, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { expect, test, vi } from "vitest";
import { messages } from "@/i18n/messages";
import { catPath, user as player } from "./api";
import { openPage } from "./render";
import { server } from "./setup";

const { blood, chat, layout, settings } = messages.zh;
const DISCLAIMER = messages.zh.common.aiDisclaimer;
const EN_DISCLAIMER = messages.en.common.aiDisclaimer;

const conversation = `${catPath}/conversations/talk-1/messages`;
const history = [
    { id: "m-1", role: "user", content: "第一個問題" },
    { id: "m-2", role: "assistant", content: "第一個回覆" },
    { id: "m-3", role: "user", content: "第二個問題" },
    { id: "m-4", role: "assistant", content: "第二個回覆" },
];
const advice = { abnormalFindings: ["指數偏高"], possibleCauses: [], recommendedActions: [] };
const createdAt = "2026-01-02T03:04:00.000Z";
const record = { id: "blood-1", recordedAt: createdAt, status: "draft", recordedBy: player.id, glu: 105 };

function serveRecord(status: "draft" | "confirmed", adviceHistory: unknown[] = []) {
    server.use(
        http.get(`${catPath}/bloodwork-records`, () => HttpResponse.json([{ ...record, status }])),
        http.get(`${catPath}/bloodwork-records/${record.id}/health-advice`, () => HttpResponse.json(adviceHistory)),
    );
}

test("重新打開聊天,每一則 AI 回覆下面有這句,使用者訊息下面沒有", async () => {
    server.use(http.get(conversation, () => HttpResponse.json(history)));
    await openPage("/chat/cat-1/talk-1");

    await screen.findByText("第二個回覆");
    expect(screen.getAllByText(DISCLAIMER)).toHaveLength(2);
    for (const reply of ["第一個回覆", "第二個回覆"]) {
        expect(within(screen.getByText(reply).parentElement!).getByText(DISCLAIMER)).toBeTruthy();
    }
    for (const question of ["第一個問題", "第二個問題"]) {
        expect(screen.getByText(question).nextElementSibling?.textContent).not.toBe(DISCLAIMER);
    }
});

test("回覆還在出現時沒有這句,回覆完整後才有", async () => {
    let stream!: ReadableStreamDefaultController<Uint8Array>;
    server.use(
        http.get(conversation, () => HttpResponse.json([])),
        http.post(conversation, () => new HttpResponse(new ReadableStream({ start: (c) => void (stream = c) }))),
    );
    const { actor } = await openPage("/chat/cat-1/talk-1");
    await actor.type(await screen.findByPlaceholderText(chat.placeholder), "問題");
    await actor.click(screen.getByRole("button", { name: chat.send }));
    expect(screen.queryByText(DISCLAIMER)).toBeNull();

    await act(async () => stream.enqueue(new TextEncoder().encode("回覆到一半")));
    expect(await screen.findByText("回覆到一半")).toBeTruthy();
    expect(screen.queryByText(DISCLAIMER)).toBeNull();

    await act(async () => stream.close());
    expect(await screen.findByText(DISCLAIMER)).toBeTruthy();
});

test("回覆結束、這句出現後再捲到最底一次", async () => {
    let stream!: ReadableStreamDefaultController<Uint8Array>;
    server.use(
        http.get(conversation, () => HttpResponse.json([])),
        http.post(conversation, () => new HttpResponse(new ReadableStream({ start: (c) => void (stream = c) }))),
    );
    const disclaimerShownAtScroll: boolean[] = [];
    const scroll = vi.spyOn(Element.prototype, "scrollIntoView").mockImplementation(() => {
        disclaimerShownAtScroll.push(screen.queryByText(DISCLAIMER) !== null);
    });
    const { actor } = await openPage("/chat/cat-1/talk-1");
    await actor.type(await screen.findByPlaceholderText(chat.placeholder), "問題");
    await actor.click(screen.getByRole("button", { name: chat.send }));
    await act(async () => stream.enqueue(new TextEncoder().encode("完整回覆")));
    expect(await screen.findByText("完整回覆")).toBeTruthy();
    expect(disclaimerShownAtScroll.at(-1)).toBe(false);

    await act(async () => stream.close());
    expect(await screen.findByText(DISCLAIMER)).toBeTruthy();
    expect(disclaimerShownAtScroll.at(-1)).toBe(true);
    scroll.mockRestore();
});

test("健康建議的結果下面有這句", async () => {
    server.use(http.post(`${catPath}/bloodwork-records/health-advice`, () => HttpResponse.json({ advice, createdAt })));
    await openPage("/bloodwork/health-advice", { bloodworkRecordIds: [record.id] });

    await screen.findByText("指數偏高");
    expect(screen.getByText(DISCLAIMER)).toBeTruthy();
});

test("重新打開以前的健康建議也有這句", async () => {
    serveRecord("confirmed", [{ id: "advice-1", advice, createdAt }]);
    await openPage(`/bloodwork/${record.id}`);

    await screen.findByText("指數偏高");
    expect(screen.getByText(DISCLAIMER)).toBeTruthy();
});

test("辨識出來還沒確認的草稿有這句", async () => {
    serveRecord("draft");
    await openPage(`/bloodwork/${record.id}`);

    await screen.findByText(blood.noAdvice);
    expect(screen.getByText(DISCLAIMER)).toBeTruthy();
});

test("已確認的驗血紀錄沒有這句", async () => {
    serveRecord("confirmed");
    await openPage(`/bloodwork/${record.id}`);

    await screen.findByText(blood.noAdvice);
    expect(screen.queryByText(DISCLAIMER)).toBeNull();
});

test("手動輸入驗血紀錄的表單沒有這句", async () => {
    await openPage("/bloodwork/new");

    await screen.findByText(blood.manualTitle);
    expect(screen.queryByText(DISCLAIMER)).toBeNull();
});

test("切換成英文,這句換成英文", async () => {
    serveRecord("draft");
    const { actor } = await openPage("/cats");
    await actor.click(await screen.findByRole("button", { name: layout.openMenu }));
    await actor.click(await screen.findByRole("button", { name: settings.title }));
    await actor.click(await screen.findByRole("button", { name: "English" }));
    cleanup();

    await openPage(`/bloodwork/${record.id}`);

    expect(await screen.findByText(EN_DISCLAIMER)).toBeTruthy();
    expect(screen.queryByText(DISCLAIMER)).toBeNull();
});
