# V5 page loading and preservation review

16 December 2026 · Local app · No deployment or live data changes during this investigation

## Findings ranked by impact

| Severity | Finding | Resolution |
| --- | --- | --- |
| Critical | After a failed initial session check, a successful login displayed admin navigation while Classroom stayed on “Loading account…” indefinitely. All pages behind the same account check were at risk. | Fixed. Login, registration and logout update identity and readiness together. A late guest response cannot replace a newer login. |
| High | Next accepted requests while Express was still connecting to D1. The startup log recorded six refused GraphQL requests in one run. | Fixed for the root `npm run dev` command. Next waits until Express has completed its database check and answers on port 4100. |
| High | Account information was fetched repeatedly. Classroom loaded rosters and schedules for cards and issued queries for each group. The development browser also sent duplicate initial requests. | Fixed for the measured loads. One account read per request, smaller role-filtered card responses, batched related reads and one browser request each for the initial viewer and card list. |
| High | Earlier migration decisions changed approved details. Removing personal profile photos also removed the teacher illustration. A single example meeting displaced the actual three-day timetable. | The card and meeting data were restored in the earlier correction. Browser checks now verify both groups, the teacher artwork and meeting counts. The remaining teacher conflict is listed below. |
| Medium | A failed resource request could look like an empty class list or a library without results. | Failed checks and empty results are distinct. GraphQL reads have a 12-second timeout. Account and section errors offer retry. A retry reads data and never repeats a submission. |
| Medium | The same teacher is listed for both Group A schedules. The original MVC groups had distinct teachers. | Open. Both groups meet Monday, Wednesday and Friday from 2 to 4 p.m. Assigning a different teacher affects roster access and needs the owner's choice. |
| Low | Chrome identified a prominent Games thumbnail as loading late. | The first two single-image catalogue entries now load eagerly. Light and dark image pairs retain lazy loading. Artwork and layout are unchanged. |

## How the failure happened

1. The startup log shows Next ready, refused requests to `127.0.0.1:4100/graphql`, then the backend ready. A successful response to the Classroom page itself only showed that the HTML was available.
2. The proxy could return plain text. The previous client tried to parse it as JSON and threw. Only the initial session read set the ready flag.
3. Login set the account. The header, footer and page used different checks. In Chrome the authenticated header appeared, but the gate stayed closed and the browser sent **zero** class requests. Reloading after startup hid the failure.
4. The earlier browser review called the API to sign in and then opened each page with a new document. That skipped the failure sequence. The new [browser check](../../tools/testing/page-loading.mjs) signs in through the dialog and clicks the Classroom link in the same document.

This reproduces the symptom in the screenshot. The old browser session has no complete network trace, so the exact failed request in that tab cannot be identified.

## Measured database work

The counts below cover one operation per row, with an admin in the two-group isolated database. A batch counts as one database round trip. The dashboard row combines five simultaneous GraphQL operations. The browser duplication was measured separately.

| Operation | Before | After |
| --- | ---: | ---: |
| Account check | 5 | 1 |
| Classroom list | 11 | 2 |
| Classwork | 10 | 3 |
| Courses | 2 | 1 |
| Profile | 6 | 2 |
| Books | 6 | 2 |
| Test status without an active exam session | 31 | 2 |
| Admin dashboard sections | 40 | 10 |

With an artificial 80 ms wait per database call, the two sequential requests for a fresh admin Classroom page took approximately 1.17 s before and 0.25 s after. These observations exclude rendering, browser-to-server latency and real Cloudflare conditions. The normal development reload went from two viewer checks and two classroom requests to one of each.

## Why the migration drifted

I applied a rule about personal data to unrelated artwork and treated provisional seed values as decisions about real class schedules. I also treated successful page responses and copied assets as enough evidence of preservation. Those checks missed missing elements, incomplete data and the transition after login.

For preserved pages, compare the rendered details with the original view and the latest explicit user decisions. Keep artwork, spacing, access rules and real assignments separate when resolving conflicts. Ask before replacing an approved visual element or choosing a teacher. Keep the existing typography proposal separate until approved.

## Verification

- `npm run test:loading` uses the running frontend and a disposable backend. It covers a refused initial read, GraphQL errors, a stalled request, retry, a late guest response, login, registration, logout, role visibility and first-login routing. It checks MVC course images, meeting counts, footer sections and About Us covers.
- `npm test` checks isolated records, V5 SQL table naming, card query counts, role boundaries, classwork, assignments, points and exam attempts. No original or live accounts are used.
- `npm run typecheck`, `npm run build` and `npm run verify:sources` passed. The original source check covered 2,457 files. All 33 copied MVC assets matched their recorded hashes.
- The local backend reported live mode and the approved V5 namespace. The startup check did not use a personal account. No live speed benchmark was performed.
