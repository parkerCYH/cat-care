# cat-care

A mobile-first web app (installable PWA) for keeping track of a cat's health at home: bowel
movements, weight, fluid injections, vomiting and bloodwork, shared between everyone who looks
after the cat.

The interface is in Traditional Chinese.

**Live site:** https://cat-care-hazel.vercel.app (using it requires signing in with Google)

## Screenshots

All data shown is made-up test data.

| Home | History: list | History: calendar | History: chart |
| --- | --- | --- | --- |
| <img src="docs/screenshots/home.png" alt="Home screen with one button per record type and the latest records" width="200"> | <img src="docs/screenshots/history-list.png" alt="History as a list grouped by day" width="200"> | <img src="docs/screenshots/history-calendar.png" alt="History as a monthly calendar with abnormal days highlighted" width="200"> | <img src="docs/screenshots/history-chart.png" alt="History chart showing the weight trend and record dates" width="200"> |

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
| Error reporting | Sentry on the API, only when a DSN is configured |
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

You need Node.js 24 and Docker.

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
npm run test:build    # tests that run a real build, no database
npm run test:e2e      # Playwright, needs the local database
```

The end-to-end suite starts its own frontend, API and stand-in login service, and replaces the AI
model with a stub. Each test creates its own account. It expects a Playwright Chromium to be
installed already (`npx playwright install chromium`).

`test:build` runs the two tests that build the app in a temporary copy, and `test:api` leaves them
out. `scripts/mockup-build-guard.test.ts` checks that a production build contains nothing from the
mockup, and `scripts/version-json.test.ts` checks that a build writes `version.json`. Run it locally
when you change the build configuration, anything under `mockup/`, or how `version.json` is
generated.

GitHub Actions runs two jobs in parallel on pushes and pull requests to `main`: one runs `verify`,
the build tests, the migrations and the API tests, the other runs the whole Playwright suite. When the Playwright job
fails, its report, screenshots and traces can be downloaded from the run as the `playwright-results`
artifact.

A separate smoke test checks a deployed site without creating accounts or changing user data:

```bash
npx playwright test -c playwright.smoke.config.ts --workers=3
```

It targets `SMOKE_CAT_CARE_URL` and, if `SMOKE_COMMIT` is set, checks which commit is live.
The browser runs with the `zh-TW` locale. The test that starts a sign-in is skipped by default
because it stores a short-lived OAuth state row in the database; set `SMOKE_SIGN_IN=1` to run it.

## Mockup mode

The real pages and components running on fake data (MSW), with no backend and no sign-in. New
screens are settled here first.

```bash
npm run dev:mockup
npm run test:mockup
```

URL parameters (kept in the tab's sessionStorage, so they survive page changes):

| Parameter | Value | Effect |
| --- | --- | --- |
| `scenario` | `normal` (default) | Includes abnormal records |
| `scenario` | `empty` | No records at all |
| `scenario` | `error` | The records API fails |
| `scenario` | `loading` | Records never finish loading |
| `variant` | `a` (default), `b` | Alternative layouts of the same page, used on `mockup/<ticket number>` branches |

The APIs with fake data are sign-in state, the cat list, the timeline and
the vet visit record list. Any other request gets
a 501, the screen shows which one it was at the top, and nothing is forwarded to a real backend.

The cats and records are the guest mode demo data (`src/guest/data.ts`), served through the guest
adapter (`src/guest/adapter.ts`) by `mockup/fixtures.ts`. The production build fails if it
includes anything from `mockup/` or `msw`.

**Adding fake data for a new page:** add a handler to `mockup/handlers.ts` (before the final
`/api/*` one) that returns `readDemo(request.url)`; a new record format is changed in
`src/guest/` only. If the backend format changes and the client is regenerated, fake data that no longer
matches makes `npm run build` fail.

**Trying out a screen that is not settled:** work on a `mockup/<ticket number>` branch and change
the real pages there. Build at least two layouts, switched by the `variant` URL parameter.

**Once settled:** build only the chosen layout on `main`; the unchosen layouts and the `variant`
branches stay out of it. The `mockup/<ticket number>` branch is deleted afterwards. If new fields
are needed, change the backend first, run `npm run api:codegen` and complete the fake data to match
the new types.

## Project layout

```
api/       Vercel function entry
server/    Hono app: modules (auth, cat-care, ai) and shared code
drizzle/   database migrations
src/       React app: pages, components, routes, generated API client
e2e/       Playwright tests
mockup/    request handlers and fake data for mockup mode
```
