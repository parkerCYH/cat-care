import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { act } from "react";
import { beforeEach, expect, test, vi } from "vitest";
import { App } from "@/App";
import { router } from "@/routes/router";
import { cat, user } from "./api";
import { server } from "./setup";

vi.mock("@/components/PwaUpdatePrompt", () => ({ PwaUpdatePrompt: () => null }));

const SESSION = "*/api/v1/cat-care/auth/get-session";
const UNREACHABLE = "連不上伺服器,請稍後再試";

const pages = [
    ["/", () => screen.findByRole("button", { name: "開啟選單" })],
    ["/cats", () => screen.findByRole("link", { name: new RegExp(cat.name) })],
] as const;

const failures = [
    ["回 500", () => new HttpResponse(null, { status: 500 })],
    ["網路斷線", () => HttpResponse.error()],
] as const;

beforeEach(() => localStorage.setItem("cat-care:signed-in", "true"));

const session = (respond: () => Response) => server.use(http.get(SESSION, respond));
const signedIn = () => session(() => HttpResponse.json({ user }));
const signedOut = () => session(() => HttpResponse.json(null));

async function openApp(path: string) {
    await act(() => router.navigate(path));
    render(<App />);
    return userEvent.setup();
}

async function expectUnreachable(path: string) {
    expect((await screen.findByRole("alert")).textContent).toBe(UNREACHABLE);
    expect(screen.getByRole("button", { name: "重試" })).toBeTruthy();
    expect(router.state.location.pathname).toBe(path);
}

const retry = (actor: ReturnType<typeof userEvent.setup>) =>
    actor.click(screen.getByRole("button", { name: "重試" }));

for (const [failure, respond] of failures) {
    test.each(pages)(
        `讀登入狀態${failure}時打開 %s,留在原網址顯示連不上伺服器,重試成功看到原本那一頁`,
        async (path, content) => {
            session(respond);
            const actor = await openApp(path);

            await expectUnreachable(path);
            await retry(actor);
            await expectUnreachable(path);

            signedIn();
            await retry(actor);
            expect(await content()).toBeTruthy();
            expect(router.state.location.pathname).toBe(path);
        },
    );
}

test("重試後讀到沒登入,內頁轉到登入頁", async () => {
    session(() => new HttpResponse(null, { status: 500 }));
    const actor = await openApp("/cats");
    await expectUnreachable("/cats");

    signedOut();
    await retry(actor);

    expect(await screen.findByRole("button", { name: "使用 Google 登入" })).toBeTruthy();
    expect(router.state.location.pathname).toBe("/login");
});

test.each(["/", "/weight/new"])("登入過期打開 %s 到登入頁,重新登入後回到原本那一頁", async (path) => {
    signedOut();
    await openApp(path);
    expect(await screen.findByRole("button", { name: "使用 Google 登入" })).toBeTruthy();
    expect(router.state.location.pathname).toBe("/login");

    signedIn();
    await act(() => router.navigate("/login/callback"));

    await vi.waitFor(() => expect(router.state.location.pathname).toBe(path));
    expect(await screen.findByRole("button", { name: path === "/" ? "開啟選單" : "儲存" })).toBeTruthy();
});
