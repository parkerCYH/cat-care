import { act, screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { messages } from "@/i18n/messages";
import { catPath, failing, user as player } from "./api";
import { openPage } from "./render";
import { server } from "./setup";

const { common, blood } = messages.zh;

const image = new File(["x"], "report.png", { type: "image/png" });
const recognize = `${catPath}/bloodwork-records/recognize`;
const jobPath = `${catPath}/bloodwork-jobs/:jobId`;
const acceptPhoto = http.post(recognize, () => HttpResponse.json({ jobId: "job-1" }, { status: 202 }));

async function upload() {
    const page = await openPage("/bloodwork/photo");
    await screen.findByText(blood.pickPhoto);
    await page.actor.upload(document.querySelector<HTMLInputElement>("input[type=file]")!, image);
    return page;
}

const advance = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

const append = FormData.prototype.append as (this: FormData, name: string, value: string) => void;

beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.spyOn(FormData.prototype, "append").mockImplementation(function (this: FormData, name) {
        append.call(this, name, image.name);
    });
});
afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
});

test("辨識作業回失敗時馬上顯示失敗訊息,可前往手動填寫", async () => {
    server.use(
        acceptPhoto,
        http.get(jobPath, () => HttpResponse.json({ status: "failed", bloodworkRecordId: null })),
    );
    const { actor, pathname } = await upload();

    expect(await screen.findByText(blood.recognizeFailed)).toBeTruthy();
    await actor.click(screen.getByRole("button", { name: blood.goManual }));

    await waitFor(() => expect(pathname()).toBe("/bloodwork/new"));
});

test("辨識中顯示提示文字,90 秒後仍在辨識中就顯示失敗訊息", async () => {
    server.use(
        acceptPhoto,
        http.get(jobPath, () => HttpResponse.json({ status: "processing", bloodworkRecordId: null })),
    );
    await upload();
    expect(await screen.findByText(blood.recognizingHint)).toBeTruthy();

    await advance(80_000);
    expect(screen.getByText(blood.recognizing)).toBeTruthy();
    expect(screen.queryByText(blood.recognizeFailed)).toBeNull();

    await advance(20_000);
    expect(await screen.findByText(blood.recognizeFailed)).toBeTruthy();
    expect(screen.queryByText(blood.recognizing)).toBeNull();
});

test("照片上傳請求失敗時顯示辨識失敗", async () => {
    server.use(failing("post", recognize));
    await upload();

    expect(await screen.findByText(blood.recognizeFailed)).toBeTruthy();
});

test("狀態查詢一直沒有回應,90 秒後仍顯示失敗訊息", async () => {
    vi.spyOn(AbortSignal, "timeout").mockImplementation((ms) => {
        const controller = new AbortController();
        setTimeout(() => controller.abort(), ms);
        return controller.signal;
    });
    let polled = false;
    server.use(
        acceptPhoto,
        http.get(jobPath, () => {
            polled = true;
            return new Promise<never>(() => {});
        }),
    );
    await upload();
    await waitFor(() => expect(polled).toBe(true));

    await advance(120_000);

    expect(await screen.findByText(blood.recognizeFailed)).toBeTruthy();
    expect(screen.queryByText(blood.recognizing)).toBeNull();
});

test("照片辨識的草稿按編輯帶入原值", async () => {
    const draft = {
        id: "blood-1",
        recordedAt: "2026-01-02T03:04:00.000Z",
        status: "draft",
        recordedBy: player.id,
        glu: 105,
        crea: 1.4,
        bun: 30,
    };
    server.use(
        http.get(`${catPath}/bloodwork-records`, () => HttpResponse.json([draft])),
        http.get(`${catPath}/bloodwork-records/${draft.id}/health-advice`, () => HttpResponse.json([])),
    );
    const { actor } = await openPage(`/bloodwork/${draft.id}`);
    await actor.click(await screen.findByRole("button", { name: common.edit }));

    const value = (label: string) =>
        screen.getByText(label).parentElement!.parentElement!.querySelector("input")!.value;
    expect(value(blood.fields.glu)).toBe("105");
    expect(value(blood.fields.crea)).toBe("1.4");
    expect(value(blood.fields.bun)).toBe("30");
});
