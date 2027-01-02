import { act, renderHook, screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, test } from "vitest";
import { useChooseLanguage } from "@/i18n/language";
import { messages } from "@/i18n/messages";
import { catPath } from "./api";
import { openPage } from "./render";
import { server } from "./setup";

const records = [1, 2, 3, 4, 5, 6].map((day) => ({
    id: `r${day}`,
    recordedAt: `2026-12-0${day}T03:00:00.000Z`,
    status: "confirmed",
}));

async function selectFive() {
    server.use(http.get(`${catPath}/bloodwork-records`, () => HttpResponse.json(records)));
    const { actor, pathname } = await openPage("/health-checks");
    const boxes = await screen.findAllByRole<HTMLInputElement>("checkbox");
    for (const box of boxes.slice(0, 5)) await actor.click(box);
    return { actor, boxes, pathname };
}

describe("健康建議最多選 5 筆", () => {
    test("勾滿後其他筆不能勾,取消一筆後可以再勾", async () => {
        const { actor, boxes } = await selectFive();
        expect(boxes[5].disabled).toBe(true);
        expect(screen.getByText(messages.zh.blood.selectionLimit(5))).toBeTruthy();
        await actor.click(boxes[5]);
        expect(boxes[5].checked).toBe(false);
        await actor.click(boxes[0]);
        expect(screen.queryByText(messages.zh.blood.selectionLimit(5))).toBeNull();
        await actor.click(boxes[5]);
        expect(boxes[5].checked).toBe(true);
        expect(boxes[0].disabled).toBe(true);
    });

    test("勾選後按取得建議,到建議頁並送出勾的那幾筆", async () => {
        const sent: unknown[] = [];
        server.use(
            http.post(`${catPath}/bloodwork-records/health-advice`, async ({ request }) => {
                sent.push(await request.json());
                return new HttpResponse(null, { status: 500 });
            }),
        );
        const { actor, pathname } = await selectFive();
        await actor.click(screen.getByRole("button", { name: messages.zh.blood.getAdvice }));
        await waitFor(() => expect(sent).toEqual([{ bloodworkRecordIds: ["r6", "r5", "r4", "r3", "r2"] }]));
        expect(pathname()).toBe("/bloodwork/health-advice");
    });

    test("切換中英文,說明跟著換", async () => {
        await selectFive();
        const { result } = renderHook(() => useChooseLanguage());
        await act(async () => result.current("en"));
        expect(screen.getByText(messages.en.blood.selectionLimit(5))).toBeTruthy();
        await act(async () => result.current("zh"));
        expect(screen.getByText(messages.zh.blood.selectionLimit(5))).toBeTruthy();
    });
});
