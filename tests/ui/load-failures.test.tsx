import { screen } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { expect, test } from "vitest";
import { messages } from "@/i18n/messages";
import { catPath, failing } from "./api";
import { openPage } from "./render";
import { server } from "./setup";

const { login, history, home, blood, bowel, cats, chat } = messages.zh;
const cat = { id: "cat-1", name: "Mimi", archivedAt: null, birthdate: null, notes: null, chipPlayerId: "user-1" };

test.each([
    ["首頁貓清單", "/", home.catsFailed],
    ["貓咪清單", "/cats", cats.listFailed],
    ["歷史的貓清單", "/history", history.loadFailed],
    ["聊天清單", "/chat", history.loadFailed],
])("讀取失敗:%s", async (_name, path, message) => {
    server.use(failing("get", "*/api/v1/cat-care/cats"));
    const { pathname } = await openPage(path);

    expect(await screen.findByText(message)).toBeTruthy();
    expect(pathname()).toBe(path);
});

test.each([
    ["首頁紀錄", "/", history.loadFailed],
    ["歷史清單", "/history", history.loadFailed],
    ["歷史月曆", "/history?view=calendar", history.loadFailed],
    ["歷史線圖", "/history?view=chart", history.loadFailed],
    ["驗血紀錄", "/bloodwork/table", blood.loadFailed],
    ["排便詳情", "/bowel/bowel-1", bowel.loadFailed],
    ["排便編輯", "/bowel/bowel-1/edit", bowel.loadFailed],
    ["單一貓", "/cats/cat-1/edit", cats.catFailed],
    ["找不到對話", "/chat/cat-1/missing", chat.notFound],
    ["找不到驗血詳情", "/bloodwork/missing", blood.notFound],
])("讀取失敗:%s", async (name, path, message) => {
    server.use(
        name === "找不到驗血詳情"
            ? http.get(`${catPath}/*`, () => HttpResponse.json([]))
            : failing("get", `${catPath}/*`),
        failing("get", catPath),
    );
    const { pathname } = await openPage(path);

    expect((await screen.findAllByText(message)).length).toBeGreaterThan(0);
    expect(pathname()).toBe(path.split("?")[0]);
});

test("讀取失敗:成員清單", async () => {
    server.use(
        http.get(catPath, () => HttpResponse.json(cat)),
        failing("get", `${catPath}/players`),
    );
    const { pathname } = await openPage("/cats/cat-1");

    expect(await screen.findByText(cats.membersFailed)).toBeTruthy();
    expect(pathname()).toBe("/cats/cat-1");
});

test("讀取失敗:轉移頁的成員清單", async () => {
    server.use(failing("get", `${catPath}/players`));
    const { pathname } = await openPage("/cats/cat-1/transfer-chip");

    expect(await screen.findByText(cats.membersFailed)).toBeTruthy();
    expect(pathname()).toBe("/cats/cat-1/transfer-chip");
});

test("讀取失敗:單一貓的對話清單", async () => {
    server.use(failing("get", `${catPath}/conversations`));
    const { pathname } = await openPage("/chat");

    expect(await screen.findByText(history.loadFailed)).toBeTruthy();
    expect(pathname()).toBe("/chat");
});

test("沒選紀錄就進健康建議頁", async () => {
    const { pathname } = await openPage("/bloodwork/health-advice");

    expect(await screen.findByText(blood.noneSelected)).toBeTruthy();
    expect(pathname()).toBe("/bloodwork/health-advice");
});

test("連不上登入服務", async () => {
    server.use(http.post("*/api/v1/cat-care/auth/sign-in/social", () => HttpResponse.error()));
    const { actor, pathname } = await openPage("/login");
    await actor.click(await screen.findByRole("button", { name: login.googleSignIn }));

    expect(await screen.findByText(login.unreachable)).toBeTruthy();
    expect(pathname()).toBe("/login");
});

test.each([
    ["取消登入", "access_denied", login.accessDenied],
    ["登入失敗", "server_error", login.unknownError],
])("%s", async (_name, code, message) => {
    const { pathname } = await openPage(`/login/callback?error=${code}`);

    expect(await screen.findByText(message)).toBeTruthy();
    expect(pathname()).toBe("/login/callback");
});

test.each([
    ["AI 無法回應", () => HttpResponse.json({}, { status: 502 }), chat.errorAi],
    ["連線中斷", () => HttpResponse.error(), chat.errorNetwork],
])("聊天:%s", async (_name, respond, message) => {
    server.use(
        http.get(`${catPath}/conversations/talk-1/messages`, () => HttpResponse.json([])),
        http.post(`${catPath}/conversations/talk-1/messages`, respond),
    );
    const { actor, pathname } = await openPage("/chat/cat-1/talk-1");
    await actor.type(await screen.findByPlaceholderText(chat.placeholder), "哈囉{Enter}");

    expect(await screen.findByText(message)).toBeTruthy();
    expect(screen.getByText("哈囉")).toBeTruthy();
    expect(pathname()).toBe("/chat/cat-1/talk-1");
});
