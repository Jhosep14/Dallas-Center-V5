## My MVC Skill

Use the repository's [My MVC Skill](../.agents/skills/my-mvc-skill/SKILL.md) for frontend implementation and review.

Keep `src/app/` and `src/views/` side by side. Use `app/` for Next.js routes, layout, metadata, redirects, parameters and error boundaries. Keep each screen's editable implementation in `views/`. Views never import routes.

- Main navigation pages go in `views/<name>.tsx` and their styles in `views/style/<name>.module.css`. A child belongs in `views/<feature>/<child>/<child>.tsx` with its own styles and controls beside it.
- Put role and workspace dashboards in `views/dashboards/`. Put shared sections in `views/modules/`, reusable controls in `views/components/`, and feature-specific controls in `views/<feature>/components/`. Keep their styles beside the component.
- Keep one to five Tailwind utilities inline per element. For six or more, extract the whole group to a named CSS Module class using `@apply` and a relative `@reference` to `styles/globals.css`. Count variant utilities too. Load the global stylesheet before providers in the root layout to keep Tailwind's cascade order stable.
- Preserve the existing screens and use the typed GraphQL client. Check the route and its child navigation with isolated fixtures, including responsive layouts in both themes. See [the project guide](../README.md#structure).

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
