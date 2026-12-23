import { randomUUID } from 'node:crypto';
import { createServer, type IncomingMessage } from 'node:http';

function profileFor(sub: string) {
  return { sub, email: `${sub}@e2e.invalid`, name: `測試帳號 ${sub.slice(0, 8)}` };
}

async function readBody(request: IncomingMessage) {
  const chunks: Buffer[] = [];
  for await (const chunk of request) chunks.push(chunk as Buffer);
  return new URLSearchParams(Buffer.concat(chunks).toString());
}

function accountPage(redirectUri: string, state: string, accountA: string, accountB: string) {
  const link = (label: string, params: Record<string, string>) => {
    const target = new URL(redirectUri);
    for (const [key, value] of Object.entries({ ...params, state })) {
      target.searchParams.set(key, value);
    }
    return `<p><a href="${target.href.replaceAll('&', '&amp;')}">${label}</a></p>`;
  };
  return [
    '<!doctype html><meta charset="utf-8"><title>選帳號</title>',
    link('帳號 A', { code: accountA }),
    link('帳號 B', { code: accountB }),
    link('取消', { error: 'access_denied' }),
  ].join('');
}

export function startFakeParker(port: number) {
  createServer(async (request, response) => {
    const url = new URL(request.url ?? '/', `http://localhost:${port}`);
    const json = (status: number, body: unknown) => {
      response.writeHead(status, { 'Content-Type': 'application/json' });
      response.end(JSON.stringify(body));
    };
    if (url.pathname === '/authorize') {
      const account = (name: string) =>
        new RegExp(`${name}=([\\w-]+)`).exec(request.headers.cookie ?? '')?.[1] ?? randomUUID();
      response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      response.end(
        accountPage(
          url.searchParams.get('redirect_uri') ?? '',
          url.searchParams.get('state') ?? '',
          account('e2e_account_a'),
          account('e2e_account_b'),
        ),
      );
      return;
    }
    if (url.pathname === '/token') {
      const code = (await readBody(request)).get('code');
      json(200, { access_token: code, token_type: 'Bearer', expires_in: 3600 });
      return;
    }
    const sub = request.headers.authorization?.replace('Bearer ', '');
    if (url.pathname === '/userinfo' && sub) {
      json(200, profileFor(sub));
      return;
    }
    json(401, { error: 'unauthorized' });
  }).listen(port);
}
