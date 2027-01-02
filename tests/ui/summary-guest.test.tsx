import { screen, waitFor } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { startGuestMode } from "@/guest/guest";
import { messages } from "@/i18n/messages";
import { GUEST_USER } from "@/lib/guestMode";
import { queryClient } from "@/api/queryClient";
import { openRoute } from "./render";
import { server } from "./setup";

vi.hoisted(() => window.history.replaceState(null, "", "/demo"));

test("訪客版看得到示範資料的摘要,不打任何 API", async () => {
    const apiRequests: string[] = [];
    server.events.on("request:start", ({ request }) => void apiRequests.push(request.url));
    startGuestMode();
    queryClient.setQueryData(["session"], GUEST_USER);
    await openRoute("/summary");
    expect(await screen.findByRole("heading", { name: messages.zh.summary.title })).toBeTruthy();
    await waitFor(() => expect(document.body.textContent).toContain(" kg"));
    expect(screen.getByRole("heading", { name: messages.zh.timeline.feeding })).toBeTruthy();
    expect(screen.getByText(messages.zh.summary.dryGiven(1, 10))).toBeTruthy();
    expect(screen.getByText("給了 1 份")).toBeTruthy();
    expect(screen.getByText("給了 0.5 份")).toBeTruthy();
    expect(apiRequests).toEqual([]);
});
