# Run NextMajor locally

Run the TanStack Start app with public Catalog browsing and private Planner features. Private checks need real Clerk development access. The [release checks in ticket #15](https://github.com/itsLeonB/next-major/issues/15) remain blocked on private acceptance and owner-approved production setup. Local passes do not replace the live site. See the [release design](docs/fullstack-design.md) for the scope.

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
3. For browser auth checks, put development keys in root `.env` or supply them to the test process. The runner loads `.env` before test discovery. Addresses A/B and the verification code live in `e2e/fixtures/clerk-login.ts`, not environment variables. Confirm Test mode on a disposable development instance.

   First use **Create account** and verify each address once, then sign out. Tests reuse those accounts through the visible sign-in form. They clear entire private tables in this worktree’s local D1; use disposable data, not personal records. See [Clerk testing requirements](docs/research/clerk-testing.md) for build-time keys, test-process keys, and Worker secret bindings.
4. Run `bun run build` and `bun run test:e2e`. Missing test access skips the real-auth suite and blocks ticket acceptance; passing public tests does not prove private service checks.

Keep production setup separate. The owner must confirm the existing domain, free-plan settings, email-code delivery, and deployed login/read/write flow. Do not change DNS, production users, remote D1, or paid settings to run local tests.

## Check the app

Run the checks in this order:

```sh
bun run typecheck
bun test
bun run check:imports
bun run build
bun run test:e2e
```

| Command | Check |
| --- | --- |
| `typecheck` | Generate Workers types; check maintained TypeScript, configs, scripts, and both test suites |
| `bun test` | Apply generated migrations to temporary local D1; check import preservation and Plan uniqueness across states |
| `check:imports` | Require the build to reject browser imports of Catalog, auth, and Plan server-only modules; remove each probe |
| `build` | Generate routes and build the Start client and Worker in `.output/` |
| `test:e2e` | Run Playwright against a local production Workers preview and real local D1 |

Bun discovers only `unit/`. Playwright discovers only TypeScript `*.spec.ts` files in `e2e/`. Browser tests change the local MEXT row, restore it, and never use remote D1. Stop another local preview before running them.

Use `bun run preview` after `bun run build` to inspect the production build yourself. Use `bun run db:generate` for schema changes, then `bun run db:migrate` to apply the generated SQL locally.

## Compare the migration reference

`e2e/reference/legacy/index.html` is the read-only pre-port build, not Start output. Its [archive manifest](e2e/reference/legacy/manifest.json) records the original path, source commit, and SHA-256. Earlier manifests keep their historical paths. Never rebuild this artifact or ship it. The old source runtime, stacked styles, Python build, and CommonJS tests are removed.

`assets/` retains reviewed source/history data and artwork. `assets/mascot.js` and `assets/mascot.css` remain immutable artwork provenance only; neither the app nor captures execute them. `bun run assets` copies static artwork and extracts embedded logos for serving; images do not enter D1.

Run `bun run reference:capture` to capture the archive into `/tmp/nextmajor-reference`, or pass an output directory. Other `scripts/capture-*-reference.ts` helpers use the same archive. Capture metadata records Chromium, viewport, language, clock, and browser settings. Keep committed PNG, text, and ICS goldens unchanged. Do not use Playwright’s snapshot update flag to accept a new-app regression.

The visual suite compares the sidebar, topbar, and MEXT card at 390 px and 1440 px in both languages. Shell comparisons allow no changed pixels. Card comparisons allow 1% at a 0.3 color threshold for Chromium’s text and compositing noise. Both capture paths place the card at the same integer coordinates and hide only surrounding content; they do not hide card content. Full-page and Home captures retain the original layout and mascot artwork for review. Motion tests run separately with animations enabled.

## Keep the preview local

The D1 identifier in `wrangler.jsonc` is a local placeholder, not a production binding. All database scripts use local persistence. This repository has no deploy script.

The Cloudflare Vite plugin stays at `1.72.1`, which supports the [official Start and Wrangler setup](https://developers.cloudflare.com/workers/framework-guides/web-apps/tanstack-start/). Version 2 requires a different `cloudflare.config.ts` setup and rejects Wrangler config. Check that migration separately before changing the plugin version.
