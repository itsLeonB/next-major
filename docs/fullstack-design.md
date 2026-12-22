# Define the first fullstack release

This design sets the target for NextMajor’s fullstack release. Preserve existing features and design except for the changes below and in the [Catalog design](catalog-design.md). Use the terms in the [glossary](../GLOSSARY.md).

## Stack and tooling

Use one application framework, one database, and these supporting tools:

| Area | Choice |
| --- | --- |
| Application | TanStack Start with React and TypeScript |
| Hosting and database | Cloudflare Workers and D1 |
| Database code | Drizzle ORM and Drizzle Kit |
| Request validation | Zod |
| Authentication | Clerk with email verification codes only |
| Server interface | Start server functions, not a separate public API |
| Shared server-data cache | TanStack Query |
| Components and styling | shadcn/ui, Base UI, and Tailwind v4 |
| Packages and project commands | Bun with `bun.lock` |
| Unit/model tests | Bun’s test runner |
| Browser tests | Playwright Test |

Write all maintained application code, scripts, tests, fixtures, and supported tool configs in TypeScript. Port existing CommonJS tests for retained behavior; replace obsolete ChatGPT-auth, JSON-backup, and public-sharing assertions with checks for the new behavior or absent controls. Do not keep parallel JavaScript/CommonJS implementations.

Keep SQL, JSON, CSS, and required tool config formats native. Replace the obsolete Python build with the Start build.

