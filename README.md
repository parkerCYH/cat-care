# cat-care

A mobile-first web app (installable PWA) for keeping track of a cat's health at home: bowel
movements, weight, fluid injections, vomiting and bloodwork, shared between everyone who looks
after the cat.

The interface is in Traditional Chinese.

## Mockup 模式

正式的頁面與元件配假資料(MSW),不用開後端,也不用登入。新畫面先在這裡定案。

```bash
npm run dev:mockup
npm run test:mockup
```

網址參數(存在該分頁的 sessionStorage,換頁後保留):

| 參數 | 值 | 效果 |
| --- | --- | --- |
| `scenario` | `normal`(預設) | 有異常紀錄 |
| `scenario` | `clean` | 有紀錄但沒有異常 |
| `scenario` | `empty` | 沒有任何紀錄 |
| `scenario` | `error` | 紀錄的 API 失敗 |
| `scenario` | `loading` | 紀錄一直載入中 |
| `variant` | `a`(預設)、`b` | 同一頁的不同版面 |

目前試做中:歷史頁列表的「只看異常」,`/history?type=bowel&variant=a`(開關)與 `variant=b`(兩段切換)。

目前有假資料的 API:登入狀態、貓咪清單、時間軸。其他請求回 501,畫面上方顯示是哪一支,不會轉到真的後端。

**替新頁面加假資料**:在 `mockup/fixtures.ts` 用 `src/api/generated/model` 的型別寫資料,在 `mockup/handlers.ts` 加 handler(放在最後的 `/api/*` 之前)。後端改格式、重新產生 client 後,對不上的假資料會讓 `npm run build` 失敗。

**試做還沒定案的畫面**:正式頁面只留一個插槽(`src/drafts/<頁面>.tsx`,預設什麼都不做),試做版放 `mockup/drafts/<頁面>.tsx`,在 `vite.config.ts` 加一行 alias。正式 build 只要包到 `mockup/` 或 `msw` 就失敗。

**定案後**:把選上的版面從 `mockup/drafts/` 搬進 `src/`,刪掉插槽、試做檔與 alias;沒選上的版面跟著刪,`variant` 的分支一起拿掉。需要新欄位就先改後端、`npm run api:codegen`,假資料照新型別補齊。不做的話直接刪插槽、試做檔與 alias。

## The problem

Looking after a cat with health issues means remembering when it last had a bowel movement, how
its weight has moved, when it got fluids and what the last blood test said, often across several
people. cat-care keeps those records in one place so every caregiver sees the same history, and
the history is there to look back on before a vet visit.

## Features

- **Several cats, several caregivers.** Invite another registered user to a cat by email. One
  member can be marked as the microchip registrant, and that role can be transferred. The
  registrant cannot leave the cat without transferring it first.
- **Five kinds of records:** bowel movements, weight, fluid injections, vomiting and bloodwork.
  Records can only be edited or deleted by the person who created them.
- **History** as a list, a calendar or a chart covering 1 month, 3 months or 1 year.
- **Installable PWA.** The app shell is precached, the cat list shows from cache while it
  refreshes, and the app prompts when a new version is available. Saving records needs a
  connection.

### AI features (still in testing)

- **Bloodwork photo recognition:** take a photo of a lab report and have the values read out.
- **Health advice** based on selected bloodwork records.
- **Chat** about a specific cat, with streamed replies and saved conversations.

## Architecture

```mermaid
flowchart LR
  subgraph Browser
    SPA["React SPA + service worker"]
  end
  subgraph Vercel
    Static["Static files (Vite build)"]
    API["Hono API<br/>/api/v1/cat-care/*"]
  end
  DB[("PostgreSQL")]
  Account["Central account service<br/>(OAuth, Google sign-in)"]
  AI["AI Gateway or Google AI"]

  SPA -->|loads| Static
  SPA -->|"same origin, httpOnly cookie"| API
  API -->|Drizzle ORM| DB
  API -->|"OAuth authorization code + PKCE"| Account
  API -->|AI SDK| AI
```

