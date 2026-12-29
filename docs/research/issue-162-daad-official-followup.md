---
meta:
  contentType: Reference
---

# What does the official DAAD site establish about Indonesian access?

Use the [official All Academic Disciplines entrypoint](https://www.daad.de/go/en/stipa50026200), call **50026200**. This follow-up for [#162](https://github.com/itsLeonB/next-major/issues/162) verifies the official site and Indonesia’s country-filter code. It also finds an older official country list that omits Indonesia. **Current Indonesian eligibility remains unresolved:** that list belongs to 2025/26, while the indexed 2027 general call lacks a country list. Live official pages show an outage notice.

All accesses below took place on **2026-12-29**. Search-index text is not a live verification or a Wayback capture. Archive timestamps describe captures, not access dates. This report supplements the [earlier DAAD research](issue-162-daad.md), under [ADR 0005](../adr/0005-allow-conditional-and-qualitative-likely-matches.md).

## Official identity and entrypoints

The German Academic Exchange Service (DAAD) owns the central record. Its indexed award text supplies the title and short link:

> Study Scholarships - Master Studies for All Academic Disciplines • DAAD

> Copy this link: daad.de/go/en/stipa50026200

Sources: [central award record](https://www2.daad.de/deutschland/stipendium/datenbank/en/21148-scholarship-database?detail=50026200), search-index copy; [older country-list record](https://www2.daad.de/deutschland/stipendium/datenbank/en/21148-scholarship-database/?daad=&detail=50026200&intention=&origin=44&page=1&q=study+scholarship&status=&subjectGrps=), search-index copy. Live requests to both records and the short link return the DAAD outage notice. The site identity is verified; the live award content is not.

For Indonesia, use the [DAAD Indonesia scholarship database](https://www.daad-indonesia.org/en/find-funding/scholarship-database/). The indexed [DAAD country page for Indonesia](https://www.daad.de/de/laenderinformationen/asien/indonesien/) links to `https://www.daad-indonesia.org/`. The indexed local database identifies “DAAD Regional Office Jakarta”. Its live page also returns the outage notice.

## Indonesia’s filter code is verified, not inferred

The [Wayback capture of the Indonesia database](https://web.archive.org/web/20260308161002id_/https://www.daad-indonesia.org/en/find-funding/scholarship-database/) contains the original official HTML. Capture: **2026-03-08 16:10:02 UTC**. Retrieval: raw archived HTML. Original URL: [Indonesia database](https://www.daad-indonesia.org/en/find-funding/scholarship-database/).

Exact HTML excerpt:

```html
<select name="origin" id="select-origin" class="js-origin-selection o-form__input o-form__select">
  <option value="5" selected>Indonesia</option>
  <option value="9">Malaysia</option>
</select>
```

Line breaks and indentation above shorten the original whitespace; attribute values and text remain unchanged. This directly maps **`origin=5` to Indonesia in the archived local database**. It does not prove that call 50026200 accepts Indonesia. The page contains a STEM result, not an All Disciplines result; it is one page of results, not a complete exclusion list.

The existing [central `origin=5` award URL](https://www2.daad.de/deutschland/stipendium/datenbank/en/21148-scholarship-database/?origin=5&status=3&detail=50026200) returns the live outage notice. So does the [local Indonesia-filtered award request](https://www.daad-indonesia.org/en/find-funding/scholarship-database/?type=a&origin=5&status=3&detail_to_show=50026200). The archive supports the local code mapping; neither live request supplies an eligibility decision. A constructed filtered URL is not an award offer.

## Older official list supplies limited negative evidence

The [indexed country-list record](https://www2.daad.de/deutschland/stipendium/datenbank/en/21148-scholarship-database/?daad=&detail=50026200&intention=&origin=44&page=1&q=study+scholarship&status=&subjectGrps=) contains an actual selectable-country list and an explicit exclusion rule. This is stronger than an omitted entry in an Indonesia overview.

Exact excerpts:

> Study Scholarships - Master Studies for All Academic Disciplines, 2025/26

> Please select your status and your country to enable you to submit an application

The index returns this full list, with labels joined together:

> AfghanistanAlbaniaArmeniaAustraliaAustriaAzerbaijanBelarusBelgiumBosnia and HerzegovinaBulgariaCanadaChileCroatiaCyprusCzech RepublicDenmarkEstoniaFinlandFranceGeorgiaGreeceHungaryIcelandIrelandIsraelItalyJapanKazakhstanKorea, the Republic ofKosovoKyrgyzstanLatviaLithuaniaLuxembourgMaltaMoldova, Republic ofMontenegroNetherlandsNew ZealandNorth MacedoniaNorwayPalestinian TerritoriesPolandPortugalRomaniaRussian FederationSan MarinoSerbiaSingaporeSlovakiaSloveniaSpainSwedenSwitzerlandSyrian Arab Republic (Syria)TajikistanTurkmenistanUkraineUnited KingdomUnited States of AmericaUzbekistanVatican CityYemen

> Your status and/or country is not in the list? If your status and/or country is not included in the list, you cannot apply for this scholarship programme.

> „Country“ is the country in which you are living and from which you are applying. If you come from another country, please contact us to find out whether you are eligible for the programme of your choice.

**Scope:** Indonesia does not appear in this historical application-country list. The same indexed page gives an October 2024 deadline, October 2025 funding start and North American requirements. Do not present it as the 2027/28 Indonesian decision. Do not map `origin=44` to a country from the number. The list concerns application country, not a blanket ban on every Indonesian citizen living elsewhere.

The [indexed general central record](https://www2.daad.de/deutschland/stipendium/datenbank/en/21148-scholarship-database?detail=50026200) instead says:

> Funding must begin in 2027.

It does not return the country selector or an Indonesia-specific acceptance/rejection. Generic first-degree eligibility and an absent explicit Indonesian exclusion do not establish positive access. Conversely, the older list cannot establish an unchanged current exclusion. Live fetches of both versions return the outage notice, not their indexed contents.

## Other official material does not settle current access

The checks below separate source authority from country applicability:

| Official source                                                                                                                                                                     | Exact excerpt or result                                                                                                                                | Retrieval and limit                                                                                                                                                                                                     |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [DAAD Indonesia award overview](https://www.daad-indonesia.org/en/find-funding/daad-scholarships-for-indonesia/)                                                                    | “Here you find an overview of the DAAD scholarships only whereas the Scholarship database also lists funding offered by other selected organisations.” | Search-index copy lists STEM and other master’s awards, not All Disciplines. Overview omission is not an explicit exclusion. Live fetch shows outage notice.                                                            |
| [DAAD general scholarship brochure](https://static.daad.de/media/daad_de/pdfs_nicht_barrierefrei/in-deutschland-studieren-forschen-lehren/2022_daad_stipendienprogramme_en_web.pdf) | “You can find out which of these programmes is available for a certain country in our scholarship database www.funding-guide.de.”                      | Search-index copy, print run November 2023. General All Disciplines description gives no Indonesia determination. Live PDF extraction fails with “Invalid PDF structure.” The linked funding-guide site fails to fetch. |
| [DAAD North America checklist](https://static.daad.de/media/daad_de/pdfs_nicht_barrierefrei/in-deutschland-studieren-forschen-lehren/applchecklist_study_scholarship.pdf)           | “These guidelines are region specific for North American applicants only.”                                                                             | Search-index copy. Not an Indonesian route; live PDF extraction fails with “Invalid PDF structure.”                                                                                                                     |
| [DAAD Indonesia 2026 brochure](https://www.daad-indonesia.org/files/2026/02/Broschure-DAAD-Indonesia-2026.pdf)                                                                      | “What scholarship programs are available?”                                                                                                             | Search-index copy discusses study and scholarship information, without an applicable All Disciplines country decision. Live PDF extraction fails with “Invalid PDF structure.”                                          |

Other official indexed PDFs surfaced with `origin=68`, `190` and `32`. Their URL numbers do not establish Indonesian scope. No deadlines or eligibility terms from them enter the Catalog recommendation. The prior research already identifies `origin=16` material as Prague/Czech Republic scope, not an Indonesian route.

## Access failures and bounded attempts

The live notice explains why an HTTP response is not an award verification. Exact excerpts from the [official entrypoint response](https://www.daad.de/go/en/stipa50026200):

> Stand 21.12.2026

> Alle gefährdeten Webseiten und IT-Systeme wurden vom Netz genommen, um weiteren Schaden zu verhindern. Diese bleiben über den Jahreswechsel abgeschaltet.

Translation: DAAD took all affected websites and IT systems offline to prevent further damage. They remain offline over the new year.

> Das bedeutet, dass aktuell keine Bewerbungen eingereicht werden können.

Translation: This means applications cannot currently be submitted. This service notice does not decide Indonesian eligibility or supply an Indonesian deadline.

The searches used at most five results per query. These are the exact queries, grouped by purpose:

| Purpose                           | Queries                                                                                                                                                                                                                             | Result                                                                                                                                                                                                                             |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Central record and local office   | `site:daad.de "50026200" "Indonesia"`; `site:daad-indonesia.org "All Academic Disciplines"`; `DAAD scholarship database "Indonesia" "origin="`                                                                                      | Official general calls, Indonesia overview/database and brochure; no current country decision                                                                                                                                      |
| Code mapping and official mirrors | `"daad" "Indonesia" "origin=5"`; `"daad" "Indonesia" "origin=91"`; `site:static.daad.de "All Academic Disciplines" countries`; `"Master Studies for All Academic Disciplines" "Indonesia" site:daad*`                               | First two queries fail with Exa HTTP 429. The `91` query supplies no mapping evidence and supports no conclusion. Other queries return official static brochure/checklist and a database shell; no applicable Indonesian decision. |
| Local code and brochure retry     | `site:daad-indonesia.org/en/find-funding/scholarship-database/ "origin" "Indonesia"`; `site:daad.de "Indonesia" "option" "Country" scholarship database`; `site:daad-indonesia.org/files/2026/02/Broschure-DAAD-Indonesia-2026.pdf` | Indexed prose omits numeric option values; raw archived official HTML later verifies `origin=5`                                                                                                                                    |
| Actual award country list         | `"DAAD" "Indonesia" "origin=" -site:linkedin.com -site:facebook.com`; `"Master Studies for All Academic Disciplines" "not listed" DAAD`; `site:daad.de "50026200" "eligible countries"`                                             | Third query finds the older official list above. Nonofficial results do not support the finding.                                                                                                                                   |
| Current-list check                | `site:daad.de "50026200" "2027" "Your status and/or country"`; `site:daad.de "50026200" "Indonesia" "Please select your status"`; `site:daad-indonesia.org "origin=5"`                                                              | General 2027 record and older 2025/26 list remain separate. No current applicable list or index code mapping.                                                                                                                      |

Wayback checks used public capture-index requests, then one archived page:

| Request                                                                                                                                                                                                                                                             | Result and limit                                                                                                                                    |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Central call capture search](https://web.archive.org/cdx/search/cdx?url=www2.daad.de%2Fdeutschland%2Fstipendium%2Fdatenbank%2Fen%2F21148-scholarship-database%2F%3F*50026200*&output=json&filter=statuscode:200&filter=mimetype:text/html&collapse=urlkey&limit=5) | Returns `[]`; this query finds no captures. It does not prove that no archive exists.                                                               |
| [Indonesia database capture search](https://web.archive.org/cdx/search/cdx?url=www.daad-indonesia.org/en/find-funding/scholarship-database/&output=json&filter=statuscode:200&filter=mimetype:text/html&collapse=timestamp:4&limit=3)                               | Returns captures `20240922022316`, `20250210024331`, `20260308161002`. The latest returned capture opens as raw HTML and verifies the code mapping. |
| [Local call capture search](https://web.archive.org/cdx/search/cdx?url=www.daad-indonesia.org/en/find-funding/scholarship-database/*&output=json&filter=statuscode:200&filter=original:.*50026200.*&collapse=urlkey&limit=3)                                        | Returns `[]`; no archived local call decision obtained.                                                                                             |

No contacts, login, private sources, site edits or provider changes formed part of these checks. Stop at the named evidence gap rather than treating another country’s indexed terms as Indonesian access.

## Catalog outcome and precise remaining gap

Keep All Disciplines **unconfirmed**, with the nationality finding **conflicting**. Do not publish a Confirmed Match or Likely Match. ADR 0005 permits supported personal assumptions, not an unresolved country-access conflict.

The parent can add this historical official list as limited negative evidence. It must retain its 2025/26 scope and search-index retrieval label. The official short link offers a clearer entrypoint without an unverified current country context. No new Application Round, deadline or Application Route follows from these findings.

The remaining gap is **a current call-50026200 application-country list or an explicit official Indonesian determination for the 2027/28 funding cycle**. The country-list evidence must cover Indonesia and distinguish application country from citizenship. The older official list supports the reported exclusion historically; it does not settle the current conflict with ISIC. Reopen the verified official entrypoint after DAAD restores the country selector, then check the current list and its exclusion rule together.
