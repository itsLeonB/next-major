---
name: manage-catalog
description: Discover, update or verify Catalog records on demand, with evidence and a generated report for maintainer review.
disable-model-invocation: true
---

# Propose Catalog changes for review

Run only when a maintainer invokes `/manage-catalog`. Research public sources and propose changes; either maintainer reviews and merges. Never merge, deploy, publish Catalog assets, use production credentials or change private Plans. No separate agent identity, schedule or fixed proposal size applies.

## 1. Set the research scope

Read root `AGENTS.md`, `GLOSSARY.md`, `docs/adr/0003-catalog-management.md` and `docs/catalog-design.md`. Inspect `src/features/catalog/yaml-source.ts` for accepted fields and `assets/catalog` for current records. Use the actual file layout, not the design document’s illustrative tree.

Confirm the requested operation, targets or discovery criteria, and target branch. Ask only for missing scope. Group related records without a fixed count limit. Start a proposal branch from the agreed base; leave unrelated changes untouched. Record the base commit before editing.

| Operation | Research result |
| --- | --- |
| Discovery | Find missing Providers, Universities or Opportunities; search existing names, websites and IDs first to avoid duplicates. A University needs no admissions; an Opportunity needs no upcoming Round. |
| Update | Recheck affected facts and relationships. Propose corrections or explicit retirements with evidence. |
| Verification | Check each named record even if its facts stay unchanged. Record successful, unchanged, failed or conflicting results. |

Proceed when the operation, scope and base commit are known.

## 2. Collect evidence and record each attempt

Accept official sources in any language. Prefer the responsible Provider’s announcements and documents, including local-language sources. Write descriptions and research explanations in English. Use an official English name when available; otherwise retain the original official name. Preserve original source URLs, including non-English paths.

For every factual addition, correction or removal, collect the record path, field, source URL, exact supporting excerpt and access date. Add an English translation beside non-English excerpts. Include this evidence table in the proposal; link its fields to the generated report’s JSON Pointers. Record-level source lists alone do not prove that each changed fact has support.

Apply these rules independently to each Provider, Opportunity, Round and Route:

| Result | Record changes |
| --- | --- |
| Successful official verification | Set `status: confirmed`, cite official URLs in both `sourceUrls` and `officialSourceUrls`, set `lastCheckOutcome: verified`, and set both check dates to the attempt date. This also applies when facts stay unchanged. |
| No new facts, without successful official verification | Set `lastCheckOutcome: unchanged` and `lastCheckedAt`; retain the previous `lastVerifiedAt`. Explain what you checked and why it did not establish official verification. |
| Inaccessible or failed research | Set `lastCheckOutcome: failed` and `lastCheckedAt`; retain prior facts, sources and `lastVerifiedAt`. Record attempted URLs and failure reasons in the proposal. |
| Official disagreement | Follow the conflict rules below; set `lastCheckOutcome: conflicting` and `lastCheckedAt`. Retain `lastVerifiedAt`. |
| Reputable secondary lead | Set `status: unconfirmed`, cite the secondary URL, and set `lastCheckedAt`. Explain the source’s standing and warn that official confirmation is pending. Leave `lastVerifiedAt` absent for a new record. |

Use the attempt’s date in `YYYY-MM-DD` form for `lastCheckedAt` on every attempt, including no-change checks. Keep separate attempt notes in the proposal if multiple checks share a date. Advance `lastVerifiedAt` only after official success; age alone never changes status. Verification of a Provider does not verify its Opportunities, Rounds or Routes. Check supported facts at each level; partial evidence cannot confirm the whole record.

Proceed when every attempted record has a dated outcome and every factual change has evidence.

## 3. Prepare a valid proposal

Use the existing YAML schema and these rules:

