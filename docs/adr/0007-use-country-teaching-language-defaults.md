# Use country teaching-language defaults for discovery

Allow a country’s usual university teaching languages to satisfy the language filter when a record’s language is missing, unknown or conflicting. Prefer broader discovery over excluding records with incomplete course evidence, including from default results without Likely Matches. Keep clear course languages and negative findings authoritative.

This is a language-only exception to the evidence policy in [ADR 0005](0005-allow-conditional-and-qualitative-likely-matches.md). Country defaults do not verify a course language. Keep evidence unchanged and disclose the default before Save, because it can match a language that a specific course does not use. See the [fallback and location rules](../catalog-design.md#teaching-language-defaults).
