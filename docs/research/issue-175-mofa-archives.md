---
meta:
  contentType: Reference
---

# Can new archives supply Indonesian MOFA mission rules?

**Access date: 2026-12-31 (UTC).** This bounded check for [issue #175](https://github.com/itsLeonB/next-major/issues/175) used archive paths not listed in the 2026-12-29 research. It adds no evidence that changes the pending decision. MOFA means Taiwan’s Ministry of Foreign Affairs. Do not repeat this check as a general scholarship search.

## New paths checked

### NTU Taiwan Web Archive (NTUWAS)

- **Archive URL:** https://webarchive.lib.ntu.edu.tw/WebArchive/index.jsp
- **Official archive catalog excerpt:** “政府機構網站 (634)” (“Government agency websites (634)”); it links “外交部” (“Ministry of Foreign Affairs”) at https://webarchive.lib.ntu.edu.tw/WebArchive/classlist.jsp?n=371.
- **Access:** Archive catalog page retrieved as readable text on 2026-12-31. Direct retrieval of the MOFA category URL returned an incomplete/dynamic-page error (“page has only 426 characters of visible text and runs scripts”); no capture list or document text was obtained.
- **Limit:** This is a new Taiwanese university-library archive route for government sites, not a TETO Jakarta archive. The catalog entry alone does not show that it holds TETO mission pages or local scholarship notices. No relevant capture was verified.

### Common Crawl URL index

- **Index documentation:** https://commoncrawl.org/cdxj-index
- **Exact-page request:** https://index.commoncrawl.org/CC-MAIN-2026-51-index?url=www.roc-taiwan.org/id/post/9353.html&output=json
- **Result:** The worker reported “No Captures found for: www.roc-taiwan.org/id/post/9353.html”. Parent verification on the same date returned HTTP 502 instead. Neither result establishes a usable capture. That URL concerns the already identified 2025 Ministry of Education (MOE)/Huayu notice, not MOFA; neither result covers other mission URLs.
- **Host-pattern request:** https://index.commoncrawl.org/CC-MAIN-2026-51-index?url=www.roc-taiwan.org/id/*&output=json&filter=status:200&collapse=urlkey
- **Result:** HTTP 502 Bad Gateway. This is an archive-index access failure, not evidence that captures do not exist.
- **Limit:** The exact-page check was not a useful search for MOFA-specific content. The host-pattern query failed, and no additional Common Crawl request was made.

### Arquivo.pt URL-history API

- **API description:** https://dados.gov.pt/en/datasets/arquivo-pt-api-full-text-url-search
- **Request:** https://arquivo.pt/textsearch?versionHistory=www.roc-taiwan.org%2Fid%2Fpost%2F9353.html
- **Result:** Successful JSON response; `estimated_nr_results` was `0` and `response_items` was empty. The page checked is the 2025 MOE/Huayu notice, not a MOFA notice.
- **Limit:** This archive returned no history for that exact URL. It does not show that the archive lacks other Indonesian mission URLs. No broader query was made.

## Field decision

No official primary passage was retrieved for any of these fields:

| Needed finding                                                   | Evidence found here | Resume condition met?                                                      |
| ---------------------------------------------------------------- | ------------------- | -------------------------------------------------------------------------- |
| Indonesian special-consideration acceptance, nomination or quota | None                | No. Need an applicable official mission notice, agreement or decision.     |
| Initial submission channel                                       | None                | No. Need Indonesian MOFA route terms that state accepted delivery methods. |
| Interview or language-assessment format and location             | None                | No. Need applicable Indonesian MOFA terms.                                 |
| Required physical presence                                       | None                | No. Need an explicit attendance rule for the application stage.            |
| Added Prior Foreign Ties                                         | None                | No. Need applicable Indonesian eligibility terms.                          |

Keep attendance and `noPriorTies` unknown. Keep nationality at the existing approved assumption only; this archive check does not prove Indonesian acceptance. Missing records are not proof of refusal and do not support an award-wide rejection. Resume only when an official Indonesian MOFA source supplies the missing route terms or records an acceptance decision.

## Scope and sources

Three discovery queries and four direct archive probes were the limit. No live mission-notice search, funder contact, access bypass or unrelated award search was done. The archive endpoints and request results above are the exact access evidence; no search snippet is used as substantive evidence. Existing central MOFA guidance and the 2026-12-29 findings remain unchanged. See [mission follow-up](issue-162-mofa-mission-followup.md) for prior evidence and limits.
