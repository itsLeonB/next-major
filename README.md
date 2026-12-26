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
3. Deploy the matching `.output/server` and `.output/client` as one Worker release. For an upgrade from D1 Catalog storage, first switch all traffic to the static app. Check private Plans before applying migration `0010` once. It removes both public tables. Do not run it while older Workers still serve requests.
4. To roll back, select a previous static Worker release with its own assets and a compatible Planner schema. Never restore D1 for a Catalog change. After `0010`, do not select a release that reads Catalog tables.

## What local checks cannot prove

- Mock sign-in checks app behavior, not real identity verification or email delivery.
- Local checks do not replace owner verification of deployed sign-in and private data access.
- [Set up local data and development login](docs/development.md); keep secrets out of Git and production settings unchanged.
