# How NextMajor maintains the Catalog

This design describes the target, not the current implementation. See the [glossary](../GLOSSARY.md) for terms, [ADR 0003](adr/0003-catalog-management.md) for publication, [ADR 0005](adr/0005-allow-conditional-and-qualitative-likely-matches.md) for the accepted Likely Match evidence policy, and [ADR 0006](adr/0006-allow-upfront-fees-and-airfare-exceptions.md) for Full Funding cost exceptions. [ADR 0007](adr/0007-use-country-teaching-language-defaults.md) explains the teaching-language exception. The [research and implementation spec](https://github.com/itsLeonB/next-major/issues/160) defines the pending work.

## Records and relationships

| Record                  | Content and rules                                                                                                                                                                                                      |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Provider                | Require a name and official website. Logo, country and description are optional.                                                                                                                                       |
| University              | A Provider with institutional details such as location and rankings. Visitors can discover it without any listed admissions.                                                                                           |
| Opportunity             | Require a name, primary Provider, country information, description and at least one source URL. Allow additional Providers. Keep the official website and other stable details here.                                   |
| Admission Opportunity   | Follow the University’s actual admissions processes. Separate undergraduate and graduate admissions if the University does. Link the Degree Programs that use each process.                                            |
| Degree Program          | Record the course once with its Universities, degree level, fields, teaching languages and study locations. Link it from each applicable scholarship.                                                                  |
| Scholarship Opportunity | Separate scholarships that accept independent applications, even if one Provider offers both. Record how Students qualify for consideration: separate application, automatic through admission, nomination or unknown. |

Keep study destinations separate from the Provider’s country and eligible nationalities. A scholarship can cover several countries or allow study abroad. Link eligible Universities and related Admission Opportunities when known. An incomplete list must not imply that other Universities are ineligible.

For example, Oxford is a University. Oxford Graduate Admissions and Clarendon are distinct Opportunities. Clarendon can reference graduate admissions for automatic consideration without requiring a second application.

## How scholarship filters work

Show a scholarship only if one Study Option meets all selected conditions together. Never combine terms from different courses, locations, Rounds or Routes. Record shared rules once and keep exceptions with the courses or Routes they affect.

- Match degree level, destination, field and teaching language together. Within the subject and teaching-language filters, match any selected value. One Study Option must meet all filters together; destination and language must match at the same study location. If the rules cover that combination without naming a course, show “Eligible field, no course verified.” A named course search requires evidence for that course.
- Use standard subject names. Let Students choose a Subject Group or a specific subject. Eligibility for Computer Science can satisfy Technology, but does not establish eligibility for Data Science.
- For the first release, check eligibility for Indonesian citizens. Keep nationality rules in the Catalog as published by each Provider. Study destinations remain unrestricted.
- Default the application location to Indonesia. Let Students choose several application countries as alternatives. One selected country must meet every physical presence requirement, including interviews. Clearing Apply From removes the location constraint, not citizenship or residence checks. Do not infer legal residence from location. A documented residence rule can support a conditional Likely Match if the exact personal condition appears with the result.
- Let Students exclude Routes that require prior ties outside Indonesia, such as citizenship, residence or a degree there.
- Assess one award against tuition, housing and ordinary living costs for the same place and period. One-off upfront fees and airfare may use personal funds without failing Full Funding. Disclose these exceptions, known amounts, refund terms and cash-timing gaps before Save. Do not exempt recurring fees, tuition or ongoing housing and living costs merely because payment falls before arrival. Numeric assessments cite a budget, count costs once, label estimates and retain known amounts, currencies and periods. Keep exempt costs visible in the assessment limits, outside the ongoing-cost total; an exception is not a waiver or reimbursement. Reassess existing findings only with evidence for their scope, not a blanket conversion of failed or unknown awards. Qualitative assessments record the applicable Provider claim and its scope, assumptions and unchecked costs. An applicable “full scholarship” claim can support assumed Full Funding without a numeric budget, but never override an explicit failure or unresolved conflict. Do not invent missing amounts or replace them with zeros. A tuition waiver alone does not establish Full Funding. The researcher records the Funding Assessment; the app filters on it instead of recalculating it.
- “No scholarship requirement to leave” excludes mandatory departure even if it comes later. It says nothing about immigration or work rights.

Show Confirmed Matches and country-default Matches by default. Let Students include Likely Matches. Explain each match-causing assumption on the result card, with sources and limits in details and comparison before saving. Mark qualitative Provider-label funding as assumed and warn that costs remain unchecked. Conditional residence and qualitative funding findings cannot produce Confirmed Matches. For example, finding no departure clause after checking the terms supports at most a Likely Match. Unsupported gaps and unresolved disputes cannot satisfy a filter, except through the teaching-language defaults below.

Expose teaching language, Subject Group and no-departure controls under both All and Scholarship in the existing Filters form. Preserve compatible selections when Students switch between those views, along with URL state and applied summaries. Keep defaults unchanged. No departure requirement refers to award terms, not immigration or work permission.

If current terms are unavailable, show the year of the latest applicable past terms. Use them only for Likely Matches, never to infer an open Round or deadline. Exclude discontinued awards from current matches.

## Teaching-language defaults

Use language names as filter values. Keep assumptions and evidence separate; “English (assumed for UK study)” is English, not another language.

Record each country’s usual university teaching languages with source links. Do not copy all official or spoken languages. A missing country default gives no language match; “international” has no default.

- Use a Study Option’s clear language first, then its linked Degree Program’s explicit languages, then its study country’s defaults. Do not inherit university-wide languages into a course.
- Use a University’s own languages or its country defaults for its listing. Use study destinations, not the funder’s country, for Opportunities. Use study locations for Degree Programs.
- Allow defaults for missing, unknown or conflicting language data. Keep original findings, source links and conflict notes. A clear negative finding blocks the match.
- Match any listed default without requiring Likely Matches. Keep all other evidence and eligibility checks unchanged. Label default-only results “Match”, not “Confirmed Match”. Show “Country default” and warn that the course language is not verified before Save.
- For alternative destinations, match country and language at the same study location. Required multi-country study needs explicit language data; do not combine country defaults across a required route.

This exception supports discovery, not proof that a course teaches in every default language. A country default can satisfy the language filter without changing the underlying finding to confirmed.

## Rounds, Routes and Milestones

An Opportunity can have no Rounds. Add a Round only when the Provider confirms it exists, even if dates remain unknown. Never predict a Round from earlier years.

- Keep past Rounds. Give each its own verified terms: eligibility, funding, documents and selection steps. Recheck repeated terms instead of inheriting them from another Round.
- Add Routes only for distinct ways to apply in the same Round. Keep route-specific requirements and deadlines on the Route.
- Use named Milestones for dates or periods, such as registration, interviews and results. Attach each to the applicable Round or Route.
- Preserve the source’s precision: year, month, day or unknown. Include the local time and time zone when available. Never invent a missing day or time.

Calculate Application Status from confirmed application dates for the relevant Round or Route. Show **upcoming**, **open** or **closed** only when the evidence supports it. Otherwise show **unknown**. Rolling Admissions can have a deadline and do not prove applications are open. A closed Round does not retire its Opportunity.

## Evidence visitors can check

Track sources and Verification Status independently for each Provider, Degree Program, Opportunity, Round and Route. Provider verification does not confirm its scholarships. Official confirmation of a Round’s existence does not confirm every detail.

For each filter criterion, record the finding, its evidence and whether the evidence confirms it or supports an assumption. Mark gaps as unknown and unresolved disagreements as conflicting. An applicable Provider clause for special consideration of other countries can support an assumed nationality finding for Indonesia, if no supported exclusion or conflict applies. State the discretionary assumption; do not infer mission acceptance, attendance or no required Prior Foreign Ties from it. The [MOFA decision in #162](https://github.com/itsLeonB/next-major/issues/162#issuecomment-8183893573) applies this rule. Never infer a criterion’s confidence from the record’s Verification Status. For example, official rules can confirm tuition coverage while living costs remain unknown.

| Status        | Review and display rule                                                                                                                                                                  |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `confirmed`   | Official sources support the record’s facts. Link the evidence.                                                                                                                          |
| `unconfirmed` | A reputable secondary source can support a proposal. Cite it and show a warning if published. This does not waive the rule for creating Rounds.                                          |
| `conflicting` | Flag disagreements between official sources for human review. Cite both and retain the previous value, if any, with a warning. Never derive Application Status from a disputed deadline. |

Update `lastCheckedAt` after every research attempt, even when nothing changes. Update `lastVerifiedAt` only when official evidence confirms the record. Show status, source links and dates to visitors. Distinguish a check from successful verification. Age alone never changes Verification Status.

## Files and identity

Use YAML (`.yaml`) for Catalog records. Each Provider has an independent record. Each Opportunity directory contains one general record and one file per Round. Keep Routes and Milestones inside their Round file.

```text
catalog/
  providers/
    oxford/
      provider.yaml
  admissions/
    oxford-graduate/
      opportunity.yaml
  scholarships/
    clarendon/
      opportunity.yaml
      rounds/
        <round-id>.yaml
```

Use stable, readable Opportunity directory names as IDs. Do not repeat them inside records. Review a directory rename as an identity change, not a display-name edit. A Round ID must be unique within its Opportunity. Reference a Round by both IDs.

## Review and publication

1. A maintainer starts the `manage-catalog` skill to discover, update or verify records. Agents propose changes only. They can research official sources in any language and must cite evidence for each factual change.
2. Open a pull request. No fixed record limit applies. Validate required fields, unique IDs, references and dates before publication.
3. Generate the report from the actual base and proposed files. Identify the compared commits and regenerate when either changes. Show every changed field, additions, removals and source links. Separate verification-only edits. Keep the raw diff available.
4. Either maintainer checks the evidence and merges. The first release relies on human review, not a separate agent identity. A public proposal on GitHub does not change the live Catalog.
5. After merge, validate the complete YAML Catalog and resolve references at build time. Fail the build on invalid data. Deploy the generated static JSON with the app, without syncing the Catalog to D1. The deployment platform reports failures.

Generate a small discovery index and load detailed records on demand. Version the assets so each release uses matching indexes and details. Calculate Application Status at runtime from the published dates, not at build time. Keep private Student data out of all generated files.

## Planner boundary

A Student can start a Plan for a University before its admissions appear. Only the Student can refine that target to an Admission Opportunity and optionally a Round. Preserve tasks, notes and progress. Keep one Plan per Student and target, not one per application year. Admission and scholarship Plans remain independent.

Use D1 only for private Student data. Validate new Plan targets on the server against the deployed Catalog. Resolve current details by stable ID instead of joining Plans to Catalog tables. Keep a snapshot in each Plan so retired targets can show their saved details as unavailable. Catalog changes must never overwrite private preparation records.

## Migration and language

1. Convert existing JSON records to YAML automatically. Start with 378 university profiles and 35 scholarship listings. Reconcile splits and merges rather than requiring the same final Opportunity count. No existing users depend on legacy IDs; update all references together.
2. Use English throughout the app and Catalog. Remove Indonesian translations, the language switcher and localization logic. Preserve original source URLs and official names when no official English name exists.
3. Carry over evidence and historical research without treating conversion as verification. Convert calendar entries only when evidence connects them to a confirmed Round and Milestone. Flag ambiguous entries for review.
4. Check coverage, references and repeatable builds before retiring redundant datasets. Keep one authoritative Catalog and improve it incrementally.
