# Dallas Center Games V5 — migration blueprint

Approved product and architecture decisions for the V5 migration. See [migration status](docs/MIGRATION-STATUS.md) for what runs in the local app.

## 1. Purpose and architecture

Rebuild the selected parts of Dallas Games V.4 and Backend Sample MVC into this workspace. V5 will eventually replace the existing Dallas Games deployment on Cloudflare.

- Frontend: React and TypeScript. Retain the existing Next.js/vinext foundation as the proposed migration starting point, preserving existing game and exam presentation. Next page files perform routing and presentation; they do not access D1/R2 or implement application business rules.
- Backend: TypeScript and Express, organized first into routes, middleware, controllers, and models. Complex features are grouped inside those folders.
- API: GraphQL for frontend application queries and mutations. OAuth redirects/callbacks, authorized file transfers, and the existing browser-extension protocol retain the HTTP endpoints they require.
- Database: Cloudflare D1. Adapt the selected MVC relationships and PostgreSQL-specific SQL to D1.
- Files: Cloudflare R2 for existing books and for protected class materials, submissions, and exam assets where needed.
- Styling: preserve light/dark modes; introduce Tailwind gradually. Keep existing scoped game/exam styles while migrating.

There are no mandatory service, repository, per-feature infrastructure, or repeated MVC wrapper folders. A model can use small files within its feature directory when its rules, queries, or content require separation.

### Responsibilities

| Location                  | Responsibility                                                                                                                                               |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `backend/src/routes`      | Register actual HTTP entry points. The main application data route is `/graphql`.                                                                            |
| `backend/src/middleware`  | Request-level session/authentication, origin/CSRF handling, request limits, and error handling. Game play quotas are business rules, not generic middleware. |
| `backend/src/controllers` | GraphQL resolver/controller functions and HTTP action handlers. Read inputs, call models, and return results.                                                |
| `backend/src/models`      | Business rules, record-level permissions, game validation/scoring, transactions, and database/storage operations.                                            |
| `backend/src/graphql`     | API schemas, request context, and registration of controller functions as resolvers. No duplicate resolver-to-controller layer is required.                  |
| `backend/src/db`          | D1 access, versioned migrations, and controlled seeds.                                                                                                       |
| `backend/src/config`      | Runtime bindings and configuration. No committed secrets.                                                                                                    |
| `frontend/src/app`        | Next.js routes, layouts, metadata, parameters, redirects and errors.                                                                                                          |
| `frontend/src/views` | Forms, screens, game rendering, browser interaction, and temporary display state.                                                                            |
| `frontend/src/graphql`    | Typed client, operation documents, and generated client types.                                                                                               |

Request flow: React → Express route → GraphQL controller → model → D1/R2 → response → React.

Authentication happens before GraphQL execution. Models enforce permissions such as teacher ownership of a class and student ownership of a submission. Hiding a menu item is accompanied by backend enforcement.

## 2. Access roles and navigation

Terminology follows the final clarification: Guest is signed out; Visitor has an account. The proposed registration transition is Visitor → Student when an admin enrolls the learner in a formal class.

| Access  | Definition                                   | Visible/allowed sections                                                                                                                                       |
| ------- | -------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Guest   | No signed-in account; anonymous access state | Home, About Us, Courses, Games. Books, Test, Classroom, Settings, and dashboards are hidden and protected.                                                     |
| Visitor | Signed-in learner without a formal class     | Public sections, first-login form, Settings, and Test after entering an exam code. Books may open but show no class-authorized resources; no Classroom access. |
| Student | Enrolled learner                             | Assigned Classroom and classwork, authorized books, games, Test, first-login form when incomplete, and Settings.                                               |
| Teacher | Staff account                                | Assigned classes, rosters, classwork, assignments, learning administration within assigned classes, Testing dashboard, permitted books, and Settings.          |
| Admin   | Administrator                                | All classes, Admin dashboard, rebuilt Developer Console, Testing dashboard, account/enrollment management, content-review tools, and Settings.                 |

Guest is not a stored account or a fifth account role. The four account roles are Visitor, Student, Teacher, and Admin. There is no Developer account role; former developer access maps to Admin.

### Account popover

Use MVC styling. Signed-out users see Sign in, opening the MVC-style login dialog updated for public registration and Google authentication.

