import { screen } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { expect, test } from "vitest";
import { messages } from "@/i18n/messages";
import { openPage, openRoute } from "./render";
import { server } from "./setup";

const signedOut = () => server.use(http.get("*/api/v1/cat-care/auth/get-session", () => HttpResponse.json(null)));

const REQUIRED = {
    zh: [
        "Parker Cheng",
        "parker.cheng.dev@gmail.com",
        "生效日期：2027-01-02",
        "名字、Email、大頭貼網址",
        "IP 和瀏覽器資訊",
        "出生日期、備註，和排便、餵食、體重、點滴、嘔吐、驗血數值，以及就醫紀錄",
        "AI 聊天內容和健康建議",
        "AI 使用次數：哪個使用者、哪一天、用了哪一種 AI 功能",
        "帳號服務，那裡也存你的帳號與登入紀錄（包括 IP）。刪除帳號時一起刪",
        "cat-care 不存照片",
        "照護者看得到彼此的名字、Email",
        "Parker 維護系統時看得到資料庫",
        "Neon，在美國東部",
        "Vercel",
        "Sentry",
        "Vercel AI Gateway 送給 Google 的 Gemini。不用 AI 功能就不會送",
        "驗血拍照辨識：送照片",
        "只送你選到的驗血數值",
        "名字、出生日期、備註、就醫紀錄以外的全部紀錄和對話內容",
        "資料還留在資料庫",
        "刪除後會從清單消失",
        "寫信請 Parker 救回來",
        "寫信要求",
        "紀錄只存在這個瀏覽器",
        "想完全刪掉也是寫信",
        "30 天內完成",
        "不會送到伺服器",
        "登入用的 cookie",
        "語言設定",
        "登入過、剛登出的記號",
        "目前選的貓",
        "上次用的體重量法",
        "登入後要回到哪一頁",
        "貓清單",
        "離線用的網站檔案",
        "訪客版另外有紀錄本身",
        "更新這一頁和日期",
    ],
    en: [
        "Parker Cheng",
        "parker.cheng.dev@gmail.com",
        "Effective date: 2027-01-02",
        "name, email and profile picture address",
        "IP address and browser information",
        "birthdate and notes, plus bowel movement, feeding, weight, fluid injection, vomiting and bloodwork values, and vet visit records",
        "AI chat messages and health advice",
        "which user used which AI feature on which day",
        "account service, which also stores your account and sign-in records (including IP address). They are deleted",
        "does not keep the photos",
        "see each other's name, email",
        "Parker can see the database",
        "Neon, in the eastern United States",
        "Vercel",
        "Sentry",
        "through Vercel AI Gateway to Google's Gemini. Nothing is sent",
        "the photo is sent",
        "only the bloodwork values you select",
        "name, birthdate, notes, all of its records except vet visits, and the conversation",
        "data stays in the database",
        "disappears from your list",
        "write to Parker to get it back",
        "Ask by email",
        "Records stay in this browser only",
        "To erase it completely",
        "within 30 days",
        "not sent to the server",
        "sign-in cookie",
        "language setting",
        "signed in or just signed out",
        "currently have selected",
        "weighing method",
        "return to after signing in",
        "cat list",
        "offline use",
        "In demo mode, also the records",
        "update this page and the date",
    ],
};

const page = () => screen.getByRole("main").textContent;

test("沒登入直接打開隱私權頁看得到中英文全部內容，切換語言換內容，不轉到登入頁", async () => {
    signedOut();
    const { actor, pathname } = await openRoute("/privacy");

    expect(await screen.findByRole("heading", { name: "隱私權政策", level: 1 })).toBeTruthy();
    for (const text of REQUIRED.zh) expect(page()).toContain(text);

    await actor.click(screen.getByRole("button", { name: "English" }));
    expect(screen.getByRole("heading", { name: "Privacy Policy", level: 1 })).toBeTruthy();
    for (const text of REQUIRED.en) expect(page()).toContain(text);
    expect(page()).not.toContain("生效日期");

    await actor.click(screen.getByRole("button", { name: "中文" }));
    expect(screen.getByRole("heading", { name: "隱私權政策", level: 1 })).toBeTruthy();
    expect(pathname()).toBe("/privacy");
});

test.each([
    ["介紹首頁", "/"],
    ["登入頁", "/login"],
])("%s:Google 按鈕下面有同意說明和連結，點開後可以返回", async (_, path) => {
    signedOut();
    const { actor, pathname } = await openRoute(path);
    const google = await screen.findByRole("button", { name: messages.zh.login.googleSignIn });
    const consent = google.nextElementSibling;
    expect(consent?.textContent).toBe("登入代表你同意隱私權政策");

    await actor.click(screen.getByRole("link", { name: "隱私權政策" }));
    expect(pathname()).toBe("/privacy");

    await actor.click(screen.getByRole("button", { name: "返回" }));
    expect(await screen.findByRole("button", { name: messages.zh.login.googleSignIn })).toBeTruthy();
    expect(pathname()).toBe(path);
});

test("系統設定有隱私權政策連結，點開後可以回到原本的頁面", async () => {
    const { actor, pathname } = await openPage("/cats");
    await actor.click(await screen.findByRole("button", { name: messages.zh.layout.openMenu }));
    await actor.click(screen.getByRole("button", { name: messages.zh.settings.title }));
    await actor.click(screen.getByRole("link", { name: "隱私權政策" }));
    expect(pathname()).toBe("/privacy");

    await actor.click(screen.getByRole("button", { name: "返回" }));
    expect(pathname()).toBe("/cats");
});
