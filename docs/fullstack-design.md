# Define the first fullstack release

This design sets the target for NextMajor’s fullstack release. Preserve the current features, design, and Indonesian/English content, except for the changes below. Use the terms in the [glossary](../GLOSSARY.md).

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

Write all maintained application code, scripts, tests, fixtures, and supported tool configs in TypeScript. Port the existing CommonJS test cases; do not keep parallel JavaScript/CommonJS implementations. Keep SQL, JSON, CSS, and required tool config formats native. Replace the obsolete Python build with the Start build.

Bun does not replace the deployed Workers runtime. Keep a supported Node.js version for tools such as Wrangler, as its [system requirements](https://developers.cloudflare.com/workers/wrangler/install-and-update/) require.

Generate SQL migrations with Drizzle Kit and apply them through Cloudflare tooling. Use one migration history, not separate Drizzle and Cloudflare histories.

## Access and planner behavior

Keep the Catalog public and each Student’s Planner private:

- Require login before saving personal data. Use the existing owned domain for Clerk production.
- Allow one Plan per Student per Opportunity, including archived or submitted Plans. Do not add separate application-year Plans.
- Keep goals, preparation checks, notes, dates, tasks, personal events, student-created opportunities, progress, and preferences.
- Show current Catalog details in Plans without overwriting personal notes or progress. Keep the last details for removed Opportunities and mark them unavailable.
- Keep existing calendar and text downloads, but remove JSON backup import/export. Do not add account deletion, sharing, or a public API.

D1 is the source of truth. Query may keep a temporary in-memory cache; load data when needed and refresh it after confirmed saves. Do not keep a persistent browser copy of the Planner or add offline writes, polling, or live cross-device updates.

Call server functions through Query where data needs a shared cache. Validate inputs and check ownership on every private server read and write. Use request-scoped Query clients during server rendering. Cancel and remove private browser queries on sign-out or account changes.

Show save failures and preserve unsaved form input. Never report a successful save before the server confirms it.

## Catalog and asset migration

Use Git-managed files as the reviewed source for Catalog imports into D1:

- Migrate Catalog records, countries, calendar records, and source metadata. Preserve IDs, translations, dates, source links, and confidence labels.
- Validate each import and make repeated imports safe. Reject invalid references and duplicate IDs before changing data.
- Retire removed Opportunities instead of deleting records that Plans reference. Never let a Catalog update overwrite personal work.
- Preserve asset source/history files. Keep artwork, logos, and other images as static assets rather than database blobs.
- Build no admin editor. Catalog import is a maintainer process, not a student JSON-import feature.

No existing user records need migration. Moving Catalog data does not certify its accuracy or advance old deadlines to a new year.

## Tailwind and animation port

Use the current app as the visual reference, not the default shadcn theme:

- Port legacy styles to Tailwind utilities. Remove the old stacked theme stylesheets rather than retain them beside the port.
- Preserve layout, typography, colors, spacing, artwork, responsive behavior, and both languages. Style shadcn/Base UI controls to match NextMajor.
- Keep a small Tailwind entry stylesheet for theme tokens and required font or animation rules.
- Port all existing animations. Prefer CSS transitions and keyframes; use TypeScript only for triggers or behavior CSS cannot express.
- Preserve animation appearance, duration, easing, sequence, and triggers. Honor both the app’s reduced-motion setting and the device preference.

Only agreed feature changes, such as email-code login and removal of JSON backup controls, may alter the interface.

## Required checks and limits

Verify the port before replacing the current app:

- Type-check maintained code and tests. Run ported unit/model cases with Bun; keep Playwright test discovery separate.
- Check import counts, IDs, references, metadata, repeatability, and preservation of personal work.
- Test login, planner edits, account isolation, cache isolation, and failure handling through server functions and browser flows.
- Capture pre-port visual baselines. Compare pages and key states on mobile and desktop in both languages, with stable data, fonts, and browser settings. Do not replace baselines to hide differences.
- Check animation behavior separately from still screenshots, including triggers, timing, and reduced motion. Verify the local build and deployed login/read/write flow.

Use free service plans only; do not enable paid upgrades. Usage caps can interrupt service. Account deletion and its data-cleanup lifecycle remain outside this release; deleting a Clerk login alone does not delete D1 records.

See the decisions on [server-owned Planners](adr/0001-store-planners-on-the-server.md) and [D1 instead of Neon](adr/0002-use-cloudflare-d1.md). The [database comparison](research/neon-vs-d1.md) records the alternatives and free-plan limits.