| Item              | Who sees it             |
| ----------------- | ----------------------- |
| Teacher dashboard | Teacher                 |
| Admin dashboard   | Admin                   |
| Developer Console | Admin                   |
| Testing dashboard | Teacher and Admin       |
| Settings          | Every signed-in account |
| Sign out          | Every signed-in account |

## 3. Daily game limits

- Guest: two different eligible games per day, one play of each.
- Signed-in visitors, students and teachers have one play of each eligible game per day.
- Website/game access is free. Remove Free/Silver/Gold plan logic, subscription activation, and class-code entitlements.
- Remove the old hold after six completed sets. Assignment completion targets do not impose a lifetime play cap.
- Admins can start fresh rounds without a daily cap and select any available game level. Only admins can open Games → Assessment and its unit reviews.
- Carry forward the existing daily boundary: midnight in Lima.
- Carry forward start-based counting: a round consumes a play when it starts. Retrying the same start request does not consume another play.
- Enforce limits in the backend, including concurrent requests. Party Pop must use the same central session/progress/usage path as the other games.
- Guest tracking uses an anonymous browser/device token; signed-in tracking uses the account ID. Anonymous limits cannot identify the same person across independent browsers/devices.

Existing game-specific content/level eligibility remains until the final level policy is confirmed. The new quota does not create unavailable exercise content or silently unlock material awaiting review.

## 4. Sections to preserve or rebuild

### Home and branding

- Preserve the V4 homepage design and animated bear.
- Remove the current Books Access, Game Access, and Royal Quiz promotional section/cards.
- For signed-out guests, retain “Follow your curiosity.”
- For signed-in users, use the MVC account/session identity to display a personalized greeting such as “Welcome back, Sarah.”
- Discard the rest of MVC's homepage layout, copy, and book-cover hero.
- Use MVC's existing website logo and favicon assets.
- Footer text is “Dallas Center Group,” appearing in the footer only. Do not replace the selected header logo with this footer text.
- Retain the MVC footer format and use the selected V4 social icons for Twitter/X, Facebook, Instagram, YouTube, and TikTok. Include role-appropriate site links and the separate legal pages.
- Mount Copyright, Terms of Service, and Privacy Policy as separate pages. The contents are planned for later.
- Preserve the existing bear-related browser effects/assets needed by the selected homepage implementation.

### Accounts, first-login form, and Settings

- Support public registration and admin-created accounts.
- Support email/password and Google sign-in. Keep the provider boundary extensible; no additional provider has been selected.
- Keep the existing first-login form and its existing questions: first/last name, username, date of birth, account email, time studying English, where English was learned, English level, skills to improve, optional promotional-email preference, and terms acceptance.
- Remove avatar selection, profile-photo upload/display, class-code input, and plan/class-code summaries. Preserve learning images, book covers, and game assets.
- Show the first-login form to users with incomplete learner profiles. Admins can access the site and its admin tools without completing the form. Learner profile completion is stored with the account.
- Replace V4 Settings/profile screens with MVC-style profile and password settings, excluding photos.
- Retain name/email editing and password changes; adapt credentials/settings for Google-linked accounts appropriately.
- Admins manually enroll students; public registration does not enroll a user into a class.
- Preserve automatic interface language: Spanish through A2; English from A2+ onward; public/default interface remains Spanish.
- Keep password/session logic in the backend. Do not carry plain SHA-256 password storage forward as the V5 storage scheme. Existing V4 credentials need a compatible migration/upgrade path that preserves account identities.

### Games

Preserve all eleven games, their content, visual assets, interactions, and useful existing tests:

1. Connections
2. Spelling Bee
3. Wordle
4. Strands
5. Deep Vocabulary
6. Hidden Words — retain the stable public ID `hidden-words`; the old implementation folder was named `hidden-vocabulary`.
7. Precision Grammar / The Grammar — stable ID `the-grammar`.
8. Browser
9. Words Per Minute — stable ID `processing-information`.
10. Party Pop
11. Word Association

Preserve the catalogue page. Reorganize code without redesigning the games. Browser code owns rendering, animation, input, microphone capture/recognition, and display state. Backend models own content selection, attempts, answer/result validation, authoritative scoring, assignments, daily limits, and persisted progress/history. Some immediate visual feedback can be computed locally; saved results must be validated by the backend.

Each game owns its server rules, readings/content, and game-specific preparation tools. Frontend assets and presentation code are grouped by the same game ID. Shared vocabulary/content banks remain where required by games even though the Dictionary Notebook feature is removed.

