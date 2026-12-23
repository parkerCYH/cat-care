import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { fileURLToPath } from "node:url";
import { setTimeout as sleep } from "node:timers/promises";

export const PARKER_ORIGIN = "http://localhost:3002";
const root = fileURLToPath(new URL("../../../parker-api/", import.meta.url));
const stub = new URL("./google-stub.mjs", import.meta.url).href;

const PARKER_DATABASE_URL =
    process.env.PARKER_DATABASE_URL ?? "postgres://parker:parker@localhost:5433/parker_api";

const parkerEnv = {
    ...process.env,
    PORT: "3002",
    DATABASE_URL: PARKER_DATABASE_URL,
    BETTER_AUTH_URL: PARKER_ORIGIN,
    GOOGLE_CLIENT_ID: "full-login-google-client-id",
    GOOGLE_CLIENT_SECRET: "full-login-google-client-secret",
    VERCEL_ENV: "",
    SENTRY_DSN: "",
    KV_REST_API_URL: "",
    KV_REST_API_TOKEN: "",
};

function runInParkerApi(body: string) {
    const code = `(async () => {
        const testing = await import("./src/modules/auth/testing.ts");
        const { auth } = await import("./src/modules/auth/index.ts");
        const result = await (async () => { ${body} })();
        console.log("RESULT " + JSON.stringify(result ?? null));
        process.exit(0);
    })();`;
    const output = execFileSync("node_modules/.bin/tsx", ["--env-file=.env", "-e", code], {
        cwd: root,
        env: parkerEnv,
        encoding: "utf8",
    });
    return JSON.parse(/^RESULT (.*)$/m.exec(output)![1]!) as unknown;
}

const playerIdsByEmail = (email: string) =>
    `(await testing.findPlayerRowsByEmail(${JSON.stringify(email)})).map((row) => row.id)`;

export function findParkerPlayerIds(email: string) {
    return runInParkerApi(`return ${playerIdsByEmail(email)};`) as string[];
}

export function renameParkerPlayer(email: string, name: string) {
    runInParkerApi(`const [id] = ${playerIdsByEmail(email)};
        await (await auth.$context).internalAdapter.updateUser(id, { name: ${JSON.stringify(name)} });`);
}

export function createParkerPlayer(email: string) {
    runInParkerApi(`await (await auth.$context).internalAdapter.createUser(
        { email: ${JSON.stringify(email)}, name: "Parker Only", emailVerified: true });`);
}

export function changeParkerPlayerImage(email: string, image: string) {
    runInParkerApi(`const [id] = ${playerIdsByEmail(email)};
        await (await auth.$context).internalAdapter.updateUser(id, { image: ${JSON.stringify(image)} });`);
}

export function deleteParkerPlayer(email: string) {
    runInParkerApi(`await testing.deletePlayerRowsById(${playerIdsByEmail(email)});`);
}

export function registerApp(redirectUri: string) {
    const output = execFileSync(
        "node_modules/.bin/tsx",
        ["--env-file=.env", "scripts/oauth-client.ts", "create", "cat-care-full-login", redirectUri],
        { cwd: root, env: parkerEnv, encoding: "utf8" },
    );
    return {
        clientId: /client_id: (\S+)/.exec(output)![1]!,
        clientSecret: /client_secret: (\S+)/.exec(output)![1]!,
    };
}

async function isUp() {
    return fetch(`${PARKER_ORIGIN}/api/v1/auth/better/oauth2/userinfo`).then(
        () => true,
        () => false,
    );
}

export async function startParkerApi(): Promise<ChildProcess> {
    if (await isUp()) throw new Error("3002 已經有服務,先關掉");
    const child = spawn(
        process.execPath,
        ["--env-file=.env", "--import", "tsx", "--import", stub, "src/index.ts"],
        { cwd: root, env: parkerEnv, stdio: ["ignore", "ignore", "inherit"] },
    );
    for (let attempt = 0; attempt < 100; attempt += 1) {
        if (await isUp()) return child;
        await sleep(200);
    }
    child.kill();
    throw new Error("parker-api 啟動逾時");
}

export async function stopParkerApi(child: ChildProcess) {
    if (child.exitCode !== null || child.signalCode !== null) return;
    const exited = new Promise((resolve) => child.once("exit", resolve));
    child.kill();
    await exited;
}
