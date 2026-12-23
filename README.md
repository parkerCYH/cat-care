# cat-care

Mobile-only PWA for tracking a cat's bowel movements and weight. The screens still call the
separate `parker-api` repo; this repo's own backend (`api/`) covers login, cats and caretakers.

Spec source of truth: GitHub issue #1 (wayfinder map) and its child tickets — see
`docs/agents/init-frontend.md` before touching anything here.

## Scripts

```bash
npm install
npm run dev          # start Vite dev server
npm run build         # typecheck (tsc -b) + production build
npm run lint           # eslint
npm run test:e2e      # Playwright e2e (see below)
npm run api:codegen   # regenerate src/api/generated* from the live backend OpenAPI spec
```

`npm run api:codegen` requires the `parker-api` backend running locally and reachable at
`http://localhost:3001` (override via `VITE_API_BASE_URL`, see `.env.example`).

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

前置:本機 docker 的 Postgres 已啟動(`apps/parker-api` 裡 `docker compose up -d postgres`)且 `pnpm db:migrate` 已套用;Playwright 1.62.1 需要已安裝的 chromium-1234,不由專案下載。

```bash
npm run test:e2e
```

- 自動啟動 parker-api(`:3011`,`HOUSE_PLAYER_ENABLED=true`)、cat-care dev server(`:5273`)、build 版的 preview(`:5274`,用來確認正式版也只有 Google 登入);port 被占用會直接失敗。可用 `E2E_API_URL`、`E2E_WEB_URL`、`E2E_PREVIEW_URL` 改。
- `E2E_API_URL` 不是本機網址時,載入設定就停下,不會建立任何資料。
- 登入頁只有 Google 登入,沒有帳號密碼表單。每個測試呼叫 parker-api 建立 House Player(沒有密碼,建立時直接拿到 session token),把 token 放進瀏覽器的 `cat-care-auth` 再開始測;結束後(失敗也一樣)用 parker-api 的刪除 API 刪掉自己建立的全部 House Player 與相關資料;清理失敗時測試也會失敗。強制停止(kill -9、斷電)不會清理,會留下資料。檔案內的測試同時跑(`fullyParallel`)。執行期間會在 `$TMPDIR/parker-api-test-runs/` 放鎖,parker-api 的 `pnpm db:reset` 會拒絕清空,結束或中斷後鎖失效。
- 測試結果、截圖、trace、`dist-e2e` 都在 gitignore 內。

## API client codegen — why generated output is committed

`orval.config.ts` points at the backend's live `/openapi.json` and generates two things:
TanStack Query hooks (`src/api/generated/`, `client: 'react-query'`) and Zod schemas
(`src/api/generated-zod/`, `client: 'zod'`) that React Hook Form consumes directly, per
issue #2's decision to not hand-maintain a second validation schema.

This output is **committed**, not gitignored-and-regenerated-in-CI: the production build
runs on Vercel, which has no route to a developer's `localhost:3001`. Codegen can only
happen locally against a running backend, so the generated files have to already be in
the tree for `vite build` to succeed anywhere else. Re-run `npm run api:codegen` and
commit the diff whenever the backend's API surface changes — `docs/agents/init-frontend.md`
notes the backend has drifted mid-flight before, so treat the live spec as the source of
truth over any cached assumption.

## Layout

- `src/stores/authStore.ts` — Zustand `useAuthStore`. `sessionToken` and `playerId`
  persist to localStorage. The session token is opaque; there is no refresh flow.
- `src/api/mutator.ts` — axios instance + orval's `client: 'react-query'` mutator. Attaches
  the bearer token, and on any 401 clears the session so the router sends the user to `/login`.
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

Better Auth 上線後對正式站 parker-api 與 cat-care 的只讀檢查,不進預設 `npm run test:e2e`。

- 指令:`npx playwright test -c playwright.smoke.config.ts --workers=3`
- 環境變數(都有預設值):`SMOKE_API_URL`(`https://parker-api.vercel.app`)、`SMOKE_CAT_CARE_URL`(`https://cat-care-hazel.vercel.app`)、`SMOKE_API_COMMIT`(有帶就核對 `/health` 的 commit 開頭)。
- 留下的資料:不建立、不修改任何正式資料。只有未登入的 GET 與亂填 code 的 POST。

## AI

驗血照片辨識、健康建議、聊天由後端直接呼叫 AI。`AI_PROVIDER` 選入口:`gateway`(預設,模型用 `AI_GATEWAY_MODEL`)或 `google`(需要 `GOOGLE_GENERATIVE_AI_API_KEY` 與 `AI_GOOGLE_MODEL`)。

切到 `google` 免費金鑰以後,送去的內容(照片、驗血數值、聊天)會被 Google 拿去改進產品。

## 正式資料庫 migration

Vercel 部署正式環境時自動跑,不用手動執行。`vercel.json` 的 build 指令先跑 `npm run build`,過了才跑 `db:migrate:deploy`,任一步失敗就不換版。`VERCEL_ENV` 不是 `production` 時跳過;是 `production` 但沒有 `DATABASE_URL` 時失敗。
