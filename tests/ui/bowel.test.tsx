import { waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { expect, test } from "vitest";
import { catPath, user as player } from "./api";
import { openPage } from "./render";
import { server } from "./setup";

const record = {
    id: "bowel-1",
    recordedAt: "2026-01-02T03:04:00.000Z",
    recordedBy: player.id,
    stoolType: "hard",
    isAbnormal: true,
    notes: "原備註",
};

test("排便編輯帶入原值", async () => {
    server.use(http.get(`${catPath}/bowel-movements`, () => HttpResponse.json([record])));
    await openPage(`/bowel/${record.id}/edit`);

    const field = <T extends HTMLElement>(id: string) => document.querySelector<T>(id);
    await waitFor(() => expect(field<HTMLTextAreaElement>("#notes")?.value).toBe("原備註"));
    expect(field<HTMLSelectElement>("#stoolType")!.value).toBe("hard");
    expect(document.querySelector<HTMLInputElement>('input[type="checkbox"]')!.checked).toBe(true);
});
