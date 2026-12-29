# Verify the transferred scholarship Catalog

Review this reconciliation for [#63](https://github.com/itsLeonB/next-major/issues/63), [#62](https://github.com/itsLeonB/next-major/issues/62) and [#53](https://github.com/itsLeonB/next-major/issues/53). It checks the complete proposed Catalog, the original search and the remaining evidence gaps. **It does not approve or publish the transfer.** NextMajor owns later research and maintenance.

## Scope and approval

The Catalog audit uses integration commit `0d29499ab2c8fb7acb5b81de1b8cb2e54c556a51f58a86c6ad1ea987a08b3bfe`. The final integration merge also includes `8721f4e76b2b36958a88e84ddbeefd2f00d17a1f35f967b150569ae6367c79fa`, which fixes historical course overlap without changing Catalog data. All required checks run again after that merge. The read-only research revision is `280338c61bce0c9d8288118bc2f52ef1996b10c5`; its criteria blob is `1a2ccb89a13bdb56d7c29c51cdb740646e1fa380`. No new scholarship research or private research content enters this change.

The [inventory](inventory.csv) accounts for all 368 public source pages after excluding profiles and institution-comparison tables. Its 377 rows cover 301 distinct award pages, one index, 26 programs, 18 Universities and 22 supporting lists. Fulbright and index splits explain the extra rows. The [Provider register](providers.csv) contains 151 decisions. All 83 native children of #62 have matching batch reports; the sample owns the other three batches.

The tracker has 74 closed and nine open batch issues. A03, A04, A06, A08, A09, A10, A11, B01 and B02 still await maintainer approval. The evidence and matching fixes in `0d29499` and `8721f4e` also await approval. Closed issues, passing tests and this report do not grant approval under [ADR 0003](../../adr/0003-catalog-management.md). Keep #62 open until maintainers accept the remaining work.

## Reconcile record counts

The original proposal contains 391 target decisions. The Catalog contains 279 of those targets; 112 remain absent with recorded holds.

| Record type                    | Proposed add | Proposed update | Actual add | Existing IDs updated | Absent proposed additions |
| ------------------------------ | -----------: | --------------: | ---------: | -------------------: | ------------------------: |
| Provider, including University |           87 |               0 |         65 |                    0 |                        22 |
| Degree Program                 |           26 |               0 |         26 |                    0 |                         0 |
| Scholarship Opportunity        |          257 |              21 |        167 |                   21 |                        90 |
| **Total**                      |      **370** |          **21** |    **258** |               **21** |                   **112** |

The 62 reused Providers include 46 Universities. The unchanged Admission Opportunity `oxford-graduate` remains available. The 18 University inventory rows do not add another set of Provider decisions. Eleven scope rows and 22 supporting-list rows create no extra awards. All referenced scope/support targets exist except Maastricht’s eligible-course list, which stays with its held award.

The complete Catalog contains 469 Providers, including 404 Universities; 26 Degree Programs; 203 Scholarship Opportunities; one Admission Opportunity; and 105 Application Rounds. These are 804 YAML files and 608 discovery entries. Original and sample records remain included in these totals.

| Comparison base                     | Added YAML files | Modified YAML files | Deleted YAML files | Prior files unchanged byte for byte |
| ----------------------------------- | ---------------: | ------------------: | -----------------: | ----------------------------------: |
| Original inventory `589f2079`       |              353 |                  23 |                  0 |                          428 of 451 |
| Approved sample `db7168b`           |              349 |                  21 |                  0 |                          434 of 455 |
| Earlier combined baseline `4f0ab1e` |               40 |                  17 |                  0 |                          747 of 764 |

The original-to-final additions comprise 65 Providers, 26 programs, 167 awards and 95 Rounds. The 23 modified files comprise the 21 assigned existing awards and two existing Rounds, ETH ESOP and SI Global Professionals. Against `4f0ab1e`, the additions comprise 20 awards and 20 Rounds. Its modifications include four program-subject corrections and 13 award/Round files. No original Provider or Admission Opportunity changes. No unrelated record, stable ID or Plan reference is deleted or renamed.

<details>
<summary>All 83 batch decisions and tracker states</summary>

Counts refer to target records, not Study Options or Rounds. Each linked report gives full IDs, saved public evidence, reuse, checks and per-ID gaps. The sample adds one program and two awards and updates two awards outside this table.

| Batch                 | Add | Update | Hold | Tracker state                                                     |
| --------------------- | --: | -----: | ---: | ----------------------------------------------------------------- |
| [A01](batches/A01.md) |   2 |      1 |    0 | [#88](https://github.com/itsLeonB/next-major/issues/88), closed   |
| [A02](batches/A02.md) |   1 |      2 |    0 | [#89](https://github.com/itsLeonB/next-major/issues/89), closed   |
| [A03](batches/A03.md) |   3 |      0 |    0 | [#90](https://github.com/itsLeonB/next-major/issues/90), open     |
| [A04](batches/A04.md) |   1 |      2 |    0 | [#91](https://github.com/itsLeonB/next-major/issues/91), open     |
| [A05](batches/A05.md) |   1 |      2 |    0 | [#92](https://github.com/itsLeonB/next-major/issues/92), closed   |
| [A06](batches/A06.md) |   2 |      0 |    1 | [#93](https://github.com/itsLeonB/next-major/issues/93), open     |
| [A07](batches/A07.md) |   2 |      0 |    1 | [#94](https://github.com/itsLeonB/next-major/issues/94), closed   |
| [A08](batches/A08.md) |   2 |      1 |    0 | [#95](https://github.com/itsLeonB/next-major/issues/95), open     |
| [A09](batches/A09.md) |   3 |      0 |    0 | [#96](https://github.com/itsLeonB/next-major/issues/96), open     |
| [A10](batches/A10.md) |   2 |      1 |    0 | [#97](https://github.com/itsLeonB/next-major/issues/97), open     |
| [A11](batches/A11.md) |   2 |      1 |    0 | [#98](https://github.com/itsLeonB/next-major/issues/98), open     |
| [A12](batches/A12.md) |   3 |      0 |    0 | [#99](https://github.com/itsLeonB/next-major/issues/99), closed   |
| [B01](batches/B01.md) |   4 |      1 |    0 | [#100](https://github.com/itsLeonB/next-major/issues/100), open   |
| [B02](batches/B02.md) |   1 |      1 |    3 | [#101](https://github.com/itsLeonB/next-major/issues/101), open   |
| [B03](batches/B03.md) |   3 |      0 |    2 | [#102](https://github.com/itsLeonB/next-major/issues/102), closed |
| [B04](batches/B04.md) |   4 |      0 |    1 | [#103](https://github.com/itsLeonB/next-major/issues/103), closed |
| [B05](batches/B05.md) |   0 |      0 |    5 | [#104](https://github.com/itsLeonB/next-major/issues/104), closed |
| [B06](batches/B06.md) |   2 |      0 |    3 | [#105](https://github.com/itsLeonB/next-major/issues/105), closed |
| [B07](batches/B07.md) |   2 |      0 |    3 | [#106](https://github.com/itsLeonB/next-major/issues/106), closed |
| [B08](batches/B08.md) |   0 |      0 |    5 | [#107](https://github.com/itsLeonB/next-major/issues/107), closed |
| [B09](batches/B09.md) |   0 |      0 |    5 | [#108](https://github.com/itsLeonB/next-major/issues/108), closed |
| [B10](batches/B10.md) |   5 |      0 |    0 | [#109](https://github.com/itsLeonB/next-major/issues/109), closed |
| [B11](batches/B11.md) |   2 |      0 |    3 | [#110](https://github.com/itsLeonB/next-major/issues/110), closed |
| [B12](batches/B12.md) |   3 |      0 |    2 | [#111](https://github.com/itsLeonB/next-major/issues/111), closed |
| [B13](batches/B13.md) |   3 |      0 |    2 | [#112](https://github.com/itsLeonB/next-major/issues/112), closed |
| [B14](batches/B14.md) |   3 |      0 |    2 | [#113](https://github.com/itsLeonB/next-major/issues/113), closed |
| [B15](batches/B15.md) |   2 |      0 |    3 | [#114](https://github.com/itsLeonB/next-major/issues/114), closed |
| [B16](batches/B16.md) |   1 |      0 |    4 | [#115](https://github.com/itsLeonB/next-major/issues/115), closed |
| [B17](batches/B17.md) |   0 |      0 |    5 | [#116](https://github.com/itsLeonB/next-major/issues/116), closed |
| [B18](batches/B18.md) |   0 |      0 |    5 | [#117](https://github.com/itsLeonB/next-major/issues/117), closed |
| [B19](batches/B19.md) |   0 |      1 |    4 | [#118](https://github.com/itsLeonB/next-major/issues/118), closed |
| [B20](batches/B20.md) |   4 |      0 |    1 | [#119](https://github.com/itsLeonB/next-major/issues/119), closed |
| [B21](batches/B21.md) |   5 |      0 |    0 | [#120](https://github.com/itsLeonB/next-major/issues/120), closed |
| [B22](batches/B22.md) |   5 |      0 |    0 | [#121](https://github.com/itsLeonB/next-major/issues/121), closed |
| [B23](batches/B23.md) |   2 |      2 |    2 | [#122](https://github.com/itsLeonB/next-major/issues/122), closed |
| [B24](batches/B24.md) |   4 |      0 |    1 | [#123](https://github.com/itsLeonB/next-major/issues/123), closed |
| [B25](batches/B25.md) |   5 |      0 |    0 | [#124](https://github.com/itsLeonB/next-major/issues/124), closed |
| [B26](batches/B26.md) |   4 |      0 |    1 | [#125](https://github.com/itsLeonB/next-major/issues/125), closed |
| [B27](batches/B27.md) |   2 |      1 |    2 | [#126](https://github.com/itsLeonB/next-major/issues/126), closed |
| [B28](batches/B28.md) |   2 |      0 |    3 | [#127](https://github.com/itsLeonB/next-major/issues/127), closed |
| [B29](batches/B29.md) |   4 |      0 |    1 | [#128](https://github.com/itsLeonB/next-major/issues/128), closed |
| [B30](batches/B30.md) |   5 |      0 |    0 | [#129](https://github.com/itsLeonB/next-major/issues/129), closed |
| [B31](batches/B31.md) |   5 |      0 |    0 | [#130](https://github.com/itsLeonB/next-major/issues/130), closed |
| [B32](batches/B32.md) |   5 |      0 |    0 | [#131](https://github.com/itsLeonB/next-major/issues/131), closed |
| [B33](batches/B33.md) |   4 |      0 |    1 | [#132](https://github.com/itsLeonB/next-major/issues/132), closed |
| [B34](batches/B34.md) |   0 |      0 |    5 | [#133](https://github.com/itsLeonB/next-major/issues/133), closed |
| [B35](batches/B35.md) |   3 |      0 |    2 | [#134](https://github.com/itsLeonB/next-major/issues/134), closed |
| [B36](batches/B36.md) |   5 |      0 |    0 | [#135](https://github.com/itsLeonB/next-major/issues/135), closed |
| [B37](batches/B37.md) |   4 |      0 |    1 | [#136](https://github.com/itsLeonB/next-major/issues/136), closed |
| [B38](batches/B38.md) |   5 |      0 |    0 | [#137](https://github.com/itsLeonB/next-major/issues/137), closed |
| [B39](batches/B39.md) |   4 |      0 |    1 | [#138](https://github.com/itsLeonB/next-major/issues/138), closed |
| [B40](batches/B40.md) |   3 |      0 |    2 | [#139](https://github.com/itsLeonB/next-major/issues/139), closed |
| [B41](batches/B41.md) |   3 |      1 |    1 | [#140](https://github.com/itsLeonB/next-major/issues/140), closed |
| [B42](batches/B42.md) |   3 |      1 |    1 | [#141](https://github.com/itsLeonB/next-major/issues/141), closed |
| [B43](batches/B43.md) |   4 |      0 |    1 | [#142](https://github.com/itsLeonB/next-major/issues/142), closed |
| [B44](batches/B44.md) |   5 |      0 |    0 | [#143](https://github.com/itsLeonB/next-major/issues/143), closed |
| [B45](batches/B45.md) |   4 |      0 |    1 | [#144](https://github.com/itsLeonB/next-major/issues/144), closed |
| [B46](batches/B46.md) |   3 |      1 |    1 | [#145](https://github.com/itsLeonB/next-major/issues/145), closed |
| [B47](batches/B47.md) |   2 |      0 |    2 | [#146](https://github.com/itsLeonB/next-major/issues/146), closed |
| [D01](batches/D01.md) |   5 |      0 |    0 | [#83](https://github.com/itsLeonB/next-major/issues/83), closed   |
| [D02](batches/D02.md) |   5 |      0 |    0 | [#84](https://github.com/itsLeonB/next-major/issues/84), closed   |
| [D03](batches/D03.md) |   5 |      0 |    0 | [#85](https://github.com/itsLeonB/next-major/issues/85), closed   |
| [D04](batches/D04.md) |   5 |      0 |    0 | [#86](https://github.com/itsLeonB/next-major/issues/86), closed   |
| [D05](batches/D05.md) |   5 |      0 |    0 | [#87](https://github.com/itsLeonB/next-major/issues/87), closed   |
| [I01](batches/I01.md) |   2 |      0 |    1 | [#147](https://github.com/itsLeonB/next-major/issues/147), closed |
| [P01](batches/P01.md) |   4 |      0 |    1 | [#65](https://github.com/itsLeonB/next-major/issues/65), closed   |
| [P02](batches/P02.md) |   3 |      0 |    2 | [#66](https://github.com/itsLeonB/next-major/issues/66), closed   |
| [P03](batches/P03.md) |   3 |      0 |    2 | [#67](https://github.com/itsLeonB/next-major/issues/67), closed   |
| [P04](batches/P04.md) |   3 |      0 |    2 | [#68](https://github.com/itsLeonB/next-major/issues/68), closed   |
| [P05](batches/P05.md) |   5 |      0 |    0 | [#69](https://github.com/itsLeonB/next-major/issues/69), closed   |
| [P06](batches/P06.md) |   5 |      0 |    0 | [#70](https://github.com/itsLeonB/next-major/issues/70), closed   |
| [P07](batches/P07.md) |   2 |      0 |    3 | [#71](https://github.com/itsLeonB/next-major/issues/71), closed   |
| [P08](batches/P08.md) |   3 |      0 |    2 | [#72](https://github.com/itsLeonB/next-major/issues/72), closed   |
| [P09](batches/P09.md) |   3 |      0 |    2 | [#73](https://github.com/itsLeonB/next-major/issues/73), closed   |
| [P10](batches/P10.md) |   2 |      0 |    3 | [#74](https://github.com/itsLeonB/next-major/issues/74), closed   |
| [P11](batches/P11.md) |   2 |      0 |    3 | [#75](https://github.com/itsLeonB/next-major/issues/75), closed   |
| [P12](batches/P12.md) |   4 |      0 |    1 | [#76](https://github.com/itsLeonB/next-major/issues/76), closed   |
| [P13](batches/P13.md) |   5 |      0 |    0 | [#77](https://github.com/itsLeonB/next-major/issues/77), closed   |
| [P14](batches/P14.md) |   5 |      0 |    0 | [#78](https://github.com/itsLeonB/next-major/issues/78), closed   |
| [P15](batches/P15.md) |   5 |      0 |    0 | [#79](https://github.com/itsLeonB/next-major/issues/79), closed   |
| [P16](batches/P16.md) |   5 |      0 |    0 | [#80](https://github.com/itsLeonB/next-major/issues/80), closed   |
| [P17](batches/P17.md) |   4 |      0 |    1 | [#81](https://github.com/itsLeonB/next-major/issues/81), closed   |
| [P18](batches/P18.md) |   2 |      0 |    0 | [#82](https://github.com/itsLeonB/next-major/issues/82), closed   |

</details>

## Check identity, evidence and privacy

The complete build resolves every reference and rejects duplicate IDs. The audit also compared every target ID with its owner report and YAML path. No assigned ID lacks a decision. Exact Provider and scholarship names have no duplicates. Four repeated Degree Program titles refer to different Universities, not duplicate courses. Shared award websites describe distinct named awards or scoped categories; they do not create duplicate identities. Keep the joint ETH–EPFL course once and PKU Beijing/Shenzhen courses separate.

All 105 Rounds cite official existence sources traceable to pinned public research or the retained baseline. This checks saved evidence, not live availability or a renewed call. Historical terms and annual recurrence do not supply new Rounds. The discontinued Yonsei offer remains historical. ITRI and TEEP remain outside the degree-only model; neither becomes a student Round.

The URL check found four cases requiring manual review. The pinned NYCU public PDF exists as a tracked blob. P02 documents British Council’s line-wrapped eligibility URL and CECI’s printed corporate website. P08 documents NAWA’s printed website. None requires a guessed organization website or fresh research. The privacy scan found no local research links, personal fit, private profiles or personal rankings in the Catalog changes. Matches for “shortlist” describe Providers’ public selection steps, not the research author’s choices.

The Catalog retains seven record-field conflicts across six files and 11 criterion conflicts across eight awards. These are separate forms of evidence, not zero conflicts because a record-level tool reports none.

| IDs                                                                                                                                                                         | Conflict or limit that remains visible                                                                               |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `daad-all-disciplines`                                                                                                                                                      | Indonesian eligibility: conflicting secondary accounts; neither tier can use this finding                            |
| `hkbu-international-postgraduate-scholarship`                                                                                                                               | FinTech subject, language, study mode and funding conflicts; course dates and current terms still need review        |
| `cityuhk-electronic-engineering-entrance-scholarships`, `cityuhk-mappm-international-entrance-scholarship`, `niu-engineering-technology-management`, `commonwealth-masters` | Conflicting funding evidence; retain scope and both sources                                                          |
| `nthu-cosr-international-student-scholarship`                                                                                                                               | Conflicting teaching language for the assessed master’s option                                                       |
| `fulbright-phd`                                                                                                                                                             | Conflicting USD 50,000/43,000 caps; retain the previous funding value and both claims                                |
| `cathay-nthu-internship-scholarship`, `nthu-outstanding-overseas-compatriot-graduate`                                                                                       | Award duration/payment-period conflicts; the first has a scoped failed budget, not an award-wide shortfall guarantee |
| `cityuhk-bda-iam-admission-scholarships`, `cityuhk-bda-iam-merit-scholarships`                                                                                              | Conflicting award totals and counts                                                                                  |
| `si-global-professionals`, Round `2027`                                                                                                                                     | Opening and closing date conflicts; retain the prior official values for review                                      |

Newer omission alone does not replace an earlier amount. Report-only disputes and identity questions also remain in their batch reports, including the held CECI foundation and CityUHK tuition/listing overlaps. Unknown, failed and conflicting active criteria never become Likely Matches.

## Verify the original search

The persistent [browser regression](../../../tests/scholarship-transfer.spec.ts) uses the existing production-Catalog publication hook, not behavioral fixtures. It selects master’s study, Technology, English, Full Funding, no required prior foreign ties and no scholarship requirement to leave. Citizenship stays Indonesian; application location starts in Indonesia.

It selects Singapore, Japan, South Korea, China, Taiwan, Hong Kong, the UK, Europe, Malaysia and Australia through the filter controls. These are choices, not a permanent country list. The test does not assert a shortlist size.

| Case                   | Observed result and explanation                                                                                                                                                                                                                                                                                                                                     |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Confirmed-only default | Likely Matches start unchecked. No current Study Option confirms every original condition; GKS stays absent. This is not a requirement to invent a Confirmed Match.                                                                                                                                                                                                 |
| `gks`                  | Opt-in Likely Match for the same KAIST Data Science option and `graduate-2026` / `indonesia-embassy` route. Details show 2026 terms, no new application confirmed, confirmed citizenship/residence/prior-tie findings, assumed attendance/departure/funding, dated links and the six-month KRW budget.                                                              |
| `erasmus-mundus`       | Opt-in Likely Match for the assessed EDISS Finland–Sweden option and confirmed 2027–29 offer, not a past-term label. Details distinguish verified field/language eligibility from a verified named course. Budget, attendance and departure assumptions remain visible. A confirmed Round does not make every criterion confirmed or guarantee an open application. |
| Apply from Japan       | Only application location changes. Citizenship remains Indonesian. GKS’s Indonesia interview condition excludes that option; no Japanese citizenship, residence or alternate university Route is inferred. EDISS’s remote submission remains a Likely Match and retains its separate residence evidence.                                                            |
| `sparck-ai`            | Southampton’s historical option can be a Likely Match. Adding coursework cannot borrow its funding for Newcastle: Newcastle keeps unknown residence and funding. The test checks the exact Route label, not a word that also appears in a caveat.                                                                                                                   |

The same full search excludes these real awards even with Likely Matches enabled. Deep-linked details verify the reason rather than treating a misspelled search as proof:

| ID                         | Expected exclusion or evidence gap                                                                         |
| -------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `adb-jsp`                  | Return home and work there for at least two years                                                          |
| `chevening`                | Mandatory two-year home return; funding and application details also have gaps                             |
| `invest-your-talent-italy` | Required permanent residence in Indonesia remains unknown; physical application location does not prove it |
| `eth-esop`                 | Full Funding remains unknown without a comparable Zurich budget, despite the funding label                 |
| `daad-all-disciplines`     | Conflicting Indonesian access                                                                              |

The existing production checks retain supported ETH, Keio and PKU course/subject matches. The full public suite also checks incompatible courses, Routes and Rounds, stipend coverage, tuition-only shortfalls and delayed departure obligations. Those behavioral fixtures supplement, but do not replace, the production regression. No result promises immigration or work rights.

## Keep future research separate

These are future evidence tasks, not permission to complete them during transfer. Preserve reserved IDs. Obtain authorization before fresh research. The linked batch reports contain the saved public citations and exact scope for each ID; do not copy another institution’s terms to close a gap.

### Resolve the 112 absent proposed additions

Twenty-two proposed Providers remain absent. The other two original Provider-register holds are `compatriot-education-foundation` and `uni-seoultech`; they were never part of the 87 proposed additions.

| Provider owner        | IDs awaiting identity, country or official website evidence           |
| --------------------- | --------------------------------------------------------------------- |
| [P01](batches/P01.md) | `bai-xian-asia`                                                       |
| [P02](batches/P02.md) | `cares`, `chenzhen`                                                   |
| [P03](batches/P03.md) | `ciche`, `cspave`                                                     |
| [P04](batches/P04.md) | `fulbright-taiwan`, `fuqing-construction`                             |
| [P07](batches/P07.md) | `kmmf`, `lam-research`, `makiguchi-foundation`                        |
| [P08](batches/P08.md) | `micron`, `nanshan-life`                                              |
| [P09](batches/P09.md) | `nl-education-ministry`, `rhodes-trust`                               |
| [P10](batches/P10.md) | `scsb-education`, `shin-kong-steel-foundation`, `sinotech-foundation` |
| [P11](batches/P11.md) | `taiwan-ocac`, `taiwan-tunneling`, `tanjong-pagar-ccc`                |
| [P12](batches/P12.md) | `tsmc`                                                                |
| [P17](batches/P17.md) | `vingroup`                                                            |

Ninety proposed award IDs remain absent. CityUHK listing-only holds need sponsor, independent-selection and degree-scope evidence, as specified by each owner. A postgraduate listing or an SFA number alone does not settle those facts. Other holds depend on missing Providers, ambiguous award identities or non-degree scope. Their reports retain supported failed screenings without inventing YAML.

| Award owner           | Absent target IDs; evidence and exact remaining checks                                                                                                                                                                                                                                                                                                                                                            |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [A06](batches/A06.md) | `hkust-asian-future-leaders`                                                                                                                                                                                                                                                                                                                                                                                      |
| [A07](batches/A07.md) | `maastricht-university-nl-high-potential`                                                                                                                                                                                                                                                                                                                                                                         |
| [B02](batches/B02.md) | `ceci-inspirational-scholarship`, `chenzhen-professional-talent-scholarship`, `ciche-nycu-student-scholarship`                                                                                                                                                                                                                                                                                                    |
| [B03](batches/B03.md) | `cityuhk-academy-of-guangdong-hong-kong-macao-greater-bay-area-joint-media-1571`, `cityuhk-association-of-china-appointed-attesting-officers-scholarships-1276`                                                                                                                                                                                                                                                   |
| [B04](batches/B04.md) | `cityuhk-best-teaching-assistant-award-954`                                                                                                                                                                                                                                                                                                                                                                       |
| [B05](batches/B05.md) | `cityuhk-bis-fit-scholarships-1703`, `cityuhk-bis-mis-scholarships-1704`, `cityuhk-boase-cohen-collins-prize-176`, `cityuhk-cah-ma-graduation-scholarships-excellent-graduate-awards-distingu-1801`, `cityuhk-chen-siyan-scholarship-1805`                                                                                                                                                                        |
| [B06](batches/B06.md) | `cityuhk-china-resources-corporate-governance-scholarships-1659`, `cityuhk-chow-yei-ching-nonlocal-scholarship`, `cityuhk-cpa-australia-distinction-awards-1207`                                                                                                                                                                                                                                                  |
| [B07](batches/B07.md) | `cityuhk-davis-polk-wardwell-prize-1205`, `cityuhk-dr-fu-di-public-health-scholarships-1777`, `cityuhk-for-our-future-innovation-technology-1706`                                                                                                                                                                                                                                                                 |
| [B08](batches/B08.md) | `cityuhk-for-our-future-scholarship-1460`, `cityuhk-fulbright-fellowship-468`, `cityuhk-goertek-scholarships-1797`, `cityuhk-hkcgi-foundation-scholarships-1492`, `cityuhk-hkcgi-foundation-subject-prizes-1493`                                                                                                                                                                                                  |
| [B09](batches/B09.md) | `cityuhk-hong-kong-association-of-university-women-postgraduate-scholarshi-349`, `cityuhk-hong-kong-chiu-chow-chamber-of-commerce-ltd-elite-athlete-scholar-213`, `cityuhk-jason-o-chan-award-for-cityu-english-debating-team-1610`, `cityuhk-johnson-stokes-master-scholarship-1700`, `cityuhk-li-po-chun-charitable-trust-fund-scholarships-for-postgraduate-st-124`                                            |
| [B11](batches/B11.md) | `cityuhk-mba-academic-excellence-award-841`, `cityuhk-mba-diversity-contribution-scholarship-843`, `cityuhk-mba-elite-scholarship-844`                                                                                                                                                                                                                                                                            |
| [B12](batches/B12.md) | `cityuhk-mba-student-ambassador-award-1311`, `cityuhk-mscbios-outstanding-academic-performance`                                                                                                                                                                                                                                                                                                                   |
| [B13](batches/B13.md) | `cityuhk-outstanding-academic-performance-award-for-research-degree-studen-374`, `cityuhk-outstanding-academic-performance-award-for-research-degree-studen-375`                                                                                                                                                                                                                                                  |
| [B14](batches/B14.md) | `cityuhk-outstanding-academic-performance-award-for-research-degree-studen-376`, `cityuhk-outstanding-research-thesis-awards-65`                                                                                                                                                                                                                                                                                  |
| [B15](batches/B15.md) | `cityuhk-pantheon-chambers-awards-1757`, `cityuhk-pt-collection-awards-1835`, `cityuhk-public-policy-research-entrance-scholarship`                                                                                                                                                                                                                                                                               |
| [B16](batches/B16.md) | `cityuhk-sir-edward-youde-memorial-fellowships-for-postgraduate-research-s-339`, `cityuhk-sir-edward-youde-memorial-fellowships-scholarships-for-disabled-s-341`, `cityuhk-stevenson-wong-co-fellowship-496`, `cityuhk-student-development-services-sports-awards-354`                                                                                                                                            |
| [B17](batches/B17.md) | `cityuhk-the-bank-of-east-asia-scholarship-1496`, `cityuhk-the-college-of-computing-student-sports-awards-1785`, `cityuhk-the-college-of-engineering-student-sports-awards-1334`, `cityuhk-the-college-of-science-academic-excellence-awards-for-master-s-st-1716`, `cityuhk-the-college-of-science-student-sports-award-1333`                                                                                    |
| [B18](batches/B18.md) | `cityuhk-the-dao-outstanding-academic-performance-awards-master-s-programm-1856`, `cityuhk-the-dao-student-service-awards-taught-postgraduate-programmes-1836`, `cityuhk-the-department-of-accountancy-outstanding-competition-achievement-431`, `cityuhk-the-department-of-mechanical-engineering-outstanding-performance-1859`, `cityuhk-the-department-of-physics-scholarships-for-outstanding-graduates-1683` |
| [B19](batches/B19.md) | `cityuhk-the-department-of-social-and-behavioural-sciences-outstanding-tau-1604`, `cityuhk-we-care-for-cityuhk-sports-award-for-athlete-development-1687`, `cityuhk-winling-basketball-scholarship-scheme-1833`, `cityuhk-y-f-hui-memorial-scholarships-1774`                                                                                                                                                     |
| [B20](batches/B20.md) | `cspave-outstanding-engineering-student`                                                                                                                                                                                                                                                                                                                                                                          |
| [B23](batches/B23.md) | `fulbright-nthu-masters`, `fuqing-youth-scholarship`                                                                                                                                                                                                                                                                                                                                                              |
| [B24](batches/B24.md) | `groningen-nl-scholarship`                                                                                                                                                                                                                                                                                                                                                                                        |
| [B26](batches/B26.md) | `itri-international-internship`                                                                                                                                                                                                                                                                                                                                                                                   |
| [B27](batches/B27.md) | `kdi-global-ambassador`, `kmmf-scholarship`                                                                                                                                                                                                                                                                                                                                                                       |
| [B28](batches/B28.md) | `lee-kuan-yew-scholarship`, `monash-asean-graduate-research`, `monash-asean-postgraduate-coursework`                                                                                                                                                                                                                                                                                                              |
| [B29](batches/B29.md) | `nanshan-life-outstanding-compatriot`                                                                                                                                                                                                                                                                                                                                                                             |
| [B33](batches/B33.md) | `nthu-cares-thailand-myanmar`                                                                                                                                                                                                                                                                                                                                                                                     |
| [B34](batches/B34.md) | `nthu-ocac-academic-performance`, `nthu-ocac-ai-compatriot`, `nthu-ocac-chairmans-award`, `nthu-ocac-donated-compatriot-aid`, `nthu-ocac-top-outstanding-compatriot`                                                                                                                                                                                                                                              |
| [B35](batches/B35.md) | `nthu-scsb-malaysia-chinese-scholarship`, `nthu-tsmc-semiconductor-scholarship`                                                                                                                                                                                                                                                                                                                                   |
| [B37](batches/B37.md) | `nycu-lam-outstanding-science-scholarship`                                                                                                                                                                                                                                                                                                                                                                        |
| [B39](batches/B39.md) | `rhodes-scholarship`                                                                                                                                                                                                                                                                                                                                                                                              |
| [B40](batches/B40.md) | `shin-kong-steel-elite-scholarship`, `sinotech-foundation-masters-nycu`                                                                                                                                                                                                                                                                                                                                           |
| [B41](batches/B41.md) | `soka-makiguchi-graduate-scholarship`                                                                                                                                                                                                                                                                                                                                                                             |
| [B42](batches/B42.md) | `taiwan-teep`                                                                                                                                                                                                                                                                                                                                                                                                     |
| [B43](batches/B43.md) | `taylors-postgraduate-dba-special-bursary`                                                                                                                                                                                                                                                                                                                                                                        |
| [B45](batches/B45.md) | `twente-nl-scholarship`                                                                                                                                                                                                                                                                                                                                                                                           |
| [B46](batches/B46.md) | `utrecht-nl-scholarship`                                                                                                                                                                                                                                                                                                                                                                                          |
| [B47](batches/B47.md) | `vu-nl-scholarship`, `wageningen-nl-scholarship`                                                                                                                                                                                                                                                                                                                                                                  |
| [I01](batches/I01.md) | `nthu-micron-cosr`                                                                                                                                                                                                                                                                                                                                                                                                |

### Resolve original inventory holds and skips

The original inventory has 18 further hold rows with no allocated award ID: 15 award leads and three index leads. Use the exact source keys below until evidence supports allocation. These are separate from the 90 held proposed award IDs.

| Unallocated source key                                                           | Remaining decision                                                                                                                                    |
| -------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `cityuhk-hksar-government-scholarship-fund-belt-road-scholarship-kazakhsta-1766` | HKSAR Government Scholarship Fund - Belt & Road Scholarship (Kazakhstan); Check Kazakhstan category against designated Belt and Road before splitting |
| `cityuhk-institutional-research-tuition-scholarship-782`                         | Check SFA 782 against research tuition award                                                                                                          |
| `cityuhk-msc-artificial-intelligence-in-business-scholarships-1734`              | Check SFA 1734 against MScAIB performance award                                                                                                       |
| `cityuhk-msc-business-data-analytics-information-analytics-management-stre-1410` | MSc Business Data Analytics - Information Analytics Management Stream Scholarships; Check SFA 1410 against IAM admission and merit awards             |
| `cityuhk-the-department-of-management-entrance-scholarships-for-internatio-1697` | The Department of Management Entrance Scholarships for International Postgraduate Students; Compare SFA 1697 and management programme awards          |
| `cityuhk-the-department-of-management-entrance-scholarships-master-s-progr-1793` | The Department of Management Entrance Scholarships (Master’s Programmes); Compare SFA 1793 and management programme awards                            |
| `cityuhk-the-department-of-systems-engineering-entrance-scholarships-for-i-1655` | The Department of Systems Engineering Entrance Scholarships for International Postgraduate Students; Compare SFA 1655 against MSEM                    |
| `cityuhk-the-department-of-systems-engineering-entrance-scholarships-for-m-1654` | The Department of Systems Engineering Entrance Scholarships for Master's Programmes; Compare SFA 1654 against MSEM                                    |
| `hku-hksar-government-scholarship`                                               | Undergraduate HKU scope; possible Outstanding Performance overlap                                                                                     |
| `nthu-compatriot-foundation-agency-awards`                                       | Agency list; individual offers unclear                                                                                                                |
| `nthu-overseas-compatriot-freshmen`                                              | Funder unknown; NTHU listing only                                                                                                                     |
| `ntu-instep`                                                                     | Joint INSTEP terms; compare lpdp before separate ID                                                                                                   |
| `polyu-lms-hk-taught-postgraduate-admission-scholarships`                        | Compare local admission and general LMS awards                                                                                                        |
| `soka-humanities-international-scholarship`                                      | Humanities scope; check same Soka scheme                                                                                                              |
| `unist-uai-lab-funding`                                                          | No evidence of an independent lab award                                                                                                               |
| `scholarship-index`                                                              | MIx lab; separate award and English master’s route unclear                                                                                            |
| `scholarship-index`                                                              | Former Tokyo Human Resources Fund closed; preserve history apart from successor                                                                       |
| `scholarship-index`                                                              | UAI supplement; see lab hold                                                                                                                          |

The four original skip rows remain skips, not fabricated failures or missing transfers:

| Source key                       | Reason to skip                           |
| -------------------------------- | ---------------------------------------- |
| `finland-government-scholarship` | National portal denies master’s scheme   |
| `khazanah-asia-ancora`           | No public citation for this partnership  |
| `khazanah-global`                | No public citation for this scheme       |
| `scholarship-index`              | General professor support, not one award |

### Recheck findings for present IDs

The conflict table above names every record with a machine-readable conflict. The following IDs also need evidence before anyone relies on their full original-search match. See their YAML findings and owner reports for dates, assumptions and budget limits. Other present IDs retain their per-ID gaps in the 83 linked reports; this report does not repeat all amounts and check logs.

| IDs                                                                                                        | Future evidence task                                                                                                                                                        |
| ---------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `gks`, `keio-design-the-future-award`                                                                      | Confirm all admission/interview steps, actual housing, net costs, tuition coverage and signed post-study terms; for GKS confirm a new call rather than recurring 2026 terms |
| `erasmus-mundus`, `eiffel`, `stefan-banach-nawa`                                                           | Confirm the assessed placement/institution, award agreement, payment period, fees, tax and local housing/living budget; retain historical scope where applicable            |
| `australia-rtp`, `flinders-fiprs`, `dgist-iivs-research-assistantship`                                     | Confirm local research selection, language/field assumptions, application steps, award deductions and net support against same-period costs                                 |
| `cityuhk-postgraduate-studentship`, `clarendon`, `maeci-scholarship`, `malaysia-international-scholarship` | Obtain current same-route terms, complete study/application conditions and matching-period budgets; do not turn older terms into an open Round                              |
| `nthu-tse-scholarship`, `taiwan-moe`                                                                       | Confirm the selected Technology scope, actual maximum award/discount, funded months, fees and housing; retain no-named-course limits and Indonesia attendance restrictions  |
| `sparck-ai`, `invest-your-talent-italy`, `great-scholarships`, `vlir-uos-icp-connect`                      | Establish required legal residence independently of citizenship and application location; keep course, Route, interview and budget evidence separate                        |
| `jasso-honors`, `naist-international-scholar`, `kaist-global-presidential-scholarship`, `eth-esop`         | Resolve missing living support, course coverage, paid duration or complete local costs; tuition support alone is not Full Funding                                           |

## Verification receipt

All required final commands exit 0. No baseline allowance, skipped test, changed snapshot or original-search result-count assertion is needed. The incoming `Overlap Award` fixture changes Home’s UK count from 18 to 19; its existing fixture assertion now reflects that addition.

| Check                                                 | Result                                                                                                                        |
| ----------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `bun install --frozen-lockfile`                       | Exit 0; lockfile unchanged                                                                                                    |
| Installed Intent list                                 | Exit 0 after install; 26 local framework skills, none matches Catalog regression/report work; no replacement downloaded       |
| `bun run assets`                                      | Exit 0; full Catalog and references validate                                                                                  |
| `bun run test:build`, 900-second limit                | Exit 0; 156 passed, zero failed, 4,429 assertions                                                                             |
| `bun run typecheck`                                   | Exit 0; generated Wrangler output restored to its prior bytes after saving the generated copy outside the repo                |
| `bun run test:public --port 4880`, 1,800-second limit | Exit 0; 238 passed, zero failed; zero Worker external requests                                                                |
| Focused production regression                         | Exit 0; eight passed, zero Worker external requests                                                                           |
| Integration merge and diff checks                     | `git merge integration/scholarships-53`: already up to date; `git diff --check 0d29499..HEAD` and worktree diff check: exit 0 |

The first focused run failed on two incorrect text expectations: the EDISS Round label and a Newcastle caveat. Correcting only the assertions passed. After the integration merge, the full public run passed 237 tests and failed only Home’s stale UK fixture count. Updating that assertion passed the complete suite. This verification found no concrete production bug and makes no production edit. The initial YAML audit used a parser with different flow-URL handling; rerunning through the project’s installed YAML parser completed the audit.

This change contains only the persistent browser regression, the Home fixture-count correction and this requested final report. No push, tracker edit, PR edit, main-branch edit, publication, deployment, new importer or additional worker. Maintainer approval remains the release blocker.