Retain current content-review statuses and availability boundaries. Do not describe the speech pilot or unreviewed exercise material as newly completed by the migration.

### Test and Testing dashboard

- Preserve the existing exam logic, presentation, and Testing dashboard. Visual redesign is deferred.
- Require a signed-in account before opening Test or submitting an exam code.
- Retain exam-specific codes; these are separate from the removed class access codes.
- Preserve reading, listening, writing, and speaking workflows; saved answers, timers, submissions, automatic marking, manual review, exam editing, exam snapshots, speaking assignments/timers, and supervision/activity tracking.
- Preserve the current speaking behavior, including its existing absence of points/grades.
- Preserve exam asset authorization and the exam-monitor extension, its setup/privacy pages, and required integration protocol.
- Adapt API transport, role names, and account linkage to V5 without redesigning assessment behavior.
- Preserve historical attempts, including older attempts with different identity linkage, without inventing enrollment or ownership.

### Books

- Preserve V4's library presentation, filters, existing resources, and protected PDF behavior.
- Existing PDFs remain in R2 and retain their existing object keys where possible.
- Use the MVC class/book relationship and role/class permissions to replace class-code/subscription authorization.
- A signed-out guest cannot access Books. A signed-in Visitor without class access sees no authorized resources.
- Keep books associated with classes and visible as permitted to students, teachers, and admins.
- Add/edit catalogue definitions and new materials through code and controlled deployment changes.
- Do not build admin book-management/upload/edit forms.
- Code-owned book catalogue metadata must be synchronized with the database book references needed by class foreign keys; there is no second independently maintained catalogue.

### Courses and formal classes

- Preserve the MVC public Courses layout, the level/sidebar controls, and class search.
- Keep the MVC course card’s circular teacher photo slot with the original illustrated placeholder.
- Preserve group names/identifiers/letters, teacher assignment, academic periods, dates, duration, weekly meeting display, and monthly course prices.
- Course prices are independent of free access to the website/games; no checkout or subscription system is added.
- Preserve one active formal class per student and multiple groups per teacher, following MVC behavior.
- Preserve admin creation/editing of groups and direct enrollment/reassignment of students.
- Implement the unfinished weekly timetable editing/saving workflow.
- Class identifiers remain as administrative identifiers; they do not grant access as codes.

### Classroom and classwork

- Preserve the MVC class cards, original illustrated banners, and latest-unit/activity summaries.
- Admins see all classes; teachers see assigned classes; students see their own class.
- Preserve the MVC Create menu and dialogs for units, posts, materials/files, external links, and embedded YouTube video links inside each classroom group.
- Preserve student replies and link/file submissions, authorized downloads, and teacher/admin review of submissions.
- Preserve rename/remove actions and their related-content deletion behavior.
- Carry forward current upload limits initially: teacher materials up to 10 MB and student submissions up to 5 MB.
- Store protected new files in R2 and metadata/relationships in D1, adapting MVC's previous PostgreSQL file storage implementation.
- Remove every Classroom Assessment card and the associated external-assessment-link feature. Exams live in Test.
- Remove the entire student transfer-request workflow: request forms, statuses, approval/rejection/completion actions, request history, and its V5 data model/API.
- Keep direct admin moves between classes.

### Teacher dashboard

- Preserve assigned-group selection, searchable student rosters, class details, course-book links, schedules, and access to classwork.
- Add the preserved game assignments and assignment groups/cohorts.
- Rebuild learning administration and progress/history presentation for students in the teacher's assigned classes.
- Teachers publish/manage work only within their assigned classes; backend models enforce the scope.

### Admin dashboard and Developer Console

- Preserve the MVC account directory, search/filtering, account creation/profile editing, role changes, class/group administration, teacher assignments, and direct student moves.
- Preserve the final-admin protection and other applicable account/group integrity rules.
- Add assignments, assignment groups/cohorts, learning-level administration, suspension controls, student progress/history, and administrative audit history.
- Admins operate across all classes.
- Rebuild the Developer Console as an admin-only interface. It uses the same backend models as the Admin dashboard; it does not duplicate accounts, groups, permissions, or progress records.
- Keep content-review tools: Browser image review, Hidden Words image review, and Strands audits.
- Place learner/group administration in the appropriate teacher/admin dashboard. The rebuilt console focuses on retained technical/content-review controls. Final visual grouping can be refined without changing data ownership.
- Remove the old content enable/disable/minimum-access control feature for now. This does not remove content-quality review statuses or necessary backend permissions.

