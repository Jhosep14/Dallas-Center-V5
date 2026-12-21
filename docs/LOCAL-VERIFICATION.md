# Local verification — 16 December 2026

- TypeScript checks and the optimized frontend build passed.
- All 24 fixture tests passed. They cover account roles, quotas, game round ownership, class book access, classwork, enrollment, schedules, protected PDF ranges, GraphQL, exams, and protection of the live table namespace.
- The restoration review passed on desktop in dark mode and mobile in light mode. It verified the About Us book art and form placement, both class banners, the native account popover, separate legal routes, and publishing through the classwork dialogs. Browser actions used an isolated backend. [Browser report](preservation/browser-review.json).
- The separate typography preview rendered in both themes and both languages. Its Impeccable type scan returned zero findings. [Scan result](preservation/typography-preview-scan.json).
- Earlier fixture runs initialized all eleven game screens, exercised public registration and onboarding, persisted a Wordle result and blocked the daily replay, and initialized an authorized Party Pop round. [Original browser smoke report](browser-smoke.json).
- All 2,457 captured source files, 137 protected V5 files, 33 MVC asset copies, and four source configuration copies matched their recorded hashes.
- The imported connections were checked read-only. The approved migration copied the seven original identities to `v5_`. Comparison confirmed the original user rows and source history counts match. All 21 existing R2 book PDFs were present and a sample byte range read succeeded. [Live verification](connections/LIVE-VERIFICATION.json).
- The dependency audit reported zero known vulnerabilities at verification time.

Complete Google sign-in, email delivery, Cloudflare deployment, game input paths, and device-specific exam extension testing still require review. [Migration status](MIGRATION-STATUS.md).