| Part | What it uses |
| --- | --- |
| Frontend | React 19, TypeScript, Vite, Tailwind CSS, React Router, TanStack Query, React Hook Form, Zod |
| Backend | Hono with Zod OpenAPI, running as a Vercel function (`api/index.ts` loads `server/`) |
| Database | PostgreSQL with Drizzle ORM and SQL migrations in `drizzle/` |
| Sign-in | Better Auth, as an OAuth client of a central account service shared with my other apps |
| AI | Vercel AI SDK |
| Tests | Vitest for the API, Playwright for end-to-end flows |

The frontend and the API are deployed together and served from one origin. The session is kept
in an httpOnly cookie, so page scripts cannot read that cookie.

## Technical decisions

- **One account across apps.** Sign-in is delegated to a central account service built on Better
  Auth. A person has one account and there is only one login system to maintain; each app keeps
  its own data and its own session.
- **The generated API client is committed.** [Orval](https://orval.dev) generates TanStack Query
  hooks and Zod schemas from the backend's OpenAPI document. Generation needs a running backend,
  which the production build on Vercel cannot reach, so the output is checked in. Some forms, such
  as the bloodwork form, validate with the generated schemas; others define their own rules to
  match the units and fields shown on screen.
- **Migrations run as part of the production deploy, after the build.** If either the build or
  the migration fails, the previous version stays live.
- **Test sign-in cannot be switched on in production.** The endpoint that creates test accounts
  answers 404 unless it is explicitly enabled, the database is local and the environment is not
  production.

## Running locally

You need Node.js 22 and Docker.

```bash
npm install
cp .env.example .env
docker compose up -d postgres   # PostgreSQL 18 on port 5435
npm run db:migrate              # only accepts a local database
npm run dev:api                 # API on http://localhost:3005
npm run dev                     # in a second terminal: http://localhost:5173, /api is proxied
```

Google sign-in goes through the central account service, which is not part of this repository.
To try the app without it, set `TEST_ACCOUNTS_ENABLED=true` in `.env`, restart the API, open
http://localhost:5173, run this in the browser console and reload:

```js
await fetch('/api/v1/cat-care/auth/test-accounts', { method: 'POST' });
```

The AI features need a key. `AI_PROVIDER` selects `gateway` (default, `AI_GATEWAY_API_KEY` and
optionally `AI_GATEWAY_MODEL`) or `google` (`GOOGLE_GENERATIVE_AI_API_KEY` and
`AI_GOOGLE_MODEL`). On a free Google API key, whatever is sent (photos, bloodwork values, chat)
is used by Google to improve its products. See `.env.example` for every variable.

## Tests

```bash
npm run lint
npm run build         # type check and production build
npm run verify        # lint, build and the tests that need no database
npm run test:api      # API tests, needs the local database
npm run test:e2e      # Playwright, needs the local database
```

The end-to-end suite starts its own frontend, API and stand-in login service, and replaces the AI
model with a stub. Each test creates its own account. It expects a Playwright Chromium to be
installed already (`npx playwright install chromium`).

GitHub Actions runs two jobs in parallel on pushes and pull requests to `main`: one runs `verify`,
the migrations and the API tests, the other runs the whole Playwright suite. When the Playwright job
fails, its report, screenshots and traces can be downloaded from the run as the `playwright-results`
artifact.

A separate smoke test checks a deployed site without creating accounts or changing user data:

```bash
npx playwright test -c playwright.smoke.config.ts --workers=3
```

It targets `SMOKE_CAT_CARE_URL` and, if `SMOKE_COMMIT` is set, checks which commit is live.

## Project layout

```
api/       Vercel function entry
server/    Hono app: modules (auth, cat-care, ai) and shared code
drizzle/   database migrations
src/       React app: pages, components, routes, generated API client
e2e/       Playwright tests
```
