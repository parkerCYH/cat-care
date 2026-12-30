import { cleanup, configure } from "@testing-library/react";
import { setupServer } from "msw/node";
import { afterAll, afterEach, beforeAll } from "vitest";
import { queryClient } from "@/api/queryClient";
import { defaultHandlers } from "./api";

Object.defineProperty(navigator, "language", { get: () => "zh-TW" });

configure({ asyncUtilTimeout: 3_000 });

export const server = setupServer(...defaultHandlers);

queryClient.setDefaultOptions({ queries: { retry: false, refetchOnWindowFocus: false } });

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterEach(() => {
    cleanup();
    server.resetHandlers();
    queryClient.clear();
    localStorage.clear();
    sessionStorage.clear();
});
afterAll(() => server.close());

HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
};
HTMLDialogElement.prototype.close = function () {
    this.open = false;
};
Element.prototype.scrollIntoView = () => {};
