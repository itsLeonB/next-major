# Review YAML in Git and publish the Catalog as static assets

Keep readable YAML records in Git. Agents propose changes in pull requests; either maintainer checks the evidence before merging. This gives two maintainers a review history without a [separate CMS](../research/catalog-review.md).

[Build the public Catalog](../catalog-design.md#review-and-publication) as static JSON and deploy it with the app. Reserve [D1](0002-use-cloudflare-d1.md) for private Student data. This removes the Catalog sync step and lets us roll back the app and Catalog together. Updates require a deployment, and the Planner must resolve references without database joins. Reconsider database queries if measured search or download costs justify them.
