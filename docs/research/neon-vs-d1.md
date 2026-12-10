# Should NextMajor use Neon instead of D1?

**Short answer:** Keep D1 for the first release. It fits the relational Planner and proposed Workers host with fewer services. Choose Neon if PostgreSQL compatibility or D1’s limits become more important. Both need explicit per-Student authorization.

## Free limits and pause behavior

[Neon Free](https://neon.com/docs/introduction/plans) includes 100 compute-unit hours per project per month, 1 GB per project (20 GB total), and 5 GB public transfer per project per month. Compute scales to zero after five idle minutes. Wake-up usually takes a few hundred milliseconds; cold caches can slow first queries. Free needs no card. Compute or transfer exhaustion suspends compute until the next billing period or upgrade. Storage caps block operations that increase storage, but do not delete data.

D1 Free includes 5 million rows read and 100,000 rows written per day, 500 MB per database, 5 GB total storage, and 10 databases. Daily read/write caps reject queries until reset; full storage blocks writes and schema changes that need space. Indexes reduce scanned rows. These limits use different units and reset periods than Neon’s.

## Fit for NextMajor

Both can store the Catalog and private Planner, enforce one Plan per Student and Opportunity with a unique key, and preserve stable Opportunity IDs in Git imports. The app can retire removed records without deleting Plans. This belongs in app import and schema rules.

D1 uses SQLite, not PostgreSQL. Free caps each database at 500 MB; each database handles queries one at a time. D1 supports SQL migrations, but a later move to PostgreSQL needs review of SQL, types, and migration history. Neon is PostgreSQL, so its schemas and tools transfer more directly. It adds a vendor and connection setup to Cloudflare.

Clerk login alone does not protect Planner rows. Scope every read and write by the verified Clerk user ID; add a unique `(student_id, opportunity_id)` constraint. PostgreSQL row-level security can add defense in depth, but tables have no policies by default. D1 needs application-level ownership checks.

## Cloudflare connection path for Neon

Neon’s Workers guide recommends Hyperdrive with a native PostgreSQL driver such as `pg` or Postgres.js. Hyperdrive pools connections and needs Neon’s direct connection string. Local Wrangler also needs a local connection string. This adds setup over D1’s built-in binding.

Without Hyperdrive, Neon’s serverless driver uses HTTP for single queries and non-interactive transactions. Use WebSocket Pool/Client for interactive transactions or `pg` compatibility; open and close clients within each Worker request. TanStack Start’s exact adapter and local/deployed behavior still need an app-level check; this research did not test it.

## Sources

Official sources support the limits and connection paths above:

- [Neon pricing](https://neon.com/pricing): “no credit card required”; 100 CU-hours, 1 GB storage, and 5 GB transfer per project.
- [Neon connection latency](https://neon.tech/docs/connect/connection-latency): activation “typically takes a few hundred milliseconds.”
- [Neon with Cloudflare Workers](https://neon.tech/docs/guides/cloudflare-workers): “Hyperdrive (recommended)”; use “native Postgres drivers like node-postgres.”
- [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/): Free rows read “5 million / day”; rows written “100,000 / day”; hitting daily limits means “you will not be able to run queries.”
- [D1 limits](https://developers.cloudflare.com/d1/platform/limits/): Free maximum database size is “500 MB”; “Each individual D1 database is inherently single-threaded.”
- [D1 migrations](https://developers.cloudflare.com/d1/reference/migrations/): “Every migration file is an SQL file.”
- [PostgreSQL row security](https://www.postgresql.org/docs/current/ddl-rowsecurity.html): “By default, tables do not have any policies.”

Recheck free-plan limits before launch. This comparison uses official docs, not a live deployment test.
