import { fireEvent, renderHook, screen, waitFor } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { act } from "react";
import { afterEach, describe, expect, test, vi } from "vitest";
import { useChooseLanguage } from "@/i18n/language";
import { messages } from "@/i18n/messages";
import { toDateTimeLocalValue } from "@/lib/date";
import { catPath, user as player } from "./api";
import { openPage } from "./render";
import { server } from "./setup";

const { bowel, common, fluid, vomit } = messages.zh;

const recordedTime = "2026-01-02T03:04:00.000Z";
const pastValue = "2026-01-03T05:06";

const bowelRecord = { id: "bowel-1", recordedAt: recordedTime, recordedBy: player.id, stoolType: "hard", isAbnormal: true, notes: "原備註" };
const vomitRecord = { id: "vomit-1", recordedAt: recordedTime, recordedBy: player.id, vomitType: "food", notes: "原備註" };
const weightRecord = { id: "weight-1", measuredAt: recordedTime, measuredBy: player.id, weightGrams: 4200, method: "catScale", notes: "原備註" };
const fluidRecord = { id: "fluid-1", injectedAt: recordedTime, injectedBy: player.id, site: "left", fluidType: "normalSaline", volumeMl: 88, notes: "原備註" };
const bloodRecord = { id: "blood-1", recordedAt: recordedTime, recordedBy: player.id, status: "confirmed", glu: 111 };

const timeInput = () => document.querySelector<HTMLInputElement>('input[type="datetime-local"]')!;
const setTime = (value: string) => fireEvent.change(timeInput(), { target: { value } });
const saveButton = () => screen.getByRole("button", { name: common.save }) as HTMLButtonElement;
const formContent = () => [
    ...[...document.querySelectorAll<HTMLInputElement>("form input, form select, form textarea")]
        .filter((field) => field !== timeInput())
        .map((field) => (field.type === "checkbox" ? String(field.checked) : field.value)),
    ...[...document.querySelectorAll("form [aria-pressed]")].map((button) => button.getAttribute("aria-pressed")),
];

async function typeNotes(actor: UserEvent) {
    await actor.type(document.querySelector("textarea")!, "新備註");
}

async function typeNumber(actor: UserEvent, value: string) {
    const input = document.querySelector<HTMLInputElement>('input[type="number"], input[inputmode="decimal"]')!;
    await actor.clear(input);
    await actor.type(input, value);
}

type FormCase = {
    name: string;
    path: string;
    collection: string;
    timeKey: string;
    record?: { id: string };
    fill: (actor: UserEvent) => Promise<void>;
};

const forms: FormCase[] = [
    { name: "排便新增", path: "/bowel/new", collection: "bowel-movements", timeKey: "recordedAt", fill: typeNotes },
    { name: "排便編輯", path: "/bowel/bowel-1/edit", collection: "bowel-movements", timeKey: "recordedAt", record: bowelRecord, fill: typeNotes },
    {
        name: "嘔吐新增",
        path: "/vomit/new",
        collection: "vomit-records",
        timeKey: "recordedAt",
        fill: async (actor) => {
            const select = document.querySelector("select");
            if (select) await actor.selectOptions(select, "food");
            else await actor.click(screen.getByRole("button", { name: vomit.types.food }));
            await typeNotes(actor);
        },
    },
    { name: "嘔吐編輯", path: "/vomit/vomit-1/edit", collection: "vomit-records", timeKey: "recordedAt", record: vomitRecord, fill: typeNotes },
    {
        name: "點滴新增",
        path: "/fluid-injection/new",
        collection: "fluid-injections",
        timeKey: "injectedAt",
        fill: async (actor) => {
            await actor.click(screen.getByRole("button", { name: fluid.sites.left }));
            await actor.selectOptions(document.querySelector("select")!, "normalSaline");
            await typeNumber(actor, "50");
            await typeNotes(actor);
        },
    },
    { name: "點滴編輯", path: "/fluid-injection/fluid-1/edit", collection: "fluid-injections", timeKey: "injectedAt", record: fluidRecord, fill: typeNotes },
    {
        name: "體重新增",
        path: "/weight/new",
        collection: "weight-records",
        timeKey: "measuredAt",
        fill: async (actor) => {
            await typeNumber(actor, "4.5");
            await typeNotes(actor);
        },
    },
    { name: "體重編輯", path: "/weight/weight-1/edit", collection: "weight-records", timeKey: "measuredAt", record: weightRecord, fill: typeNotes },
    { name: "驗血新增", path: "/bloodwork/new", collection: "bloodwork-records", timeKey: "recordedAt", fill: (actor) => typeNumber(actor, "99") },
    { name: "驗血編輯", path: "/bloodwork/blood-1/edit", collection: "bloodwork-records", timeKey: "recordedAt", record: bloodRecord, fill: (actor) => typeNumber(actor, "99") },
];

