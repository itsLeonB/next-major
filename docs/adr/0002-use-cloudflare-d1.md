# Use Cloudflare D1 instead of Neon

The first fullstack release will use D1 with Cloudflare Workers to avoid a separate database provider and connection setup. Neon offers PostgreSQL portability, but the current Planner needs no PostgreSQL-only features. Free service plans are a release constraint; query limits can interrupt access rather than trigger a paid upgrade. See the [database comparison](../research/neon-vs-d1.md) for limits and alternatives.
