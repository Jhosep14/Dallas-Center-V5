# Dallas Center V5 — local migration

React and TypeScript frontend, a TypeScript Express backend organized as routes → controllers → models, and GraphQL between them. This checkout runs locally with the approved `v5_` tables in the existing Cloudflare D1 database and protected files in R2. Cloudflare deployment remains a separate step.

## Run locally

Use Node 22.13 or newer, npm, and the copied private assets already present in this workspace. The frontend's reference runtime is pinned in [frontend/.node-version](frontend/.node-version).

```sh
npm install
npm run dev
```

Open **http://localhost:3100** once Next is ready. The launcher waits for the backend on **http://127.0.0.1:4100** to complete its database check before starting Next. Keep `localhost:3100` as the browser origin so local OAuth, cookies and origin checks agree.

`GET /health` on port 4100 identifies the active data mode. In live mode, V5 actions use the `v5_` namespace and new classwork uploads use the `v5/` R2 prefix. The seven V4 identities and their relevant history were copied into the new namespace. See [Live data and credentials](docs/connections/LIVE-DATA-PLAN.md).

Use a V5 account or an existing migrated Dallas Games account to sign in. The backend keeps credential configuration and account handoffs in Git-ignored local storage.

## Frontend development

Use the repository skill `$my-mvc-skill` in Codex. Developers can also read the same guidelines directly. [My MVC Skill](.agents/skills/my-mvc-skill/SKILL.md) · [Dallas Center frontend instructions](frontend/AGENTS.md)

## Structure

```text
backend/
  src/
    app.ts                 Express composition
    server.ts              Local process entry
    worker.ts              Deployment-disabled placeholder
    config/                Environment and local paths
    routes/                Named operation registry, OAuth, file transport
    middleware/            Request context and cookie access
    controllers/           Auth, accounts, settings, courses, classwork,
                           schedules, assignments, games, books, contact,
                           review tools and exams
    models/                Business rules and persistence
      auth/                Sessions, credentials, Google OAuth
      classes/             Classes, enrollment, timetable
      classwork/           Units, posts, materials, replies, submissions
      assignments/         Game assignments and learner groups
      books/               Code-owned book manifest
      exams/               Preserved exam engine, scoring, editor, monitoring
      content-review/      Browser / Hidden Words review support
      games/
        connections/
        spelling-bee/
        wordle/
        strands/
        deep-vocabulary/
        hidden-words/
        the-grammar/
        browser/
        processing-information/
        party-pop/
        word-association/
        shared/            Server content registry, eligibility, quota,
                           authorized rounds, progress, vocabulary sources
    graphql/               Typed core schema and migration operations
    db/                    Live D1 connection, local adapter, migrations, fixtures
  tests/                   Isolated integration tests
  .local/                  Ignored local DB, books, exam assets, uploads
frontend/
  src/
    app/                   Next.js routes, layout, metadata and error boundaries
    views/                 Editable React screens
      home.tsx  about.tsx  courses.tsx  games.tsx  books.tsx  test.tsx  classroom.tsx
      style/               Main page styles, e.g. home.module.css
      components/          Shared controls, account UI and Home animations
      modules/             SiteHeader, SiteFooter, PageShell and theme control
      account/             onboarding/ and settings/
      classroom/           activities/ and shared classroom components
      dashboards/          admin, teacher, developer, testing and their sections
      games/               One folder per game, play/ and shared controls
      test/                Exam components, extension/ and extension-privacy/
      books/               Catalog controls and book types
      about/               Company profile
      legal/               Separate copyright, terms and privacy screens
      design/              Isolated design previews
    graphql/               Typed core requests, preserved-payload adapter
    i18n/                  Automatic interface language and translations
    styles/                Shared theme, scoped MVC styles, Tailwind
  public/                  MVC branding, original artwork and browser assets
extensions/
  dallas-exam-monitor/      Preserved exam extension source
tools/
  migration/               Source capture, source integrity, operation generation
  content/                 Isolated shared authoring workflows
  testing/                 Isolated browser checks
  connections/             Private configuration import, approved D1 mapping and verification
  preservation/            Original MVC style and asset capture
docs/
  connections/             Live mapping and verification
  preservation/            Asset manifests, browser review and typography proposal
  source-map.json          Original → V5 file map and original hashes
  MIGRATION-STATUS.md      Implemented scope and remaining work
  screenshots/             Local browser review captures
BLUEPRINT.md               Approved product decisions
```

Each game’s server content lives with that game. Game-specific preparation tools are colocated in its `tools/` directory. Browser boards, input, animation, audio capture and immediate feedback remain on the frontend. The backend authorizes accounts, classes, books, daily plays and exam attempts, selects exercise content, and persists progress. No frontend component connects directly to a database.

## Verification

```sh
npm run typecheck
npm test
npm run build
npm run verify:sources
```

`npm test` uses a temporary database. With the local frontend running, use Chrome to check account recovery, protected pages, the restored MVC pages and the typography preview. Both commands direct browser API calls to their own isolated fixture backends.

```sh
npm run test:loading
node tools/testing/restoration-review.mjs
```

The full browser smoke, registration, and play tests require an isolated fixture session. After stopping the current dev servers, start them with `DALLAS_DATA_MODE=fixtures npm run dev` for these tests.

```sh
node tools/testing/browser-smoke.mjs
node tools/testing/registration-flow.mjs
node tools/testing/game-round-flow.mjs
```

The browser script creates and removes a fictional check account. Its report is `docs/browser-smoke.json`. It checks page initialization and layout; it does not simulate every game to completion or live microphone recognition.

The source verification checks the captured original files against their recorded SHA-256 hashes. The original project directories remain outside this checkout.

See [verification results](docs/LOCAL-VERIFICATION.md) for the checks and their limits.

## Local configuration

Google OAuth and the image provider credentials were copied from V4. The MVC PostgreSQL and Supabase connections are also available from the private configuration. Live academic actions use Cloudflare D1. Google sign-in from this checkout requires `http://localhost:3100/api/auth/google/callback` to be registered for the existing client. A complete Google sign-in has yet to be verified.

The About Us form saves messages in the active database. Email delivery, real school information, social URLs, and the requested Gauss font remain open. See [migration status](docs/MIGRATION-STATUS.md).

The proposed site typography is available at [the local preview](http://localhost:3100/design/typography). Site-wide application requires design approval.
