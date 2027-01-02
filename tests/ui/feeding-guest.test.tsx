import { cleanup, screen, waitFor } from "@testing-library/react";
import { beforeAll, expect, test, vi } from "vitest";
import { queryClient } from "@/api/queryClient";
import { startGuestMode } from "@/guest/guest";
import { useGuestStore } from "@/guest/store";
import { messages } from "@/i18n/messages";
import { openRoute } from "./render";

vi.hoisted(() => window.history.replaceState(null, "", "/demo"));

const { common, feeding, layout, settings } = messages.zh;
const feedings = () => useGuestStore.getState().records.filter((record) => record.type === "feeding");

async function open(path: string) {
    cleanup();
    queryClient.clear();
    return openRoute(path);
}

beforeAll(() => {
    vi.stubGlobal(
        "IntersectionObserver",
        class {
            observe() {}
            disconnect() {}
        },
    );
    startGuestMode();
});

test("訪客版餵食:可以新增、編輯、刪除", async () => {
    useGuestStore.getState().restoreDemoData();
    const before = feedings().length;
    let { actor, pathname } = await open("/feeding/new");
    await actor.click(await screen.findByRole("button", { name: feeding.foods.dry }));
    await waitFor(() => expect((screen.getByLabelText(feeding.grams) as HTMLInputElement).value).toBe("10"));
    await actor.click(screen.getByRole("button", { name: common.save }));
    await waitFor(() => expect(feedings()).toHaveLength(before + 1));
    const { id } = feedings().at(-1)!;

    ({ actor, pathname } = await open(`/feeding/${id}/edit`));
    await actor.click(await screen.findByRole("button", { name: feeding.foods.can }));
    await actor.click(screen.getByRole("button", { name: common.save }));
    await waitFor(() => expect(pathname()).toBe("/demo/feeding"));
    expect(feedings().at(-1)).toMatchObject({ id, food: "can", grams: null, portions: 1 });

    ({ actor } = await open(`/feeding/${id}`));
    await actor.click(await screen.findByRole("button", { name: common.delete }));
    await actor.click(screen.getAllByRole("button", { name: common.delete }).at(-1)!);
    await waitFor(() => expect(feedings()).toHaveLength(before));
});

test("訪客版餵食:舊的訪客資料沒有餵食時照樣打得開", async () => {
    useGuestStore.setState({ records: useGuestStore.getState().records.filter((record) => record.type !== "feeding") });
    await open("/feeding/new");
    const { actor } = await open("/feeding/new");
    await actor.click(await screen.findByRole("button", { name: feeding.foods.dry }));
    expect((screen.getByLabelText(feeding.grams) as HTMLInputElement).value).toBe("");
});

test("餵食:切換中英文,文字換成對的語言", async () => {
    const { actor } = await open("/cats");
    await actor.click(await screen.findByRole("button", { name: layout.openMenu }));
    await actor.click(screen.getByRole("button", { name: settings.title }));
    await actor.click(screen.getByRole("button", { name: "English" }));
    await open("/feeding/new");
    const en = messages.en.feeding;
    expect(await screen.findByRole("heading", { name: en.newTitle })).toBeTruthy();
    expect(screen.getByRole("button", { name: en.foods.pouch })).toBeTruthy();
    expect(screen.getByText(en.requiredFood)).toBeTruthy();
});
