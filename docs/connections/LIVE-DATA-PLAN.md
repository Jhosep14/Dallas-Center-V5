# Live connection mapping

The user approved a separate `v5_` namespace in the existing Cloudflare D1 database on 16 December 2026. The mapping is applied, and the local V5 server uses it. Cloudflare D1, both R2 buckets, MVC PostgreSQL, and MVC Supabase Storage passed read-only connection checks.

The migration created 37 tables and 23 indexes alongside the original V4 tables. It copied all seven original identities and relevant data from 19 source tables. A read-only comparison after migration confirmed that the original user rows match their pre-migration checksum, the copied tables' source row counts match, and the database has zero foreign key errors. All 21 existing book PDFs are present in R2, and a byte range read returned the PDF header. [Verification results](LIVE-VERIFICATION.json).

## Applied mapping

- V5 runs on `v5_` tables, with write targets checked against the approved schema. [Reviewed SQL](PROPOSED-V5-SCHEMA.sql).
- The copy kept V4 account IDs, provider identities and password hashes. The old Developer role maps to Admin. Registered learners with no formal class are Visitors until enrollment.
- V5 uses MVC's selected relational design. The imported PostgreSQL and Supabase connections are available, and the existing MVC accounts and classroom records are intact.
- V5 reads the original protected books and exam assets at their existing R2 keys. Its new classwork uploads use the `v5/` prefix.
- A2 Basic and B2 Intermediate each have three fictional students. The live examples have no usable sign-in credentials. The password-based demo accounts are available in fixture mode.
- V4 and V5 records can evolve separately after the copy. Review and reconcile those changes before a deployment cutover.

## Local configuration

The credential files from both projects and the Cloudflare binding configuration are archived in ignored storage under `backend/.local/connections/`. The backend loads the selected settings from the ignored `.env`. The private inventory records which source file supplied each set of settings. The authenticated Wrangler session supplies access to the Cloudflare bindings.

`npm run dev` starts the configured live mode. Use `DALLAS_DATA_MODE=fixtures npm run dev` for a local demo login. The automated tests use an isolated database. Google credentials are configured, and the localhost callback and a complete Google sign-in remain to be verified.