### About Us, contact, and future legal pages

- Restore the MVC About Us layout and original six book covers. Leave the business description and contact details blank until the user supplies the real information.
- Preserve MVC's class explanation, English-level information, and contact section.
- Place a functional contact form below the main About Us content.
- Contact validation and message delivery are backend responsibilities. Recipient and delivery configuration are still needed; form placement is settled.
- Copyright, Terms of Service, and Privacy Policy have separate routes. Their content is later work.

### Content preparation

- Preserve useful reading ingestion, vocabulary/adjective-bank generation, CEFR/content audits, image preparation, and syllabus/document generation tools.
- Keep game-specific inputs/readings/tools inside that game's backend model directory.
- Keep shared preparation and document-generation tools isolated at the root `tools` directory.
- These tools are development/authoring utilities, not automatically new public or admin website features.

## 5. Database and seed plan

Reuse MVC's selected relational design for users/roles, formal classes, teacher assignments, books/series, periods/schedules, classwork, replies, and submissions. Adapt naming/types/constraints where D1 and the preserved V4 identities require it.

On 16 December 2026 the user approved the additive `v5_` namespace in the existing D1 database. Local app actions use that namespace and the preserved R2 connection. [Live data mapping](docs/connections/LIVE-DATA-PLAN.md).

Extend this with preserved V4 game attempts/progress, assignments/cohorts, exam data, learning profiles, content-review records, and audit history. Do not duplicate these entities across dashboards.

Preserve existing Dallas Games account IDs, Google identity links, relevant learning profiles, progress/results, assignments, exam history, and retained Cloudflare files/data. Reconcile removed feature references through explicit migrations rather than resetting the database.

Do not import MVC's historical application records. Create the requested fixtures:

| Demo group      | New fictional students | Public Courses | Authorized Classroom |
| --------------- | ---------------------- | -------------- | -------------------- |
| A2 Basic        | 3                      | Yes            | Yes                  |
| B2 Intermediate | 3                      | Yes            | Yes                  |

Create only the reference/demo teacher, period, timetable, and book associations needed to make these fixtures valid. Fixtures are explicitly fictional. Their seed must be idempotent and must not overwrite existing Cloudflare users or enroll real users without an admin decision.

Original source projects/databases remain untouched. Excluding MVC records from V5 is not a request to erase its source database.

## 6. Complete proposed folder layout

This is the intended structure, not a scaffold already created. Individual files are split further only when the code requires it. `planned` items are reserved for the later work explicitly discussed.

