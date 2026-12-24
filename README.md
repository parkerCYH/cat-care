# cat-care

Mobile-only PWA for tracking a cat's health records. The screens call this repo's own backend
(`api/`) on the same origin under `/api/v1/cat-care/*`. `parker-api` is only the login service.

Spec source of truth: GitHub issue #1 (wayfinder map) and its child tickets — see
`docs/agents/init-frontend.md` before touching anything here.

## Scripts

```bash
npm install
npm run dev          # start Vite dev server
npm run build         # typecheck (tsc -b) + production build
npm run lint           # eslint
npm run test:e2e      # Playwright e2e (see below)
npm run api:codegen   # regenerate src/api/generated* from this repo's backend OpenAPI spec
```

`npm run dev` forwards `/api` to `npm run dev:api` (`http://localhost:3005`, override with
`API_PROXY_TARGET`). `npm run api:codegen` also needs `npm run dev:api` running.

## 後端

入口是 `api/index.ts`,程式在 `server/`,路徑是 `/api/v1/cat-care/*`。

```bash
docker compose up -d postgres  # Postgres 18,port 5435,資料庫 cat_care
npm run db:migrate             # 套用 drizzle/ 的 migration,只接受本機資料庫
npm run dev:api                # http://localhost:3005,讀 .env
npm run test:api               # API 測試
npm run test:full-login        # 完整登入測試,不進 CI
npm run db:generate            # 改了 schema 之後產生 migration
```

雲端容器沒有 docker,在外層 repo 根目錄跑 `node scripts/cloud-test-env.mjs apps/cat-care`。

變數見 `.env.example`:

- `DATABASE_URL`:沒設時所有查詢都失敗並說明原因。
- `APP_URL`:畫面的網址,登入導回用。
- `BETTER_AUTH_SECRET`:session cookie 的簽章密鑰。
- `PARKER_AUTH_URL`、`PARKER_CLIENT_ID`、`PARKER_CLIENT_SECRET`:登入服務位址與登記到的 client。導回網址是 `<APP_URL>/api/v1/cat-care/auth/callback/parker`,在 `parker-api` 用 `pnpm oauth-client create` 登記。
- `TEST_ACCOUNTS_ENABLED`:`true` 且資料庫在本機、不是正式環境時,`POST /api/v1/cat-care/auth/test-accounts` 可用,其他情況回 404。
- `SENTRY_DSN`:沒設就不回報錯誤。

`npm run test:full-login` 需要 `../parker-api` 已裝好套件、有 `.env`、資料庫開著,而且 3002 沒有服務。

## e2e(Playwright)

前置:本機的資料庫已啟動、migration 已套用(見上面「後端」)。Playwright 1.62.1 需要已安裝的 chromium-1234,不由專案下載。

```bash
npm run test:e2e
```

- 不需要 `parker-api`。自動啟動 cat-care 的後端兩個(`:3015` 給開發版、`:3016` 給建置版)、假的登入服務(`:4015`、`:4016`)、dev server(`:5273`)、build 版的 preview(`:5274`)。port 被占用會直接失敗。可用 `E2E_API_URL`、`E2E_PREVIEW_API_URL`、`E2E_WEB_URL`、`E2E_PREVIEW_URL`、`E2E_DATABASE_URL` 改。
- `E2E_API_URL` 或 `E2E_PREVIEW_API_URL` 不是本機網址時,載入設定就停下,不會建立任何資料。
- 每個測試用 `POST /api/v1/cat-care/auth/test-accounts` 建立自己的測試帳號,把拿到的 cookie 放進瀏覽器。測試帳號與資料留在本機資料庫,不會清掉。
- `e2e/login-acceptance.spec.ts` 從畫面走完整登入,登入服務用 `e2e/support/fake-parker.ts`。
- 照片辨識、健康建議、聊天用 `e2e/support/ai-double.ts` 的替身,不會呼叫真的 AI。替身只由 `e2e/support/api-server.ts` 掛上,沒有環境變數可以打開。
- 測試結果、截圖、trace、`dist-e2e` 都在 gitignore 內。

## API client codegen — why generated output is committed

`orval.config.ts` points at the local backend's `/openapi.json` and generates two things:
TanStack Query hooks (`src/api/generated/`, `client: 'react-query'`) and Zod schemas
(`src/api/generated-zod/`, `client: 'zod'`) that React Hook Form consumes directly, per
issue #2's decision to not hand-maintain a second validation schema.

This output is **committed**, not gitignored-and-regenerated-in-CI: the production build
runs on Vercel, which has no route to a developer's `localhost:3005`. Codegen can only
happen locally against a running backend, so the generated files have to already be in
the tree for `vite build` to succeed anywhere else. Re-run `npm run api:codegen` and
commit the diff whenever the backend's API surface changes.

## Layout

- `src/lib/session.ts` — current user, sign-in and sign-out. The session is an httpOnly cookie;
  nothing about it is stored in localStorage. Signing out also clears the cached cats list.
- `src/lib/legacyClientData.ts` — on startup, removes the login data and cats cache left behind by
  versions that called `parker-api` directly.
- `src/api/mutator.ts` — axios instance + orval's `client: 'react-query'` mutator. On any 401 it
  clears the session so the router sends the user to `/login`.
- `src/routes/router.tsx` — route table. Convention: any screen with an input field is a
  standalone route; a pure yes/no confirmation is `<ConfirmDialog>`
  (`src/components/ConfirmDialog.tsx`), never a route.
- `src/components/layout/AppLayout.tsx` — hamburger-menu shell (no bottom tab bar);
  `CatSwitcher.tsx` is a stub dropdown, not yet wired to real cat data.
- `src/components/EmptyState.tsx`, `src/components/RetryState/{RetryButton,RetryListItem}.tsx`
  — shared empty/error-state primitives per issue #11. Both retry variants render red;
  they're distinguished by their text content, not color.

## What's NOT built yet

Phase 0 (this scaffold) intentionally has no real feature pages — home, bowel records,
weight records, and cat management land in separate tickets/agents (#6–#9), see
`docs/agents/init-frontend.md` for the split.

## 正式站冒煙

對正式站 cat-care 的檢查,不進預設 `npm run test:e2e`。

- 指令:`npx playwright test -c playwright.smoke.config.ts --workers=3`
- 環境變數:`SMOKE_CAT_CARE_URL`(預設 `https://cat-care-hazel.vercel.app`)、`SMOKE_COMMIT`(有帶就核對 `/api/v1/cat-care/health` 與 `/version.json` 的 commit 開頭)。
- 留下的資料:開始登入那一條會在資料庫留一筆會過期的登入暫存紀錄(`auth.verifications`)。不建立帳號,不碰貓咪與照護紀錄,不呼叫 AI。

## AI

驗血照片辨識、健康建議、聊天由後端直接呼叫 AI。`AI_PROVIDER` 選入口:`gateway`(預設,模型用 `AI_GATEWAY_MODEL`)或 `google`(需要 `GOOGLE_GENERATIVE_AI_API_KEY` 與 `AI_GOOGLE_MODEL`)。

切到 `google` 免費金鑰以後,送去的內容(照片、驗血數值、聊天)會被 Google 拿去改進產品。
