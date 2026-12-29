# How should two maintainers review Catalog changes?

Keep Git as the source of truth. Maintain the Catalog in YAML. Publish static JSON with the app and keep D1 for private Student data. The two maintainers need a quick way to check facts, not another place to edit records. This matches the [Catalog design](../catalog-design.md#review-and-publication) and [free-plan constraint](../adr/0002-use-cloudflare-d1.md).

## Comparison

| Option                          | Free-plan and approval fit                                                                                                                                                                                           | Main benefit                                                                         | Main cost or risk                                                                                                                                                                         |
| ------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Git files, then static JSON** | Either maintainer reviews the proposed YAML before merge.                                                                                                                                                            | No database sync or public Catalog database queries. Roll back content with the app. | Each change requires a deployment. The Planner must resolve IDs without SQL joins.                                                                                                        |
| **Git files, then D1 sync**     | This repository is public. GitHub Free supports protected branches for public repositories. Require one maintainer approval and dismiss stale approvals. [1][2]                                                      | Keeps review and history in Git. Allows SQL queries over published records.          | Needs a readable change report and a production publishing job.                                                                                                                           |
| **Decap CMS on Git**            | Decap’s editorial workflow supports draft, review, and approval states. Its Git Gateway lets editors use the CMS without direct Git-host write access, but requires Netlify Identity or a Git Gateway server. [3][4] | Gives maintainers a form-based editor while keeping content in Git.                  | The free-plan fit depends on the chosen authentication and hosting. The CMS workflow is not, by itself, proof that only a human can publish; configure and test the approval boundary.    |
| **Sanity hosted CMS**           | Sanity Free lists up to 20 seats, two roles, and two public-only datasets. Its role docs define Free’s built-in roles as Administrator and Viewer; Editor and Contributor require Growth or Enterprise. [5][6]       | Hosted editing and preview tools without building an editor.                         | Free roles do not offer a separate draft-only editor role. The requirement for one human approval needs another control or a paid plan. Public-only datasets may not suit private drafts. |
| **Custom D1 drafts**            | Keep proposed records in D1 and expose publish actions only to maintainers, enforced by app-side authorization. Workers Free includes 5 million rows read and 100,000 written per day. [7][8]                        | Fits the existing D1 app and allows exact role and approval behavior.                | NextMajor must build and secure the draft UI, review trail, validation, and publish path. This has the highest ongoing code and test cost.                                                |

## Publication trade-off

The [Catalog build](../../scripts/build-catalog.ts) validates IDs and references. The [Planner](../../src/db/plans.store.server.ts) uses the same release as the browser. A D1 batch can roll back failed writes [8], but it cannot roll back the app with them.

Try Decap if maintainers often need to edit fields themselves. Consider custom drafts if proposals must stay private or reviewers need to approve individual records outside GitHub.

## Sources

1. GitHub, [Protected branches](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches): required reviews, stale approvals, checks and administrator bypass.
2. GitHub, [Repository visibility](https://github.com/itsLeonB/next-major) and [pull requests from forks](https://docs.github.com/en/pull-requests/collaborating-with-pull-requests/proposing-changes-to-your-work-with-pull-requests/creating-a-pull-request-from-a-fork).
3. Decap CMS, [Editorial workflows](https://decapcms.org/docs/editorial-workflows/): the default saves directly to the publication branch; editorial workflow adds drafting, review, and approval.
4. Decap CMS, [Git Gateway](https://decapcms.org/docs/git-gateway-backend/): editors can use the CMS without direct GitHub/GitLab write access; requires Netlify Identity or a Git Gateway server.
5. Sanity, [Pricing](https://www.sanity.io/pricing): Free includes up to 20 user seats, two permission roles, and two public-only datasets.
6. Sanity, [Roles](https://www.sanity.io/docs/user-guides/roles): Administrator and Viewer are available on all plans; Editor and Contributor are Growth/Enterprise roles. Contributor can write draft content but cannot publish.
7. Cloudflare, [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/): Workers Free includes 5 million rows read and 100,000 rows written per day.
8. Cloudflare, [D1 batch statements](https://developers.cloudflare.com/d1/worker-api/d1-database/#batch): a failed statement rolls back the sequence.

The comparison uses vendor documentation. It does not test a live CMS, GitHub plan, or D1 sync implementation. Recheck plan limits before adoption.