```text
Dallas Center - Website/
├── BLUEPRINT.md
├── package.json                         # Workspace scripts
├── package-lock.json
├── tsconfig.base.json
├── graphql-codegen.ts
├── .gitignore
├── backend/
│   ├── package.json
│   ├── tsconfig.json
│   ├── wrangler.jsonc
│   ├── .dev.vars.example
│   ├── src/
│   │   ├── app.ts                       # Express application setup
│   │   ├── worker.ts                    # Cloudflare adapter/entry
│   │   ├── config/
│   │   │   ├── environment.ts
│   │   │   └── bindings.ts
│   │   ├── middleware/
│   │   │   ├── session.ts
│   │   │   ├── authentication.ts
│   │   │   ├── request-protection.ts
│   │   │   └── error-handler.ts
│   │   ├── routes/
│   │   │   ├── index.ts
│   │   │   ├── graphql.routes.ts
│   │   │   ├── auth.routes.ts           # OAuth start/callbacks
│   │   │   ├── files.routes.ts          # Protected file transfer
│   │   │   └── exam-monitor.routes.ts   # Extension protocol
│   │   ├── controllers/
│   │   │   ├── auth.controller.ts
│   │   │   ├── users.controller.ts
│   │   │   ├── onboarding.controller.ts
│   │   │   ├── settings.controller.ts
│   │   │   ├── courses.controller.ts
│   │   │   ├── classroom.controller.ts
│   │   │   ├── schedules.controller.ts
│   │   │   ├── classwork.controller.ts
│   │   │   ├── assignments.controller.ts
│   │   │   ├── assignment-groups.controller.ts
│   │   │   ├── teacher-dashboard.controller.ts
│   │   │   ├── admin-dashboard.controller.ts
│   │   │   ├── games.controller.ts      # Shared lifecycle; delegates by game
│   │   │   ├── progress.controller.ts
│   │   │   ├── books.controller.ts
│   │   │   ├── content-review.controller.ts
│   │   │   ├── contact.controller.ts
│   │   │   └── exams/
│   │   │       ├── access.controller.ts
│   │   │       ├── attempts.controller.ts
│   │   │       ├── grading.controller.ts
│   │   │       ├── authoring.controller.ts
│   │   │       ├── speaking.controller.ts
│   │   │       └── supervision.controller.ts
│   │   ├── models/
│   │   │   ├── auth/                    # Credentials, sessions, Google
│   │   │   ├── users.model.ts           # Profiles, roles, settings, onboarding
│   │   │   ├── classes/                 # Groups, enrollment, periods, schedules
│   │   │   ├── classwork/               # Units, posts, files, links, replies, submissions
│   │   │   ├── assignments/             # Game assignments and cohort rules
│   │   │   ├── games/
│   │   │   │   ├── registry.ts          # One registry for all eleven games
│   │   │   │   ├── shared/              # Session, quota, progress, shared vocabulary
│   │   │   │   ├── connections/
│   │   │   │   ├── spelling-bee/
│   │   │   │   ├── wordle/
│   │   │   │   ├── strands/
│   │   │   │   ├── deep-vocabulary/
│   │   │   │   ├── hidden-words/
│   │   │   │   ├── the-grammar/
│   │   │   │   ├── browser/
│   │   │   │   ├── processing-information/
│   │   │   │   ├── party-pop/
│   │   │   │   └── word-association/
│   │   │   ├── exams/                   # Definitions, attempts, marking, edits, timers, tracking
│   │   │   ├── books/                   # Code-owned catalogue, access, R2 delivery
│   │   │   ├── content-review/          # Browser/Hidden Words images and Strands audits
│   │   │   ├── audit.model.ts
│   │   │   └── contact.model.ts
│   │   ├── graphql/
│   │   │   ├── index.ts                 # Schema/controller registration
│   │   │   ├── context.ts
│   │   │   ├── generated-types.ts
│   │   │   └── schema/
│   │   │       ├── identity.graphql
│   │   │       ├── academics.graphql
│   │   │       ├── classwork.graphql
│   │   │       ├── assignments.graphql
│   │   │       ├── games.graphql
│   │   │       ├── progress.graphql
│   │   │       ├── exams.graphql
│   │   │       ├── books.graphql
│   │   │       ├── dashboards.graphql
│   │   │       ├── content-review.graphql
│   │   │       └── contact.graphql
│   │   └── db/
│   │       ├── client.ts
│   │       ├── migrations/
│   │       └── seeds/                   # Reference catalogue + two demo groups/six students
│   └── tests/
│       ├── models/
│       ├── controllers/
│       ├── graphql/
│       └── migrations/
├── frontend/
│   ├── package.json
│   ├── tsconfig.json
│   ├── next.config.ts
│   ├── .node-version
│   ├── postcss.config.mjs
│   ├── src/
│   │   ├── app/                        # URL routing and Next.js boundaries
│   │   │   ├── layout.tsx
│   │   │   ├── page.tsx                # / renders views/home.tsx
│   │   │   ├── about/page.tsx
│   │   │   ├── courses/page.tsx
│   │   │   ├── games/page.tsx
│   │   │   ├── games/[gameId]/page.tsx
│   │   │   ├── books/page.tsx
│   │   │   ├── onboarding/page.tsx
│   │   │   ├── classroom/page.tsx
│   │   │   ├── classroom/[classId]/activities/page.tsx
│   │   │   ├── teacher-dashboard/page.tsx
│   │   │   ├── admin-dashboard/page.tsx
│   │   │   ├── admin-console/page.tsx
│   │   │   ├── dashboard/settings/page.tsx
│   │   │   ├── test/
│   │   │   │   ├── page.tsx
│   │   │   │   ├── dashboard/page.tsx
│   │   │   │   ├── teacher/page.tsx     # Preserve entry/compatibility behavior
│   │   │   │   ├── admin/page.tsx       # Preserve entry/compatibility behavior
│   │   │   │   ├── extension/page.tsx
│   │   │   │   └── extension/privacy/page.tsx
│   │   │   ├── copyright/page.tsx
│   │   │   ├── terms/page.tsx
│   │   │   ├── privacy/page.tsx
│   │   │   ├── developer/page.tsx      # Redirect to /admin-console
│   │   │   ├── profile/page.tsx        # Redirect to /dashboard/settings
│   │   │   ├── design/                 # Preview routes only
│   │   │   ├── not-found.tsx
│   │   │   └── error.tsx
│   │   ├── views/                      # Editable React UI
│   │   │   ├── home.tsx
│   │   │   ├── about.tsx
│   │   │   ├── courses.tsx
│   │   │   ├── games.tsx
│   │   │   ├── books.tsx
│   │   │   ├── test.tsx
│   │   │   ├── classroom.tsx
│   │   │   ├── home-locale.ts
│   │   │   ├── style/                  # <page>.module.css for main screens
│   │   │   ├── components/             # Bear, bee, account access and shared controls
│   │   │   ├── modules/                # Header, footer, theme button and page shell
│   │   │   ├── about/company-profile.json
│   │   │   ├── account/
│   │   │   │   ├── onboarding/onboarding.tsx
│   │   │   │   └── settings/settings.tsx
│   │   │   ├── classroom/
│   │   │   │   ├── components/         # Group banner
│   │   │   │   └── activities/         # activities.tsx, editor, actions and replies
│   │   │   ├── dashboards/
│   │   │   │   ├── admin-dashboard.tsx
│   │   │   │   ├── teacher-dashboard.tsx
│   │   │   │   ├── developer-dashboard.tsx
│   │   │   │   ├── testing-dashboard.tsx
│   │   │   │   ├── components/         # Directory, groups, assignments, learning
│   │   │   │   └── console/            # Content review and audits
│   │   │   ├── games/
│   │   │   │   ├── play/play.tsx       # Selects a game by ID
│   │   │   │   ├── <game-id>/          # One folder for each of the eleven games
│   │   │   │   ├── components/          # Game controls and catalog cards
│   │   │   │   ├── shared/              # Shared gameplay hooks and vocabulary
│   │   │   │   ├── data/
│   │   │   │   └── types/
│   │   │   ├── books/                  # Catalog controls and book types
│   │   │   ├── test/
│   │   │   │   ├── components/         # Exam papers, editor, timers, monitoring
│   │   │   │   ├── extension/extension.tsx
│   │   │   │   └── extension-privacy/extension-privacy.tsx
│   │   │   ├── legal/                  # Copyright, terms and privacy
│   │   │   └── design/                 # About and typography previews
│   │   ├── graphql/                    # Typed client, operations and response types
│   │   ├── i18n/                       # Language selection and translations
│   │   └── styles/                     # Tailwind entry point, site rules and MVC base
│   └── public/                         # Branding, artwork, audio and browser assets
├── extensions/
│   └── dallas-exam-monitor/
├── tools/
│   ├── content/                        # Shared vocabulary/adjective/content preparation
│   ├── syllabus/                       # Syllabus/document generation
│   ├── assets/                         # Asset manifests/copying, not a runtime feature
│   └── migration/                      # Mapping, dry runs, verification; no production reset
└── docs/
    ├── decisions.md
    ├── data-model.md
    ├── source-map.md
    ├── migration.md
    └── verification.md
```

