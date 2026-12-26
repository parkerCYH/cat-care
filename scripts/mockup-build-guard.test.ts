import { exec } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const BUILD_INPUTS = [
    "index.html",
    "package.json",
    "vite.config.ts",
    "orval.config.ts",
    "playwright.config.ts",
    "playwright.mockup.config.ts",
    "postcss.config.js",
    "tailwind.config.js",
    "tsconfig.json",
    "tsconfig.app.json",
    "tsconfig.node.json",
    "tsconfig.server.json",
    "drizzle.config.ts",
    "vitest.api.config.ts",
    "vitest.full-login.config.ts",
    "vitest.global-setup.ts",
    "api",
    "server",
    "tests",
    "drizzle",
    "scripts",
    "public",
    "src",
    "mockup",
    "e2e",
    "e2e-mockup",
];

const root = path.resolve(import.meta.dirname, "..");
let project: string;

function run(command: string) {
    const env: NodeJS.ProcessEnv = { ...process.env, NODE_ENV: "production" };
    delete env.FORCE_COLOR;
    return new Promise<{ status: number; output: string }>((resolve) => {
        exec(command, { cwd: project, env, maxBuffer: 16 * 1024 * 1024 }, (error, stdout, stderr) => {
            resolve({ status: error ? 1 : 0, output: `${stdout}${stderr}` });
        });
    });
}

function edit(file: string, change: (source: string) => string) {
    const target = path.join(project, file);
    const source = fs.readFileSync(target, "utf8");
    const changed = change(source);
    expect(changed).not.toBe(source);
    fs.writeFileSync(target, changed);
}

function builtText(directory: string): string {
    return fs
        .readdirSync(directory, { recursive: true, encoding: "utf8" })
        .map((entry) => path.join(directory, entry))
        .filter((file) => fs.statSync(file).isFile() && /\.(js|css|html)$/.test(file))
        .map((file) => fs.readFileSync(file, "utf8"))
        .join("\n");
}

describe("正式 build 與 mockup 的界線", { timeout: 180_000 }, () => {
    beforeEach(() => {
        project = fs.mkdtempSync(path.join(os.tmpdir(), "cat-care-mockup-guard-"));
        for (const input of BUILD_INPUTS) {
            fs.cpSync(path.join(root, input), path.join(project, input), { recursive: true });
        }
        fs.symlinkSync(path.join(root, "node_modules"), path.join(project, "node_modules"), "dir");
    });

    afterEach(() => {
        fs.rmSync(project, { recursive: true, force: true });
    });

    it("正式 build 的輸出沒有 MSW、假資料、worker 檔與試做畫面", async () => {
        const { status, output } = await run("npm run build");

        expect(status, output).toBe(0);
        const dist = path.join(project, "dist");
        expect(fs.existsSync(path.join(dist, "mockServiceWorker.js"))).toBe(false);
        const text = builtText(dist);
        expect(text).toContain("歷史紀錄");
        for (const marker of ["mockServiceWorker", "[MSW]", "mockup@example.com", "沒有假資料", "只看異常"]) {
            expect(text).not.toContain(marker);
        }
    });

    it("假資料的欄位型別錯了,npm run build 失敗", async () => {
        edit("mockup/fixtures.ts", (source) => source.replace("weightGrams: 4200", "weightGrams: '4200'"));

        const { status, output } = await run("npm run build");

        expect(status).not.toBe(0);
        expect(output).toMatch(/mockup\/fixtures\.ts\(\d+,\d+\): error TS2322/);
    });

    it.each([
        ["假資料", "import { cats } from '../mockup/fixtures';\nconsole.log(cats);\n", "mockup/fixtures.ts"],
        ["MSW", "import { http } from 'msw';\nconsole.log(http);\n", "node_modules/msw/"],
    ])("正式程式 import %s,build 失敗", async (_name, addition, leaked) => {
        edit("src/main.tsx", (source) => addition + source);

        const { status, output } = await run("npm run build");

        expect(status).not.toBe(0);
        expect(output).toContain("正式 build 包到 mockup 的內容");
        expect(output).toContain(leaked);
    });

    it("public/ 放了 MSW worker 檔,build 失敗", async () => {
        fs.writeFileSync(path.join(project, "public/mockServiceWorker.js"), "");

        const { status, output } = await run("npm run build");

        expect(status).not.toBe(0);
        expect(output).toContain("public/mockServiceWorker.js");
    });

    it.each(["npm run build", "npx vite build --mode mockup"])(
        "正式程式引用 mockup/ 的畫面元件,%s 失敗",
        async (command) => {
            fs.mkdirSync(path.join(project, "mockup/drafts"), { recursive: true });
            fs.writeFileSync(
                path.join(project, "mockup/drafts/probe.tsx"),
                "export function Probe() {\n  return <p>probe</p>;\n}\n",
            );
            edit(
                "src/pages/History.tsx",
                (source) => "import { Probe } from '../../mockup/drafts/probe';\n" + source,
            );
            edit("src/pages/History.tsx", (source) =>
                source.replace("{filter === 'bloodwork' && (", "<Probe />\n      {filter === 'bloodwork' && ("),
            );

            const { status, output } = await run(command);

            expect(status).not.toBe(0);
            expect(output).toContain("正式 build 包到 mockup 的內容");
            expect(output).toContain("mockup/drafts/probe.tsx");
        },
    );
});
