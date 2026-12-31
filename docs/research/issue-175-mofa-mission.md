---
meta:
  contentType: Reference
---

# Is there new official Indonesian MOFA mission evidence?

**Outcome on 2026-12-31: pending; this limited check adds no applicable mission evidence.** The new official-site access path below did not establish acceptance of Indonesian applicants for the regular MOFA Taiwan Scholarship or settle local application terms. Keep nationality as the approved assumption only; keep attendance and `noPriorTies` unknown. No pass, refusal, or award-wide failure follows.

## Scope and result

This is a bounded follow-up to [issue #175](https://github.com/itsLeonB/next-major/issues/175), not a repeat of the broad searches recorded in [issue-162-mofa-mission-followup.md](issue-162-mofa-mission-followup.md) and [issue-162-mofa.md](issue-162-mofa.md). It checked an unlogged access path through the Taipei Economic and Trade Office (TETO) Jakarta Indonesian-language index. Three attempted discovery queries overlap the earlier search scope and returned no results because of rate limits. They do not meet the issue's resume condition. Archive checks appear in the [separate archive note](issue-175-mofa-archives.md).

The queries were:

- `site:roc-taiwan.org/id "Kementerian Luar Negeri" "beasiswa" Taiwan TETO`
- `site:mofa.gov.tw 印尼 "外交部臺灣獎學金" 印尼 申請`
- `site:roc-taiwan.org/id/post "MOFA Taiwan Scholarship" Indonesia application`

All three search calls failed before returning results: the configured Exa provider reported HTTP 429 rate limits. This is a search-access failure, not evidence that no source exists. Direct official pages were then checked below.

## New official access path

### TETO Jakarta Indonesian-language mission index

- **Original URL:** https://www.roc-taiwan.org/id_id/index.html
- **Retrieved:** 2026-12-31; full readable HTML retrieval
- **Applicable year:** The retrieved index gives no year for the ICDF briefing or applicable MOFA round.
- **Exact excerpt:** “Pengarahan kepada penerima beasiswa ‘Taiwan International Cooperation and Development Fund (ICDF) International Higher Education Scholarship Program’”
- **Translation:** “Briefing for recipients of the Taiwan International Cooperation and Development Fund (ICDF) International Higher Education Scholarship Program.”
- **Finding:** This confirms that the Indonesian-language index can expose mission notices, but the visible scholarship item concerns ICDF, not regular MOFA. It does not settle any MOFA field. A visible index excerpt cannot prove that no other notice exists.

### Previously checked 2025 notice: MOE and Huayu, not MOFA

- **Original URL:** https://www.roc-taiwan.org/id/post/9353.html
- **Retrieved:** 2026-12-31; full readable HTML retrieval
- **Applicable year:** 2025
- **Exact excerpts:** “Program Beasiswa Taiwan bertujuan untuk mendorong mahasiswa asing berprestasi untuk meneruskan jenjang pendidikannya di Taiwan.” “Periode pendaftaran: 1 Februari 2025 sampai dengan 31 Maret 2025.”
- **Translation:** “The Taiwan Scholarship program aims to encourage outstanding foreign students to continue their education in Taiwan.” “Application period: 1 February 2025 to 31 March 2025.”
- **Exact title excerpt:** “MoE Taiwan Scholarship dan Huayu Enrichment Scholarship Tahun 2025”
- **Translation:** “MOE Taiwan Scholarship and Huayu Enrichment Scholarship for 2025.” MOE means Ministry of Education.
- **Finding:** The title identifies other awards. This repeat retrieval verifies the earlier exclusion; it is not new MOFA evidence. Its dates and delivery terms cannot settle any MOFA field.

### Direct access limits

- **Official TETO path:** `https://www.roc-taiwan.org/id/post/` returned HTTP 404 on 2026-12-31. This route is unavailable; it does not show that the site has no relevant posts.
- **Official MOFA URL tested:** `https://www.mofa.gov.tw/News_Content.aspx?n=95&s=118082` returned incomplete extracted text (365 characters from a page reported to contain 19,533 visible characters). No claim about its full content is made.
- **Discovery service:** All three queries above failed with an Exa HTTP 429 on 2026-12-31. No snippets were available to review; this is not a negative search result.

## Field outcome and stop condition

| Field                                         | Supported outcome                                                                 | Missing evidence                                                                                                                                    |
| --------------------------------------------- | --------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Indonesian special consideration / acceptance | Keep the existing nationality assumption only; this check adds no acceptance fact | An official Indonesian MOFA mission notice, agreement, or decision that accepts Indonesian candidates for this regular award                        |
| Initial application delivery                  | Unknown                                                                           | Applicable MOFA/TETO terms stating online, email, post, in-person, or another initial submission method                                             |
| Interview or language assessment              | Unknown                                                                           | Applicable mission terms stating if an interview/test is required and its location or remote format                                                 |
| Physical presence                             | Unknown                                                                           | Applicable mission terms that state whether applicants must attend in person, and when                                                              |
| Added Prior Foreign Ties                      | Unknown                                                                           | Applicable Indonesian special-consideration conditions or signed terms that show whether prior foreign citizenship, study, or residence is required |

Stop condition: the index check adds no applicable MOFA source; discovery remains incomplete because of rate limits. Do not repeat broad searches when the service recovers. Resume substantive research only with a new applicable official source or usable archive. Keep unknowns unchanged; missing terms do not establish rejection.
