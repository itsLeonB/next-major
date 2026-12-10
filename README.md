# Run NextMajor locally

This preview implements [ticket #2](https://github.com/itsLeonB/next-major/issues/2): one public, bilingual Opportunity from Cloudflare D1. It does not replace the live site. See the [release design](docs/fullstack-design.md) for the full scope.

## Start the local app

Use Node 24 and Bun 1.4.4. Run these commands from the repository root:

```sh
bun install --frozen-lockfile
bun run db:setup
bun run dev
```

Open `/explore` at the address Vite prints. Use the account button for language and reduced-motion controls. Preferences stay in the URL; this slice stores no personal records. Controls for later tickets remain unavailable.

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
| `bun test` | Apply Drizzle migrations to temporary local D1; check source preservation and repeat imports |
| `check:imports` | Inject a browser import of server-only code; require the production build to reject it; remove the probe |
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
