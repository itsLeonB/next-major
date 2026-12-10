# Run NextMajor locally

This preview includes the public Catalog from [ticket #2](https://github.com/itsLeonB/next-major/issues/2) and the Clerk/private Plan code for [ticket #4](https://github.com/itsLeonB/next-major/issues/4). Real authentication checks need development service access. It does not replace the live site. See the [release design](docs/fullstack-design.md) for the full scope.

## Start the local app

Use Node 24 and Bun 1.4.4. Run these commands from the repository root:

```sh
bun install --frozen-lockfile
bun run db:setup
bun run dev
```

Open `/explore` at the address Vite prints. Use the account button for language and reduced-motion controls. Preferences stay in the URL. `/plans` requires login for private records. Controls for later tickets remain unavailable.

## Configure development login

Use an existing Clerk development instance on the free plan. Without keys, the public Catalog works, but the login dialog reports that sign-in is not configured. No local session replaces Clerk.

1. Enable required email addresses, verification at sign-up, and email-code sign-in in the [Clerk Dashboard](https://dashboard.clerk.com/~/user-authentication/user-and-authentication). Disable passwords, email links, phone login, social providers, and other sign-in methods. Require no extra sign-up fields.
2. Set `VITE_CLERK_PUBLISHABLE_KEY` in `.env.local`. Set `CLERK_SECRET_KEY` in `.dev.vars` for the local Worker. Use development keys only. Never prefix the secret key with `VITE_`. Rebuild after changing the publishable key.
3. For browser auth checks, supply both keys to the test process. Set `CLERK_TEST_STUDENT_A` and `CLERK_TEST_STUDENT_B` to two distinct, registered, controlled `+clerk_test` email accounts. The tests use Clerk testing tokens and the supported test code. They clear only this worktree’s local `plans` test table.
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

`src/*.js`, the old styles, `assets/`, `tests/*.cjs`, `build.py`, and `dist/index.html` remain unchanged reference files. The Start app does not load their runtime or styles. `bun run assets` copies static artwork and extracts the existing MEXT logo for serving; images do not enter D1.

Run `bun run reference:capture` only to capture that unchanged static build. It records its commit, SHA-256, Chromium version, viewport, language, clock, and browser settings in `e2e/reference/manifest.json`. Review a reference change before committing it. Do not use Playwright’s snapshot update flag to accept a new-app regression.

The visual suite compares the sidebar, topbar, and MEXT card at 390 px and 1440 px in both languages. Shell comparisons allow no changed pixels. Card comparisons allow 1% at a 0.3 color threshold for Chromium’s text and compositing noise. Both capture paths place the card at the same integer coordinates and hide only surrounding content; they do not hide card content. Full-page and Home captures retain the original layout and mascot artwork for review. Motion tests run separately with animations enabled.

## Keep the preview local

The D1 identifier in `wrangler.jsonc` is a local placeholder, not a production binding. All database scripts use local persistence. This repository has no deploy script.

The Cloudflare Vite plugin stays at `1.72.1`, which supports the [official Start and Wrangler setup](https://developers.cloudflare.com/workers/framework-guides/web-apps/tanstack-start/). Version 2 requires a different `cloudflare.config.ts` setup and rejects Wrangler config. Check that migration separately before changing the plugin version.