Per-game example, using Wordle:

```text
backend/src/models/games/wordle/
├── wordle.model.ts                    # Domain/data operations
├── rules.ts                           # Pure game-specific validation/scoring where useful
├── content/                           # Private sets/solutions and provenance
└── tools/                             # Only when Wordle-specific preparation is required

frontend/src/views/games/wordle/
├── wordle.tsx
├── content.ts                        # Client content type and initial state
├── wordle.module.css
└── assets/                            # Browser-visible visual/audio assets as needed
```

The same ownership applies to all eleven games, with only the files each game actually needs. Browser microphone/recognition workers remain part of Word Association's frontend; server result validation and retained topic-scoring functions live in its backend model directory. Private exam answers/assets do not enter the frontend bundle. Existing absolute asset URLs and externally registered routes receive explicit migration mappings rather than being renamed blindly.

## 7. Explicit exclusions

- Dictionary Notebook UI and its notebook feature/API; keep vocabulary data required by games.
- Avatar selection and profile-photo features.
- Class access codes and their activation flows; keep class identifiers and exam codes.
- Silver/Gold subscriptions and plan-based access.
- The six-completed-set gameplay hold.
- Old content enable/disable/minimum-access controls.
- Royal Quiz and its placeholder links/page.
- Student group transfer requests and their approval/history workflow.
- Classroom Assessment cards and external assessment-link management.
- Admin book-management forms.
- MVC's homepage other than personalized greeting behavior.
- MVC's historical application records, apart from the new requested fictional fixtures and required reference data.
- Unselected build caches, installed dependencies, temporary outputs, and obsolete experiments. Keep the imported credentials in ignored private configuration.

