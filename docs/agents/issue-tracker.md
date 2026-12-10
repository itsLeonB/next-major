# Issue tracker: GitHub

Issues and specs live in [itsLeonB/next-major](https://github.com/itsLeonB/next-major). Use the `gh` CLI from this repo.

## Operations

- Create: `gh issue create --title "..." --body-file <file>`.
- Read: `gh issue view <number> --json number,title,body,labels,comments`.
- List: `gh issue list --state open --json number,title,body,labels`.
- Comment: `gh issue comment <number> --body "..."`.
- Labels: `gh issue edit <number> --add-label "..."` or `--remove-label "..."`.
- Close: post the reason with `gh issue comment`, then use `gh issue close`. Post comments separately even when the issue is already closed.

Before the first issue creation each session, run `gh repo view --json nameWithOwner`. Confirm the target is `itsLeonB/next-major`; specify `--repo itsLeonB/next-major` if needed.

## Parent issues and blockers

Use native GitHub sub-issues and issue dependencies. With gh 2.94+, use `--parent` and `--blocked-by` when creating issues, or `--add-sub-issue` and `--add-blocked-by` when editing them.

Older gh versions can use the GitHub API. These endpoints require numeric database IDs, not issue numbers or node IDs:

- Get an ID: `gh api repos/itsLeonB/next-major/issues/<number> --jq .id`.
- Add a child: POST `repos/itsLeonB/next-major/issues/<parent>/sub_issues` with `sub_issue_id=<child-database-id>`.
- Add a blocker: POST `repos/itsLeonB/next-major/issues/<child>/dependencies/blocked_by` with `issue_id=<blocker-database-id>`.
- Count open blockers: `gh api repos/itsLeonB/next-major/issues/<number> --jq .issue_dependencies_summary.blocked_by`.

If these features are unavailable, put `Part of #<parent>` and `Blocked by: #<number>` at the top of the child body. Add children to a task list in the parent. Work can start when every blocker is closed.

## Pull requests as a triage surface

**PRs as a request surface: no.**

## Skill requests

- “Publish to the issue tracker”: create a GitHub issue.
- “Fetch the relevant ticket”: read the GitHub issue.

## Wayfinder

Use one issue labelled `wayfinder:map` for Notes, Decisions-so-far, and Fog. Link child issues as sub-issues, with labels `wayfinder:research`, `wayfinder:prototype`, `wayfinder:grilling`, or `wayfinder:task`.

Choose the first open child in map order with no open blockers or assignee. Claim it with `gh issue edit <number> --add-assignee @me` before other writes. To resolve it, comment with the answer, close it, and add a brief result and link to the map's Decisions-so-far.
