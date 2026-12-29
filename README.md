# NextMajor

- Help [Students](GLOSSARY.md#students) choose where to study and prepare applications.
- Keep shared study information in the public [Catalog](GLOSSARY.md#catalog) separate from private [planning](GLOSSARY.md#planning).
- A Plan records preparation; it does not submit an application.

## Why Catalog changes need human review

- A maintainer checks evidence before merging agent updates to catch unsupported claims.
- Match the report’s exact base and head commits before approval to avoid approving unchecked changes.
- GitHub may delay or skip review runs, so report refresh times have no guarantee.
- [Catalog review rationale](docs/adr/0003-catalog-management.md): review without a separate content management system. [Manage-catalog skill](.agents/skills/manage-catalog/SKILL.md): review steps.

## Set up and release the app

1. Use Node 24 and Bun 1.4.4. Run `bun install --frozen-lockfile`, `bun run db:setup` and `bun run dev`. Setup applies local Planner migrations. No Catalog seed or sync is needed.
2. Run `bun run build` from the approved revision. It validates `assets/catalog` and builds the Worker and versioned JSON together. If it fails, keep the current release.
3. Run `bun run deploy`. It applies new D1 migrations, then deploys the build. In Cloudflare Workers Builds, set these two commands and give the build API token **D1 Edit** permission.
4. Make each migration backwards compatible: the live Worker must still work after it runs. Remove a table or column only after no live Worker uses it.
5. To roll back, select a previous static Worker release with its own assets and a compatible Planner schema. Never restore D1 for a Catalog change. After `0010`, do not select a release that reads Catalog tables.

## Check code before committing

- `bun install --frozen-lockfile` installs the pre-commit hook. It formats staged content and applies safe lint fixes without committing unstaged edits. Remaining lint warnings or errors block the commit. The hook then typechecks the whole working tree, including unstaged edits, and type errors block the commit.
- Run `bun run lint` and `bun run format:check` to check all maintained files. CI runs both checks alongside the existing checks.
- Run `bun run lint:fix` and `bun run format` to fix files before staging them. Generated files, installed skills, migration metadata, archived Catalog data, and reference fixtures stay unchanged.

## What local checks cannot prove

- Mock sign-in checks app behavior, not real identity verification or email delivery.
- Local checks do not replace owner verification of deployed sign-in and private data access.
- [Set up local data and development login](docs/development.md); keep secrets out of Git and production settings unchanged.