async function openForm({ path, collection, record, fill }: FormCase) {
    const sent: Record<string, unknown>[] = [];
    const capture = async ({ request }: { request: Request }) => {
        sent.push((await request.json()) as Record<string, unknown>);
        return HttpResponse.json({}, { status: 500 });
    };
    server.use(
        http.get(`${catPath}/${collection}`, () => HttpResponse.json(record ? [record] : [])),
        http.post(`${catPath}/${collection}`, capture),
        http.patch(`${catPath}/${collection}/:id`, capture),
    );
    const page = await openPage(path);
    await waitFor(() => expect(saveButton().disabled).toBe(false));
    await fill(page.actor);
    return { ...page, sent };
}

describe.each(forms)("$name", (form) => {
    test("時間填明天不送出,改成過去的時間後送出", async () => {
        const { actor, pathname, sent } = await openForm(form);
        const filled = formContent();
        const tomorrow = toDateTimeLocalValue(new Date(Date.now() + 86_400_000).toISOString());

        setTime(tomorrow);
        await actor.click(saveButton());

        expect(await screen.findByText(bowel.errors.timeInFuture)).toBeTruthy();
        expect(pathname()).toBe(form.path);
        expect(timeInput().value).toBe(tomorrow);
        expect(formContent()).toEqual(filled);
        expect(sent).toEqual([]);

        setTime(pastValue);
        await actor.click(saveButton());

        await waitFor(() => expect(sent).toHaveLength(1));
        expect(sent[0]![form.timeKey]).toBe(new Date(pastValue).toISOString());
    });
});

describe("以按儲存的那一刻為現在", () => {
    afterEach(() => {
        vi.useRealTimers();
    });

    test.each([
        ["打開之後、按儲存之前的時間", "2026-03-01T10:20"],
        ["跟現在同一分鐘", "2026-03-01T10:30"],
    ])("%s可以送出", async (_, value) => {
        vi.useFakeTimers({ toFake: ["Date"] });
        vi.setSystemTime(new Date("2026-03-01T10:00:00"));
        const { actor, sent } = await openForm(forms[0]!);
        vi.setSystemTime(new Date("2026-03-01T10:30:45"));

        setTime(value);
        await actor.click(saveButton());

        await waitFor(() => expect(sent).toHaveLength(1));
        expect(sent[0]!.recordedAt).toBe(new Date(value).toISOString());
    });
});

test("英文介面顯示英文的未來時間錯誤訊息", async () => {
    const { actor } = await openForm(forms[0]!);
    const { result } = renderHook(() => useChooseLanguage());
    act(() => result.current("en"));
    expect(messages.en.bowel.errors.timeInFuture).toBe("Time cannot be later than now");

    setTime("2999-01-01T00:00");
    await actor.click(screen.getByRole("button", { name: messages.en.common.save }));

    expect(await screen.findByText("Time cannot be later than now")).toBeTruthy();
    act(() => result.current("zh"));
});
