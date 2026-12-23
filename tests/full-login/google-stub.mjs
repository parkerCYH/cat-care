const originalFetch = globalThis.fetch;
const encode = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");

globalThis.fetch = async (input, init) => {
    const url = input instanceof Request ? input.url : String(input);
    if (!url.startsWith("https://oauth2.googleapis.com/token")) return originalFetch(input, init);
    const body = input instanceof Request ? await input.text() : String(init?.body);
    const code = new URLSearchParams(body).get("code");
    if (code === "broken") return Response.json({ error: "invalid_grant" }, { status: 400 });
    const profile = JSON.parse(Buffer.from(code, "base64url").toString());
    const claims = {
        ...profile,
        iss: "https://accounts.google.com",
        aud: "full-login-google-client-id",
        email_verified: true,
    };
    const idToken = `${encode({ alg: "none", typ: "JWT" })}.${encode(claims)}.sig`;
    return Response.json({ access_token: "fake-google-access-token", id_token: idToken });
};
