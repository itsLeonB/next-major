# NextMajor

- Help [Students](GLOSSARY.md#students) choose where to study and prepare applications.
- Keep shared study information in the public [Catalog](GLOSSARY.md#catalog) separate from private [planning](GLOSSARY.md#planning).
- A Plan records preparation; it does not submit an application.

## Why Catalog changes need human review

- A maintainer checks evidence before merging agent updates to catch unsupported claims.
- Match the report’s exact base and head commits before approval to avoid approving unchecked changes.
- GitHub may delay or skip review runs, so report refresh times have no guarantee.
- [Catalog review rationale](docs/adr/0003-catalog-management.md): review without a separate content management system. [Manage-catalog skill](.agents/skills/manage-catalog/SKILL.md): review steps.

## What local checks cannot prove

- Mock sign-in checks app behavior, not real identity verification or email delivery.
- Local checks do not replace owner verification of deployed sign-in and private data access.
- [Set up local data and development login](docs/development.md); keep secrets out of Git and production settings unchanged.
