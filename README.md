# Run NextMajor locally

Run the TanStack Start app with public Catalog browsing and private Planner features. Feature tests use Clerk SDK substitutes. Signup, login and sign-out contracts require real Clerk development access. The [release checks in ticket #15](https://github.com/itsLeonB/next-major/issues/15) remain blocked on private acceptance and owner-approved production setup. Local passes do not replace the live site.

## Start the local app

Use Node 24 and Bun 1.4.4. Run these commands from the repository root:

```sh
bun install --frozen-lockfile
bun run db:setup
bun run dev
```

Open `/explore` at the address Vite prints. Use the account button for language and reduced-motion controls. Public preferences stay in the URL; signed-in Students can save preferences with their Planner. Private goals, Plans, tasks, events, and downloads require login.

## Configure development login

Use an existing Clerk development instance on the free plan. Without keys, the public Catalog works, but the login dialog reports that sign-in is not configured. No local session replaces Clerk.

1. Enable required email addresses, verification at sign-up, and email-code sign-in in the [Clerk Dashboard](https://dashboard.clerk.com/~/user-authentication/user-and-authentication). Disable passwords, email links, phone login, social providers, and other sign-in methods. Require no extra sign-up fields.
2. Set `VITE_CLERK_PUBLISHABLE_KEY` in `.env.local`. Set `CLERK_SECRET_KEY` in `.dev.vars` for the local Worker. Use development keys only. Never prefix the secret key with `VITE_`. Rebuild after changing the publishable key.
3. For real browser tests, supply both development keys in the process environment or root `.env`. Use Clerk Test mode. Keep these files out of Git.
4. Run `bun run test:auth-real` from the checkout root. The runner uses port 4399, a temporary build and local D1. It creates disposable users and removes them after each test. See [Clerk testing requirements](docs/research/clerk-testing.md).

Keep production setup separate. The owner must confirm the existing domain, free-plan settings, email-code delivery, and deployed login/read/write flow. Do not change DNS, production users, remote D1, or paid settings to run local tests.

## Check the app

Run the checks in this order:

```sh
bun run typecheck
bun run test:unit
bun run test:integration
bun run test:build
bun run test:e2e
```

| Command | Check |
| --- | --- |
| `typecheck` | Generate Workers types; check source, configs, scripts, and all test suites |
| `test:unit` | Run colocated logic and test-tool checks without D1 or application builds; also the default `bun test` |
| `test:integration` | Apply migrations to separate temporary local D1 state; check constraints, owners, conflicts, rollback, and record preservation |
| `test:build` | Build valid routes and reject all server-only browser import probes for the expected reason |
| `test:e2e` | Run public and mocked feature projects with fresh local Workers and temporary D1 |

Use `bun run test:catalog-import` for the public Catalog importer alone. It checks reviewed source, assets, repeated imports, validation, and rollback against actual local D1. Planner store and migration checks remain separate integration files; Catalog retirement checks keep their public/private preservation assertions. No suite uses remote D1.

Build tests copy inputs into a new temporary directory for each build. They link installed packages, but keep routes, generated trees, assets, output, and Vite caches separate from application builds. Cleanup removes temporary inputs on success and failure. `bun run check:imports` remains an alias for this suite. Use `bun run build` to build the application in `.output/`.

Use `bun run test:public` or `bun run test:features` for one browser project. These commands build their own outputs, clear provider inputs and use disposable D1 instead of developer persistence. They guard browser routes and API request origins, disable API redirects/retries, and deny Worker egress. Browser route checks are not a network sandbox; they do not cover every native browser redirect. Feature tests keep real UI, HTTP RPC, authorization and storage; only the external Clerk SDK changes. Normal builds never select these substitutes.

Browser specs, fixtures, and saved references live in `tests/`. Pure unit tests sit beside their source, including test helpers and root configs. D1 tests live in `tests/integration/`; build tests live in `tests/build/`. Default Bun discovery excludes browser specs, D1 tests, and build tests. Route generation ignores `.test` and `.spec` files. Run `bun run test:discovery` to verify Bun and Playwright discovery without starting an application or D1. Default Playwright discovery excludes the separate real-auth contracts. Browser publication tests change and restore only their scratch Catalog. The runner removes its D1 and browser artifacts after each run; reference images stay unchanged. If the default ports are busy, select a free adjacent pair with `-- --port 4421`.

`bun run test:auth-real` fails if either development key is missing. A mocked feature pass does not prove real Clerk token verification or email delivery.

Use `bun run preview` after `bun run build` to inspect the production build yourself. Use `bun run db:generate` for schema changes, then `bun run db:migrate` to apply the generated SQL locally.

## Check saved migration references

Current-app tests read saved screenshots, text, calendar files, and layout data in `tests/reference/`. Their manifests record the original source paths and capture settings as history, not runtime dependencies. The legacy UI archive and its capture tools no longer exist.

The original build was `dist/index.html` at source commit `4dc1b942341912c73e571bddf9115cea0392416044b9b8b3d6e97e4262426d40`, with SHA-256 `c2e12ba68dc45a2b2ac76270b1392850955cbbe287344a4401cd429db874325f`. Git history retains that build and its archive manifest.

`assets/` retains reviewed source/history data and artwork. `assets/mascot.js` and `assets/mascot.css` remain immutable artwork provenance only; the app does not execute them. `bun run assets` copies static artwork and extracts embedded logos for serving; images do not enter D1.

Keep committed PNG, text, ICS, and layout references unchanged. Do not use Playwright’s snapshot update flag to accept a current-app regression. `tests/catalog-visual.spec.ts` checks current Catalog layout at 24 viewport sizes in both languages without running the old UI.

The visual suite compares the sidebar, topbar, and MEXT card at 390 px and 1440 px in both languages. Shell comparisons allow no changed pixels. Card comparisons allow 1% at a 0.3 color threshold for Chromium’s text and compositing noise. The current-app card check uses the saved reference’s integer coordinates and hides only surrounding content, not card content. Full-page and Home captures retain the original layout and mascot artwork for review. Motion tests run separately with animations enabled.

## Keep the preview local

The D1 identifier in `wrangler.jsonc` is a local placeholder, not a production binding. All database scripts use local persistence. This repository has no deploy script.

The Cloudflare Vite plugin stays at `1.72.1`, which supports the [official Start and Wrangler setup](https://developers.cloudflare.com/workers/framework-guides/web-apps/tanstack-start/). Version 2 requires a different `cloudflare.config.ts` setup and rejects Wrangler config. Check that migration separately before changing the plugin version.