- Preserve stable IDs: Provider filenames, Opportunity directories, scoped Round filenames and Route IDs. Change display names without renaming IDs. Review necessary renames as identity changes and update all references together.
- Add a Round only after the Provider confirms its existence; cite `officialExistenceSources`. Secondary leads never waive this rule. Never predict Rounds, roll old dates forward or invent missing date components. Preserve date precision, time and time zone.
- Keep historical Round terms and files for ongoing Opportunities. Recheck eligibility, funding, documents and selection terms for each new Round instead of inheriting them. Keep Route requirements and Milestones at their own scope.
- When official sources disagree, retain the prior factual value if available. Set `status: conflicting`, cite both official URLs in both source lists, and add `conflicts` with `field`, `previousValue` and each source’s `claims`. Omit `previousValue` only when none exists; leave unknown optional facts absent. Explain the disagreement and warn the reviewer. Never choose a source silently or derive Application Status from a disputed deadline.
- Propose discontinued Opportunities as explicit removals, separately from verification-only edits and closed Rounds. Cite discontinuation evidence and list affected IDs, references and historical Round files. Keep their history recoverable in Git and the report’s exact base revision. A passed deadline does not retire an Opportunity. Check Application Status for the affected Round or Route. Never redirect or remove private Plans.

Keep Provider country, study destinations and eligible nationalities distinct. Preserve unknown values and incomplete relationship lists without inventing exclusions. Use English text with recognizable official names and original URLs. Warn on unconfirmed leads and conflicts; retain their evidence for visitor-facing warnings.

Proceed when the complete Catalog validates and the proposal accounts for identity, history, evidence and removals.

## 4. Generate the review from committed revisions

Run the repository’s checks from `package.json`, including `bun run test:build` and `bun run build`. Fix validation failures before handoff. Commit the proposal; the review command ignores uncommitted files. Use the existing report command, not an agent-written replacement:

```sh
bun run catalog:review "$base_commit" "$head_commit" /tmp/catalog-review
```

Set `base_commit` to the agreed target commit and `head_commit` to the proposal commit. Use an output directory outside the repository. Exit `0` means both complete Catalog revisions validate, not that the facts are correct. Exit `1` blocks handoff: inspect validation errors or command stderr, fix the cause and regenerate.

Read `report.md`, `report.json` and `raw.diff`. Check every changed field against the evidence table, including sources and check dates. Inspect additions, removals, identity changes, conflicts, modifications and verification-only lists. List retirements separately in the proposal with their removal paths; the report’s removals list also includes other deletions. Retain all three report files together so their links work.

Proceed when the report names the exact base/head commits, both validations pass, and every actual change matches the evidence. Regenerate if either revision changes, including after rebasing or a target-branch update.

## 5. Request maintainer review

Open or update the maintainer-requested pull request using the repository’s PR guidance. If remote writes lack approval, prepare the local commits and handoff instead. Include the operation and scope, evidence table, warnings, failed attempts, separate retirement list, check results and all three generated report files. Use the repository’s attachment method, or give accessible artifact paths when working locally. Identify both exact commits; prose never replaces the generated report.

For approval, either maintainer must:

1. Check the [GitHub run metadata](https://docs.github.com/en/rest/actions/workflow-runs#get-a-workflow-run) in this repository. Require `event: schedule`, `path: .github/workflows/catalog-review.yml`, the default branch as `head_branch` and a trusted validator commit as `head_sha`. Never trust a report name or a PR attachment alone.
2. Download the artifact from that run. Check the evidence and both validation results. Match the report’s base and head SHAs to the live PR before merging. Wait for a fresh report if either SHA differs. The hourly schedule starts only after the workflow reaches the default branch. GitHub can delay or skip runs.

Stop at review handoff; agents never approve their own publication or need production credentials.

## Exercise the workflow without live fact edits

Run the representative proposal check:

```sh
bun test --path-ignore-patterns='**/*.spec.ts' \
  ./tests/build/static-catalog.test.ts \
  --test-name-pattern 'demonstrates manage-catalog'
```

`tests/fixtures/catalog-proposals.json` contains fictional base/proposal records, not researched Catalog facts. Its reserved example URLs cannot establish real official evidence.
