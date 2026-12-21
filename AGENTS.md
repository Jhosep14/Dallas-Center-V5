# Dallas Center V5

- Keep `/Volumes/Briana/Dallas Games V.4` and `/Users/thewanted/Backend Sample - MVC` untouched. They are migration sources, not edit targets.
- The app runs locally; deployment is deferred. The user authorized imported live connections and the additive `v5_` D1 namespace on 16 December 2026. Live V5 actions may write only to these approved tables and new `v5/` R2 objects. Keep all original tables, objects, users and MVC records intact. Never reset or deploy the originals.
- Follow `BLUEPRINT.md`. Read `docs/MIGRATION-STATUS.md` for the exact implemented scope and unfinished work.
- Use the [migration review](docs/preservation/PAGE-LOADING-REVIEW.md#why-the-migration-drifted) when changing a preserved page. Check the original view and the user's latest decisions. Keep approved artwork and facts distinct from profile data and temporary fixtures. Keep visual proposals separate until the user picks a direction.
- Verify the requested details and the actual browser workflow affected by a change. For example, check the sign-in dialog followed by Classroom navigation when changing account access. A successful page response alone does not verify either behavior or design.
- Backend organization is routes, middleware, controllers and models. Keep business rules in models; do not add compulsory services/repositories or a separate module scaffold for every feature.
- Frontend is React/TypeScript. App data uses GraphQL; OAuth, protected binary files and the browser-extension protocol may use HTTP.
- Keep game content/preparation with its backend game; preserve the existing game/exam presentation unless explicitly asked to redesign it.
- `npm test` uses isolated fixtures. Never use original accounts or live data for tests.
- Before changing frontend behavior, follow `frontend/AGENTS.md` and read the applicable installed Next documentation.
