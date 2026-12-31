import { act, renderHook, screen } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, describe, expect, test, vi } from "vitest";
import { useChooseLanguage } from "@/i18n/language";
import { messages } from "@/i18n/messages";
import { catPath } from "./api";
import { openPage } from "./render";
import { server } from "./setup";

const limited = () => HttpResponse.json({ error: "ai_daily_limit" }, { status: 429 });

afterEach(() => {
    vi.restoreAllMocks();
});

describe("到上限", () => {
    test("拍照辨識顯示說明", async () => {
        server.use(http.post(`${catPath}/bloodwork-records/recognize`, limited));
        const append = FormData.prototype.append as (this: FormData, name: string, value: string) => void;
        vi.spyOn(FormData.prototype, "append").mockImplementation(function (this: FormData, name) {
            append.call(this, name, "a.png");
        });
        const { actor } = await openPage("/bloodwork/photo");
        await screen.findByText(messages.zh.blood.pickPhoto);
        await actor.upload(document.querySelector<HTMLInputElement>("input[type=file]")!, new File(["x"], "a.png", { type: "image/png" }));
        expect(await screen.findByText(messages.zh.common.aiDailyLimit)).toBeTruthy();
    });

    test("健康建議顯示說明", async () => {
        server.use(http.post(`${catPath}/bloodwork-records/health-advice`, limited));
        await openPage("/bloodwork/health-advice", { bloodworkRecordIds: ["r1"] });
        expect(await screen.findByText(messages.zh.common.aiDailyLimit)).toBeTruthy();
    });

    test.each([
        ["顯示說明,打好的文字還在", 429, messages.zh.common.aiDailyLimit],
        ["AI 壞掉時顯示原本的錯誤訊息", 502, messages.zh.chat.errorAi],
    ])("聊天%s", async (_, status, text) => {
        server.use(
            http.get(`${catPath}/conversations/talk-1/messages`, () => HttpResponse.json([])),
            http.post(`${catPath}/conversations/talk-1/messages`, () => HttpResponse.json({}, { status })),
        );
        const { actor } = await openPage("/chat/cat-1/talk-1");
        const input = await screen.findByPlaceholderText<HTMLInputElement>(messages.zh.chat.placeholder);
        await actor.type(input, "今天沒吃飯");
        await actor.click(screen.getByRole("button", { name: messages.zh.chat.send }));
        expect(await screen.findByText(text)).toBeTruthy();
        expect(input.value).toBe(status === 429 ? "今天沒吃飯" : "");
    });

    test("重試到上限時,不蓋掉新打的字", async () => {
        let status = 502;
        server.use(
            http.get(`${catPath}/conversations/talk-1/messages`, () => HttpResponse.json([])),
            http.post(`${catPath}/conversations/talk-1/messages`, () => HttpResponse.json({}, { status })),
        );
        const { actor } = await openPage("/chat/cat-1/talk-1");
        const input = await screen.findByPlaceholderText<HTMLInputElement>(messages.zh.chat.placeholder);
        await actor.type(input, "今天沒吃飯");
        await actor.click(screen.getByRole("button", { name: messages.zh.chat.send }));
        await screen.findByText(messages.zh.chat.errorAi);
        await actor.type(input, "還吐了");
        status = 429;
        await actor.click(screen.getByRole("button", { name: messages.zh.retry.clickToRetry }));
        await screen.findByText(messages.zh.common.aiDailyLimit);
        expect(input.value).toBe("還吐了");
    });

    test("切成英文時說明是英文", async () => {
        const { result } = renderHook(() => useChooseLanguage());
        act(() => result.current("en"));
        server.use(http.post(`${catPath}/bloodwork-records/health-advice`, limited));
        await openPage("/bloodwork/health-advice", { bloodworkRecordIds: ["r1"] });
        expect(await screen.findByText(messages.en.common.aiDailyLimit)).toBeTruthy();
        act(() => result.current("zh"));
    });
});
