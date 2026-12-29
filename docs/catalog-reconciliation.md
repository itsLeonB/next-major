# Check legacy Catalog coverage

The [research archive](research/catalog-archive/) holds the original JSON and [conversion reports](research/catalog-archive/reports/). These files document old evidence, not new verification. Builds use only the reviewed YAML for listings. Never copy the archive to public assets.

## Reproduce the starting inventory

From the repository root, write the report to a local file:

```sh
bun run catalog:reconcile > /tmp/catalog-reconciliation.json
```

The archived input contains 378 University profiles, 35 scholarships and 413 distinct active listing IDs. The report inventories countries, source records, Calendar entries and research history separately. `programs_v7.json` and `programs_research.json` are history, not extra active listings.

Each inventory record includes a source key, JSON location, content digest and source URLs. Input file digests identify the exact dataset. Identical inputs produce identical output; no current date affects the report.

Review `issues` for duplicate IDs, missing references, conflicting University copies and possible relationships. Shared websites suggest review candidates, not proven identities. Every legacy Calendar entry needs Round and Milestone review, including entries labelled official. Do not infer a confirmed Round from a listing reference or a reference month.

## Account for converted records

Create a JSON ledger with the final target IDs, record mappings and review exceptions. Use inventory keys such as `listings:mext`, not names or row numbers. The ledger records migration decisions; it does not prove that target content retains every source fact.

This example describes a split, a merge, a rewritten ID and a reviewed retirement:

```json
{
  "targets": ["admission", "funding", "merged", "new-id"],
  "mappings": [
    {
      "sources": ["listings:split"],
      "targets": ["admission", "funding"],
      "reason": "Separate admission and scholarship offers."
    },
    {
      "sources": ["listings:merge-a", "listings:merge-b"],
      "targets": ["merged"],
      "reason": "Duplicate offers after source review."
    },
    {
      "sources": ["listings:old-id"],
      "targets": ["new-id"],
      "reason": "Use a readable identity."
    }
  ],
  "exceptions": [{ "source": "listings:retired", "reason": "Reviewed retirement." }]
}
```

Replace these example keys with keys from your report. Add a mapping or reasoned exception for each supporting record, including countries, evidence, Calendar entries, metadata and history. Retain useful source facts when you convert them; do not use an exception to conceal lost evidence.

Active listings with unchanged target IDs need no mapping. Combine all targets for a source in one mapping. Several sources can map to one target. The report never requires equal starting and final counts.

Check your ledger against the legacy assets:

```sh
bun run catalog:reconcile --ledger /tmp/catalog-ledger.json \
  > /tmp/catalog-reconciliation.json
```

Use `--assets /path/to/legacy-assets` to inspect a separate dataset. All ten expected input files must exist. Supply actual final IDs in `targets`; this standalone report does not read or validate a future YAML Catalog.

## Read the exit code

| Code | Meaning                                                                                           |
| ---- | ------------------------------------------------------------------------------------------------- |
| `0`  | Inventory succeeded; supplied ledger accounts for every record                                    |
| `1`  | Invalid command, input file or ledger shape; inspect standard error                               |
| `2`  | Duplicate IDs, missing references, invalid decisions or unexplained loss; inspect the JSON report |

Without `--ledger`, exit `0` means inventory only, not completed migration. Ambiguous relationships remain review warnings and do not change the exit code. A reason records a review decision, not fresh verification.
