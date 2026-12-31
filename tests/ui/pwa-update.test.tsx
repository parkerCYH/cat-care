import { render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";

test("系統語言英文時,更新提示是英文", async () => {
    vi.stubGlobal("navigator", { language: "en-US", userAgent: navigator.userAgent });
    const { PwaUpdatePrompt } = await import("@/components/PwaUpdatePrompt");
    render(<PwaUpdatePrompt />);

    expect(screen.getByRole("button", { name: "Update now" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Later" })).toBeTruthy();
    expect(screen.getByText("A new version is available")).toBeTruthy();
    const labels = Array.from(document.querySelectorAll("[aria-label], [placeholder]")).map(
        (node) => `${node.getAttribute("aria-label") ?? ""} ${node.getAttribute("placeholder") ?? ""}`,
    );
    expect([document.body.textContent, ...labels].join("\n").match(/[\u4e00-\u9fff]+/g)).toBeNull();
    vi.unstubAllGlobals();
});