## 8. Remaining inputs and proposed defaults

These do not block reviewing the folder layout, but must stay visible before the relevant implementation is finalized:

1. **English-level authority and mapping.** Keep self-reported learner level, formal class level, and per-game assigned level as separate concepts. Confirm which drives default game eligibility and automatic language after enrollment. Retain existing eligibility until this is resolved; no automatic C1/C2 game-content mapping is invented. The current V4 guest default is A2+ and B1-only games have additional restrictions; carry these forward provisionally rather than silently broadening access.
2. **About/contact inputs.** Real business description, contact details/hours, and destination/provider for delivering contact messages. The form is already fixed below the main About content.
3. **Social URLs.** V4 currently uses placeholder `#` targets. Preserve its social entries/icons, but supply real destinations before presenting the links as functional.
4. **Footer font.** The requested “Gauss” font was not found in MVC. Its current footer wordmark uses Playfair Display. Confirm the intended font/asset during branding work; the footer text itself is settled as Dallas Center Group.
5. **Seed metadata.** Proposed fictional teacher/period/schedule/price and existing-book associations for the two demo groups will be included in the seed review. Existing users are not silently assigned to those demo groups.

The frontend foundation above is a recommendation consistent with preserving V4. It does not require frontend business logic: all data ownership and authoritative actions remain in the backend.

## 9. Migration order and verification

1. Review this blueprint and source-to-target mapping. Snapshot the selected V4 working tree, including relevant uncommitted/untracked features; do not assume Git HEAD contains everything discussed.
2. Establish the workspace and basic frontend/backend connection; configure GraphQL, D1/R2 bindings, and shared generated API types.
3. Build/test the account/role/enrollment schema migration against an isolated copy, preserving existing identities and linked records. Add the controlled demo fixtures.
4. Migrate authentication, first-login form, settings, navigation, branding, and personalized homepage.
5. Migrate MVC classes, Courses, Classroom, classwork, admin/teacher functions, and timetable editing.
6. Migrate all games, their content/assets, progress, assignments/cohorts, review tools, and the unified daily limits. Preserve visual behavior while extracting backend responsibilities.
7. Migrate books and exams, maintaining protected file delivery, sign-in-before-code entry, historical attempts, and the browser-extension protocol.
8. Rebuild About Us/contact with the selected frontend design skill and actual business inputs. Keep the separate legal-page work visibly planned.
9. Verify role boundaries, teacher/student ownership, both quota rules including concurrent starts, all eleven game flows, exam regressions, private files, timetable saving, and database foreign-key/data preservation.
10. Validate the complete replacement in an isolated Cloudflare environment before production cutover. Reuse existing production bindings/secrets through configuration, with explicit OAuth/extension/domain checks. Keep rollback tied to the original deployment and preserved data.

Existing V4 tests are retained/adapted where useful; MVC's placeholder `npm test` is not treated as evidence of an automated regression suite. This planning scan did not certify every browser workflow.

## 10. Architecture references

- [Express directory-organization guidance](https://expressjs.com/en/starter/faq/): structure depends on application scale and team needs.
- [GraphQL authorization](https://graphql.org/learn/authorization/): permissions belong in the business logic called from the API.
- [GraphQL file transfer guidance](https://graphql.org/learn/file-uploads/): use signed storage URLs for file transfer.
- [Express on Cloudflare Workers](https://developers.cloudflare.com/workers/tutorials/deploy-an-express-app/).
- [Cloudflare Next.js/vinext deployment path](https://developers.cloudflare.com/workers/framework-guides/web-apps/nextjs/).
- [D1 foreign keys](https://developers.cloudflare.com/d1/sql-api/foreign-keys/).
- [R2 object/file storage](https://developers.cloudflare.com/r2/).
