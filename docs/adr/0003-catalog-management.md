# Review Catalog changes in Git before publishing to D1

Store Catalog records in Git as YAML so reviewers can read nested fields with less punctuation than JSON. Publish the approved Catalog to [D1](0002-use-cloudflare-d1.md) during deployment. Agents propose changes in pull requests; either maintainer checks the evidence before merging. The two maintainers can use Git’s existing review history instead of running a [separate CMS or custom editor](../research/catalog-review.md), at the cost of maintaining validation and a [change report](../catalog-design.md#review-and-publication).
