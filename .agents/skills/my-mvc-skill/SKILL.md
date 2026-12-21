---
name: my-mvc-skill
description: Use for new React frontends and for adding, organizing, moving or styling Next.js App Router screens with TypeScript and Tailwind CSS. Keeps src/app routes and src/views screens side by side, groups child pages by feature and places shared controls, modules, dashboards and styles.
---

# My MVC Skill

## Fixed structure and stack

Always use two sibling folders, **`src/app/`** and **`src/views/`**, relative to the frontend package root. In a monorepo these may be `frontend/src/app/` and `frontend/src/views/`.

- `src/app/` owns Next.js routing, layouts, metadata, route parameters, redirects, error handling and required server boundaries. Keep route entries thin.
- `src/views/` owns the editable UI. Put primary navigation screens directly here. Group child screens by feature. Keep `style/`, `components/`, `modules/` and `dashboards/` inside `views/`.
- Route files import views. Views must work without importing route files. Keep the framework's `app` directory and a single `views` tree at the same level.

Use React with TypeScript, Next.js App Router and Tailwind CSS. Enable strict TypeScript, write React components in `.tsx` and non-UI logic in `.ts`. React supplies the MVC view layer. Use typed GraphQL operations for application data. The backend owns business rules, authorization and database access.

## Version standard for every project

- Use the **latest stable releases available when the work is performed** for the languages, compilers, runtimes, frameworks, libraries and build tools in scope. This includes TypeScript, Node.js, React, React DOM, Next.js, Tailwind CSS and the GraphQL tooling the project uses. Use the latest stable JavaScript features supported by the project's runtime and browser targets.
- Check official release information or package registries at implementation time. Compare the published stable releases with the project's manifests, lockfile and installed versions. Check runtime requirements, peer dependencies, migration guidance and deprecated APIs. Avoid prereleases unless explicitly requested.
- For a new setup, install and lock the verified versions. In an existing project, update in-scope dependencies when compatible and authorized. If a version pin, breaking migration or incompatibility prevents using the latest stable release within scope, report the specific conflict and propose a compatible option. Ask before choosing an older release or expanding the upgrade. Keep unrelated workspaces unchanged.
- Verify the resolved versions, type-check, build and test affected workflows. Report the versions actually used and any approved exceptions. Never claim a release is current without verification.

## Decide where a file belongs

Classify the requested UI by its function before naming it. Apply the first matching rule within each group. In the patterns, substitute the actual feature name for each item in angle brackets.

**Screens**

| How to identify it | Editable file relative to views/ | Styles relative to views/ |
| --- | --- | --- |
| A dashboard for a role or workspace, even if linked in the main menu | `dashboards/<name>-dashboard.tsx` | `dashboards/<name>-dashboard.module.css` |
| The landing screen or a primary destination in the site's main navigation | `<page>.tsx` | `style/<page>.module.css` |
| A child screen belonging to a feature | `<feature>/<child>/<child>.tsx` | `<feature>/<child>/<child>.module.css` |

**Parts of a screen**

| How to identify it | Placement relative to views/ |
| --- | --- |
| A shared section that assembles controls into a larger part of the site, such as the header or footer | `modules/` with its stylesheet beside its TSX |
| A control or animation reused across different features | `components/` with its stylesheet beside its TSX |
| A control used by several screens of one feature | `<feature>/components/` with its styles |
| A control used only by one child page | `<feature>/<child>/` with its styles |
| A small fragment unique to a primary page | In the page TSX, with complex styles in the page's stylesheet |

## How the structure grows

1. Identify the feature that owns the workflow. For example, order details and order history both belong to `orders`, even when a dashboard links to them.
2. Choose short lowercase, hyphenated names for new screens. Keep the primary page `orders.tsx` at the top of `views/`. Give its children separate folders under `views/orders/`. Use the same child name for its directory, view and stylesheet. Preserve established filenames when moving approved work.
3. Group siblings by what they do. A new returns screen goes in `views/orders/returns/returns.tsx`. A URL parameter such as `[id]` stays in the route tree. All records use the same child view.
4. Keep controls close to their consumers. An order summary used only on Details stays in `orders/details/`. When History also uses it, move it to `orders/components/`. Promote it to `views/components/` only when unrelated features need the same control.
5. Keep one implementation of each page and shared site section. Render the header and footer once per screen. Split a growing page by distinct responsibilities such as list, editor and history.

## Worked example

Use actual project features in place of these examples. The tree shows representative routes and four children grouped under two features. Create only the files needed.

