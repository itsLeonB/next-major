# NextMajor

- Help [Students](GLOSSARY.md#students) choose where to study and prepare applications.
- Keep shared study information in the public [Catalog](GLOSSARY.md#catalog) separate from private [planning](GLOSSARY.md#planning).
- A Plan records preparation; it does not submit an application.

## Why Catalog changes need human review

- A maintainer checks evidence before merging agent updates to catch unsupported claims.
- [Catalog review rationale](docs/adr/0003-catalog-management.md): review without a separate content management system.

## Review a Catalog proposal

Start `/manage-catalog` with an operation (`discover`, `update` or `verify`), research scope and target branch. The [manage-catalog skill](.agents/skills/manage-catalog/SKILL.md) guides evidence collection, check dates and review handoff. Agents propose; either maintainer reviews and merges.

In **Actions → Catalog review**, download the artifact for your PR update, target branch push or scheduled run. A push won’t trigger review if the target branch lacks the workflow. The default branch schedules a refresh for all open PRs at 17 minutes past each hour. GitHub can delay or skip runs, so there’s no guaranteed refresh time.

The workflow uses the default branch’s validator. Open the folder named `pr-<number>-<base SHA>-<head SHA>`. Only use a PASS if both commits still match the PR. If either commit changes, wait for the new report before approval.

To compare locally, fetch current refs and run:

```sh
bun run catalog:review origin/main HEAD /tmp/catalog-review
```

Replace `origin/main` with the proposal’s target branch. The command resolves both refs to exact commits and ignores uncommitted files and commit messages.

Read `/tmp/catalog-review/report.md` and its linked `raw.diff` before approval. `report.json` has `schemaVersion: 1`, exact `base` and `head` commits, validation results and uncapped change lists. Each field uses a JSON Pointer, old/new values and the nearest record’s evidence, including check dates. Array paths use zero-based indexes; `present: false` means absent, not `null`.

Additions, removals, identity changes, factual edits and verification-only edits have separate lists. The conflicts list also includes changes from other lists when either version contains conflicting evidence. Identity changes include Git-detected file renames and replaced Route IDs within a Round; unmatched moves remain explicit removals and additions. Full before/after records and the raw diff retain the source details. Generated assets do not form part of the source comparison.

Exit `0` means both complete Catalogs pass the publication validator. Exit `1` means validation or command failure: check the report’s errors or command stderr. Reports never publish assets or use production credentials. `bun run build` also validates the complete working Catalog through `scripts/prepare-assets.ts` before publication.

## What local checks cannot prove

- Mock sign-in checks app behavior, not real identity verification or email delivery.
- Local checks do not replace owner verification of deployed sign-in and private data access.
- Use development credentials locally; keep secrets out of Git and leave production data and settings unchanged.
