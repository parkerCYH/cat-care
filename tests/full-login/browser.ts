import { request as httpRequest, type IncomingHttpHeaders } from "node:http";

export const CAT_CARE_ORIGIN = "http://localhost:5173";

export function createBrowser() {
    const jars = new Map<string, Map<string, string>>();
    const jarOf = (origin: string) => {
        const jar = jars.get(origin) ?? new Map<string, string>();
        jars.set(origin, jar);
        return jar;
    };

    async function send(url: URL, method: string, body?: unknown): Promise<Response> {
        const jar = jarOf(url.origin);
        const headers: Record<string, string> = {
            cookie: [...jar].map(([name, value]) => `${name}=${value}`).join("; "),
            origin: url.origin,
            "sec-fetch-mode": "navigate",
            ...(body ? { "content-type": "application/json" } : {}),
        };
        const payload = body ? JSON.stringify(body) : undefined;
        const response =
            url.origin === CAT_CARE_ORIGIN
                ? await (await import("../../server/app.js")).default.request(url.href, { method, headers, body: payload })
                : await overHttp(url, method, headers);
        for (const cookie of response.headers.getSetCookie()) {
            const [pair] = cookie.split(";");
            const index = pair!.indexOf("=");
            const name = pair!.slice(0, index);
            const value = pair!.slice(index + 1);
            if (value === "" || /max-age=0/i.test(cookie)) jar.delete(name);
            else jar.set(name, value);
        }
        return response;
    }

    return {
        call: (path: string, method = "GET", body?: unknown) =>
            send(new URL(path, CAT_CARE_ORIGIN), method, body),
        async follow(start: string, stopAt: (url: URL) => boolean) {
            let url = new URL(start);
            for (let hop = 0; hop < 10; hop += 1) {
                if (stopAt(url)) return url;
                const response = await send(url, "GET");
                const location = response.headers.get("location");
                if (!location) throw new Error(`${url.pathname} 回 ${response.status},沒有導向`);
                url = new URL(location, url);
            }
            throw new Error("導向超過 10 次");
        },
    };
}

function overHttp(url: URL, method: string, headers: Record<string, string>) {
    return new Promise<Response>((resolve, reject) => {
        const outgoing = httpRequest(url, { method, headers }, (incoming) => {
            const chunks: Buffer[] = [];
            incoming.on("data", (chunk: Buffer) => chunks.push(chunk));
            incoming.on("end", () => resolve(toResponse(incoming.statusCode!, incoming.headers, chunks)));
        });
        outgoing.on("error", reject);
        outgoing.end();
    });
}

function toResponse(status: number, incoming: IncomingHttpHeaders, chunks: Buffer[]) {
    const headers = new Headers();
    for (const [name, value] of Object.entries(incoming)) {
        for (const item of [value].flat()) if (item !== undefined) headers.append(name, item);
    }
    return new Response(Buffer.concat(chunks), { status, headers });
}