Bun does not replace the deployed Workers runtime. Keep a supported Node.js version for tools such as Wrangler, as its [system requirements](https://developers.cloudflare.com/workers/wrangler/install-and-update/) require.

Generate SQL migrations with Drizzle Kit and apply them through Cloudflare tooling. Use one migration history, not separate Drizzle and Cloudflare histories.

## Project structure

Start from the current [official Start structure](https://tanstack.com/start/latest/docs/framework/react/build-from-scratch) and [Cloudflare Vite integration](https://developers.cloudflare.com/workers/framework-guides/web-apps/tanstack-start/). Do not inherit the legacy directory layout or module boundaries. Port behavior and data into framework modules rather than wrap the old application.

Use the framework’s default file locations:

| Path | Purpose |
| --- | --- |
| `src/router.tsx` | Router creation and integration setup |
| `src/routes/__root.tsx` | Root layout |
| `src/routes/` | File-based routes |
| `src/routeTree.gen.ts` | Generated route tree; do not hand-edit |
| `vite.config.ts` | Start, React, and Cloudflare Vite plugins |

Use the default Start server entry. Add custom client or server entry files only when a concrete need requires them. Do not introduce legacy Vinxi or `app.config.ts` configuration.

Organize supporting code by responsibility. These placements are project choices, not framework requirements:

- Keep route files focused on routing, loading, and page composition. Group supporting components, query options, schemas, and server functions by feature outside `src/routes/`. Avoid mixed client/server re-export files.
- Put shadcn controls in `src/components/ui/`, with matching [component aliases](https://ui.shadcn.com/docs/components-json). Share other components only where actual reuse needs them.
- Keep Drizzle schema and database access under `src/db/`. Protect database and auth helpers with [server-only file names or markers](https://tanstack.com/start/latest/docs/framework/react/guide/import-protection); directory names alone do not enforce that boundary.
- Separate Bun unit/model tests in `unit/` from Playwright tests in `e2e/`. Keep fixtures with the suite that owns them.
- Serve static assets from `public/`. Keep Catalog source/history files and import scripts outside routes, with one configured SQL migration directory.

Create only directories and modules that have an owner and a current use. Do not add empty layers or preserve legacy file boundaries for compatibility.

## Access and planner behavior

Keep the Catalog public and each Student’s Planner private:

- Require login before saving personal data. Use the existing owned domain for Clerk production.
- Allow one Plan per Student per target (University or Opportunity), including archived or submitted Plans. Do not add separate application-year Plans.
- Keep goals, preparation checks, notes, dates, tasks, personal events, student-created opportunities, progress, and preferences.
- Show current Catalog details in Plans without overwriting personal notes or progress. Keep the last details for removed Opportunities and mark them unavailable.
- Keep calendar and text downloads. Remove JSON backup import/export and the public Share NextMajor controls. Do not add account deletion, private Planner sharing, or a public API.

D1 is the source of truth. Query may keep a temporary in-memory cache; load data when needed and refresh it after confirmed saves. Do not keep a persistent browser copy of the Planner or add offline writes, polling, or live cross-device updates.

Call server functions through Query where data needs a shared cache. Validate inputs and check ownership on every private server read and write, including linked Plan IDs. Use request-scoped Query clients during server rendering. Cancel and remove private browser queries on sign-out or account changes.

Bind pending saves to the initiating account and discard late UI results after an account change. Do not replay queued saves on reconnect.

Set `Cache-Control: private, no-store` on personalized HTML, server-function responses, and server-served private downloads. Never place personalized responses in shared HTTP caches.

Show save failures and preserve unsaved form input. Never report a successful save before the server confirms it. Prevent older note saves from silently overwriting newer edits; preserve the newer value or report a conflict.

Enforce unique Student/Plan target pairs and per-Student award keys in the database. Commit progress and its award atomically so duplicate requests cannot award experience points (XP) twice.

## Catalog and asset migration

Use Git-managed files as the reviewed source for Catalog imports into D1:

- Migrate Catalog records, countries, calendar records, and source metadata. Follow the [migration and language rules](catalog-design.md#migration-and-language).
- Validate each import and make repeated imports safe. Reject invalid references and duplicate IDs before changing data. Publish Catalog changes atomically; interrupted or failed imports must leave the previous published Catalog usable and unchanged.
- Retire removed Opportunities instead of deleting records that Plans reference. Never let a Catalog update overwrite personal work.
- Preserve asset source/history files. Keep artwork, logos, and other images as static assets rather than database blobs.
- Build no admin editor. Catalog import is a maintainer process, not a student JSON-import feature.

No existing user records need migration. Moving Catalog data does not certify its accuracy or advance old deadlines to a new year.

## Tailwind and animation port

Use the current app as the visual reference, not the default shadcn theme:

- Port legacy styles to Tailwind utilities. Remove the old stacked theme stylesheets rather than retain them beside the port.
- Preserve layout, typography, colors, spacing, artwork, and responsive behavior. Style shadcn/Base UI controls to match NextMajor.
- Keep a small Tailwind entry stylesheet for theme tokens and required font or animation rules.
- Port all existing animations. Prefer CSS transitions and keyframes; use TypeScript only for triggers or behavior CSS cannot express.
- Preserve animation appearance, duration, easing, sequence, and triggers. Honor both the app’s reduced-motion setting and the device preference.

Allow the [Catalog changes](catalog-design.md) and these interface changes: email-code login, server-save feedback, removal of JSON backup controls, and removal of public Share NextMajor controls. Replace browser-only storage explanations with accurate server-storage wording.

## Required checks and limits

Verify the port before replacing the current app. These checks cover code, data, and behavior, not only screenshots.

### Code and runtime checks

Verify the TypeScript conversion and toolchain:

- Type-check maintained app code, scripts, supported configs, tests, and Playwright fixtures. Check that no maintained `.js` or `.cjs` implementation remains outside this check.
- Run retained and replacement unit/model cases with Bun; keep Playwright test discovery separate. Verify email-code login and server-storage wording in English, with no obsolete auth, JSON-backup, or public-share controls.
- Apply the single migration history to empty and populated local D1. Verify the local build and deployed login/read/write flow.
- Verify framework route generation and entrypoints. Keep import protection enabled; the production build must reject server-only imports that survive into client code.

### Data and privacy checks

Exercise server functions and browser flows:

- Check import counts, IDs, references, metadata, and repeatability. Interrupt an import after writes begin; the previous published Catalog must remain usable and unchanged.
- Follow one saved Opportunity through update, retirement, and repeat import. Verify its last details, notes, progress, and calendar target through Home, Plans, and Calendar, not just database rows.
- Reverse note-save completion order and send duplicate saves. Preserve the newer edit or report a conflict. Check database uniqueness and atomic progress/award writes; XP must not count twice.
- Start a save as Student A, sign out, then sign in as B. No A data may appear in B’s pages, cache, or downloads. Check private response headers, reject links to another Student’s Plan, and verify that reconnecting replays no queued saves.
- Confirm that a saved edit appears in Home, Plans, and Calendar without polling. Test submission dates near midnight in the Student’s time zone, not only the server’s date.

### Visual, motion, and accessibility checks

Use the actual pre-port build inputs, including asset-generated Majo poses, as the reference:

- Capture pre-port visual baselines. Compare pages and key states on mobile and desktop in English, with stable data, fonts, and browser settings. Do not replace baselines to hide differences.
- Check keyboard focus after dialog close and filter redraw, plus English status announcements.
- Check animation appearance, triggers, duration, easing, sequence, and list movement separately from still screenshots.
- Check Majo’s text responses and non-motion feedback with either the app’s reduced-motion setting or the device preference active.

Use free service plans only; do not enable paid upgrades. Usage caps can interrupt service. Account deletion and its data-cleanup lifecycle remain outside this release; deleting a Clerk login alone does not delete D1 records.

See the decisions on [server-owned Planners](adr/0001-store-planners-on-the-server.md) and [D1 instead of Neon](adr/0002-use-cloudflare-d1.md). The [database comparison](research/neon-vs-d1.md) records the alternatives and free-plan limits.
