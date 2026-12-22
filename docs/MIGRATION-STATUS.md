# Local migration status

V5 runs locally against the approved `v5_` tables in live Cloudflare D1 and existing protected R2 objects. The two original projects, original Cloudflare tables and MVC records are intact. See [the live mapping](connections/LIVE-DATA-PLAN.md).

## Implemented locally

- [My MVC Skill frontend layout](../README.md#structure) with sibling [routes](../frontend/src/app/) and [editable views](../frontend/src/views/). The seven main screens use [page styles](../frontend/src/views/style/). The [classwork editor](../frontend/src/views/classroom/activities/ActivityEditor.tsx) and [staff dashboard sections](../frontend/src/views/dashboards/components/) can be edited separately. Original source captures and preservation inventories record their historical paths.
- V4 bear/bee homepage animation, removed access cards, account-specific greeting; MVC logo and favicon.
- MVC footer layout with the selected V4 social icons, Dallas Center Group wordmark, and separate Copyright, Terms of Service and Privacy Policy routes.
- All eleven game screens and their original browser interactions, raster assets and backend content banks.
- Guests can play two different games per Lima day, once each. Signed-in visitors, students and teachers can play each game once per Lima day. Admins have unlimited plays across available levels. No Silver/Gold plans, class access codes or lifetime six-set hold.
- The Games catalog includes DRAGOP with seven locally rendered Kokoro tracks. Games → Assessment is admin-only. Its A1 unit reviews cover [introductions with Sophie](AI-TUTOR.md) and the bedroom listening activity. Sophie uses a session-only choice of ID group, a random Sunrise card, and a reusable objectives dialog. The same editable profile supplies the answers for all eight details. Review feedback lasts for the session. Neither activity posts exam grades.
- Database-backed quota checks, request retry handling, account-bound daily rounds, and recorded game progress. Browser progress caches are account-specific; server results determine saved block progression.
- Visitor, Student, Teacher and Admin permissions. Guest is the signed-out state. Admins skip the first-login learner profile. The learner form excludes avatars and class codes.
- Public account creation, credential sign-in, profile/password settings and imported Google OAuth configuration. The header account popover uses the original MVC treatment and approved role links.
- The local launcher waits for backend readiness. Account and classroom loading now recover from failed requests. See the [loading and preservation review](preservation/PAGE-LOADING-REVIEW.md) for the cause, measurements and regression checks.
- Courses and Classroom follow the MVC layout and show A2 Basic and B2 Intermediate. The classes retain three fictional students each, teacher, book, enrollment and timetable relationships. Original classroom illustrations and the Create dialogs are restored.
- Role-scoped classwork: units, posts, files, external links, YouTube links, replies, student link/file submissions, rename/delete and dependent-record cleanup. Teacher/admin uploads up to 10 MB; student uploads up to 5 MB. Authorized downloads.
- Teacher/admin dashboards: roster/directory, game assignments, assignment groups and learning history. Admin class/account editing and direct enrollment/moves. Timetable creation, editing and removal.
- Admin-only Developer Console: Browser image review, Hidden Words review, Strands audits and audit history.
- Test requires an account before exam code. Preserved exam engine, snapshots, grading/editor, speaking timer, monitoring, assets and extension integration. Teachers see assigned-class attempts; admins see all.
- V4 Books presentation with class-scoped catalog and protected R2 PDF delivery. Registered visitors get an empty catalog. Developers add new books through code.
- Light/dark mode, gradual Tailwind integration and the preserved automatic language selection for existing surfaces. About Us is bilingual.
- MVC About Us layout and six original book covers, with the contact form below the content. Business description and contact details are blank as requested.
- Preparation tools isolated from runtime; game readings and tools placed with their game.
- Removed transfer-request workflow and Classroom Assessment cards. Dictionary Notebook and Royal Quiz have no migrated routes.

## Pending inputs and deployment

- Cloudflare deployment still needs a Worker adapter, staging validation and a plan to reconcile V4 changes made after the copy.
- Google OAuth has imported credentials. The local callback registration and a full provider sign-in remain to be confirmed. Linking an existing account to another sign-in method remains future work.
- Contact messages are saved in the active database. Delivery needs a recipient and provider. The current social icon destinations are the V4 placeholders.
- The footer uses the MVC serif fallback. A Gauss font file or a confirmed font name is needed for the wordmark request.
- The legal pages are mounted separately. Their copy is deferred.
- The proposed unified typography runs only in the review route. [Typography proposal](preservation/TYPOGRAPHY-PROPOSAL.md).
- Both Group A timetables match the three MVC meetings each week. V5 still lists the same teacher for both overlapping groups. Teacher assignments need a decision.

## Remaining engineering refinements

- Core account, course and book operations have typed GraphQL input/output schemas. Complex preserved game/exam/review payloads currently use explicitly named GraphQL operations with JSON envelopes to keep original behavior during extraction. They are not yet fully modeled as typed domain fields.
- Most game engines still report legacy correct/total results. The server validates account, daily play, assigned level, selected exercise, ranges and one persisted result, and computes progression; it does **not yet independently replay every game’s answer/action trace**. These round records are labelled `legacy-client-reported`. Exam scoring remains server-side. This distinction must be addressed before treating game points as verified assessment results.
- The browser quota identifies anonymous visitors using a browser token. Clearing storage or using another browser creates another anonymous identity; anonymous limits cannot equal authenticated account guarantees.
- Browser checks cover page initialization and layout, not every answer path, microphone permission/device, offline model download or extension-install combination. Those retained engines need focused acceptance testing before deployment.
- New administration/classroom/settings/onboarding/courses use the same level-based Spanish/English selection. Backend validation errors and some retained technical review labels still use English.
- Game preparation tools have new local paths. Older unified-vocabulary/video-syllabus workflows are retained in isolation but still require input mapping/review; content is not regenerated on startup.
- English level policy is kept independent of class membership until the agreed mapping policy is clarified. Existing corpus eligibility stays in place; no new C1/C2 game corpus was invented.

See `BLUEPRINT.md` for the agreed selection decisions and `docs/source-map.json` for original file provenance.