```text
frontend/
├── src/
│   ├── app/
│   │   ├── layout.tsx
│   │   ├── page.tsx
│   │   ├── about/page.tsx
│   │   ├── contact/page.tsx
│   │   ├── orders/
│   │   │   ├── page.tsx
│   │   │   └── [id]/
│   │   │       ├── page.tsx
│   │   │       └── history/page.tsx
│   │   └── account/
│   │       ├── page.tsx
│   │       ├── profile/page.tsx
│   │       └── security/page.tsx
│   ├── views/
│   │   ├── home.tsx
│   │   ├── about.tsx
│   │   ├── contact.tsx
│   │   ├── orders.tsx
│   │   ├── account.tsx
│   │   ├── style/
│   │   │   ├── home.module.css
│   │   │   ├── about.module.css
│   │   │   ├── contact.module.css
│   │   │   ├── orders.module.css
│   │   │   └── account.module.css
│   │   ├── orders/
│   │   │   ├── details/
│   │   │   │   ├── details.tsx
│   │   │   │   ├── details.module.css
│   │   │   │   └── OrderSummary.tsx
│   │   │   ├── history/
│   │   │   │   ├── history.tsx
│   │   │   │   └── history.module.css
│   │   │   └── components/
│   │   │       ├── OrderStatus.tsx
│   │   │       └── order-status.module.css
│   │   ├── account/
│   │   │   ├── profile/
│   │   │   │   ├── profile.tsx
│   │   │   │   └── profile.module.css
│   │   │   └── security/
│   │   │       ├── security.tsx
│   │   │       └── security.module.css
│   │   ├── components/
│   │   │   ├── button.tsx
│   │   │   ├── button.module.css
│   │   │   ├── card.tsx
│   │   │   └── card.module.css
│   │   ├── modules/
│   │   │   ├── SiteHeader.tsx
│   │   │   ├── header.module.css
│   │   │   ├── SiteFooter.tsx
│   │   │   └── footer.module.css
│   │   └── dashboards/
│   │       ├── admin-dashboard.tsx
│   │       ├── admin-dashboard.module.css
│   │       ├── user-dashboard.tsx
│   │       └── user-dashboard.module.css
│   ├── graphql/
│   └── styles/
│       └── globals.css
├── public/
│   └── favicon.ico
└── package.json
```

## Connect URLs to views

Keep the URL hierarchy independent of the feature folders. The paths below are relative to `src/`.

| URL | Next.js route | Editable screen |
| --- | --- | --- |
| `/` | `app/page.tsx` | `views/home.tsx` |
| `/orders` | `app/orders/page.tsx` | `views/orders.tsx` |
| `/orders/[id]` | `app/orders/[id]/page.tsx` | `views/orders/details/details.tsx` |
| `/orders/[id]/history` | `app/orders/[id]/history/page.tsx` | `views/orders/history/history.tsx` |
| `/account/security` | `app/account/security/page.tsx` | `views/account/security/security.tsx` |

For a simple route, re-export its view directly. These examples use a project alias that maps `@/*` to `src/*`. Where absent, use the project's existing alias or a relative path.

```tsx
// src/app/orders/page.tsx
export { default } from "@/views/orders";
```

When the route needs to pass parameters, import the view at the top and export a thin route component. Keep rendering details in the view.

```tsx
// src/app/orders/[id]/page.tsx
import OrderDetails from "@/views/orders/details/details";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <OrderDetails orderId={id} />;
}
```

## Apply Tailwind per element

Count utilities on each element, including responsive, hover, focus and dark-mode variants.

**One to five utilities** go directly in `className`. A simple component needs no empty stylesheet.

```tsx
<div className="flex items-center gap-3 px-4 py-2">{children}</div>
```

**Six or more utilities** go together in a named class in the owner's stylesheet. Apply them with Tailwind `@apply`. Keep the whole group together even when a part of it is conditional.

```tsx
// src/views/components/button.tsx
import type { ComponentProps } from "react";
import styles from "./button.module.css";

export function Button({ type = "button", className, ...props }: ComponentProps<"button">) {
  const classes = [styles.button, className].filter(Boolean).join(" ");
  return <button type={type} className={classes} {...props} />;
}
```

```css
/* src/views/components/button.module.css */
@reference "../../styles/globals.css";

.button {
  @apply inline-flex min-h-11 items-center justify-center rounded-lg px-4 py-2 font-semibold;
}
```

For Tailwind v4, resolve `@reference` relative to each stylesheet. For example, `src/views/orders/details/details.module.css` uses `../../../styles/globals.css`. Keep only the Tailwind entry point and site-wide rules in global styles. Preserve responsive, focus, theme and reduced-motion behavior. Use CSS variables for live animation values and native CSS for effects that utilities cannot express faithfully.

A CSS Module provides reusable scoped classes. Use a unique `id` for an anchor, label, accessibility relationship or script target when needed. The same element can have both.

## Scope and verification

- Read the project instructions and the latest user decisions. Keep project-specific content, language rules, artwork, roles and product behavior in that project. Never infer them from these example filenames.
- Work on the original page in the existing frontend. Only create duplicates or redesign approved work when explicitly requested. If a real conflict requires a different layout or design, explain it and ask before deviating. Approval of this standard does not authorize a site-wide migration.
- Preserve URLs, assets, navigation order, typography, spacing, interactions and role access. Repair imports, links, Tailwind references and affected shared callers. When moving views, compare public routes before and after and check that the old view files have no remaining callers.
- Type-check and build locally. Use isolated test data. Compare affected screens on desktop and mobile in the supported themes. Exercise the real workflow, including navigation to a child page and back when relevant. Check keyboard and pointer behavior on interactive controls.
- Report the editable paths, local preview, checks performed and any unresolved differences. Keep original projects and live data untouched during verification.
