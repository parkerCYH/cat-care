import { screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { server } from "./setup";

vi.hoisted(() => window.history.replaceState(null, "", "/demo"));
vi.mock("@/App", () => ({ App: () => null }));
vi.mock("@/components/PwaUpdatePrompt", () => ({ PwaUpdatePrompt: () => null }));
vi.mock("@/guest/guest", () => {
    throw new Error("load failed");
});

test("訪客版的程式載入失敗時顯示錯誤畫面,不打任何 API", async () => {
    const apiRequests: string[] = [];
    server.events.on("request:start", ({ request }) => void apiRequests.push(request.url));
    const root = document.body.appendChild(document.createElement("div"));
    root.id = "root";

    await import("@/main");

    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(screen.getByRole("button", { name: /重新整理|Reload/ })).toBeTruthy();
    expect(apiRequests).toEqual([]);
});
