# Review the one-time scholarship transfer

Start with the five sample records below. This [#60](https://github.com/itsLeonB/next-major/issues/60) inventory proposes work for [#53](https://github.com/itsLeonB/next-major/issues/53). It does not change the Catalog or confirm eligibility.

| Snapshot                     | Revision                                                           | Scope                                                                                             |
| ---------------------------- | ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------- |
| NextMajor                    | `589f2079e445c6e2f6e94772aeb9faaaef3850dbd8b7c79ff622860692d02109` | 404 Providers, 36 Scholarship Opportunities, one Admission Opportunity, no Degree Program records |
| masters-scholarship-research | `280338c61bce0c9d8288118bc2f52ef1996b10c5`                         | Shared wiki and screening rules; criteria blob `1a2ccb89a13bdb56d7c29c51cdb740646e1fa380`         |

Both snapshots were accessible. The 259 distinct public URLs come from saved references, not live checks. Source captures and archived drafts support the wiki; they do not count as additional offers. The inventory excludes two private pages and 16 institution comparison tables. It includes no private assessments.

## Reconcile the sources

[Inventory](inventory.csv) uses `source` as a citation key, not a path or a proposed ID. Filter by `kind` and `action`. Read space-separated values as separate references.

| Source     |   Pages | Inventory rows | Decision                                                                   |
| ---------- | ------: | -------------: | -------------------------------------------------------------------------- |
| Award      |     301 |            302 | 254 additions, 21 updates, 9 scope rows, 15 holds, 3 skips                 |
| Index      |       1 |              9 | 3 standalone additions, 2 scope rows, 3 holds, 1 skip                      |
| Program    |      26 |             26 | 26 additions; `reviewAwards` identifies possible links, not eligibility    |
| University |      18 |             18 | 11 reuses and 7 additions already counted in the Provider register         |
| List       |      22 |             22 | 15 field or course lists and 7 institution lists; supporting evidence only |
| **Total**  | **368** |        **377** | One extra Fulbright row and eight extra index rows                         |

- The 301 awards include 39 main entries and all 262 negative or incomplete screenings. A research stop is not an award-wide failure. Keep supported restrictions; leave unchecked criteria unknown.
- `scope` and `support` point to another row's ID and batch. Eight local Belt and Road research entries share one funding scheme. HKU Talent Development and PKU Type B also belong with their parent awards. Keep local evidence separate.
- The Indonesian Fulbright page covers two AMINEF applications. Update `fulbright-masters` and `fulbright-phd` separately. Neither covers the Taiwan or CityUHK awards.
- `hold` means identity or evidence needs review before allocating an ID. `skip` means no distinct supported proposal. Finland's portal denies the scheme. Khazanah Global and Ancora lack public citations; only those two rows have blank evidence. General professor support identifies no single award.
- The index separates standalone awards from possible combinations. Do not add funding across awards. Keep the closed Tokyo predecessor apart from its successor.

## Count each target once

[Provider register](providers.csv) owns all 151 organization decisions. `University` is a Provider subtype. The register includes 62 reuses (46 Universities), 87 candidate additions (26 Universities) and two holds. Its citation points to an identity lead, not necessarily the organization's own website.

| Target                         |     Add | Update | Existing, read only |
| ------------------------------ | ------: | -----: | ------------------: |
| Provider, including University |      87 |      0 |                  62 |
| Degree Program                 |      26 |      0 |                   0 |
| Scholarship Opportunity        |     257 |     21 |                   0 |
| Admission Opportunity          |       0 |      0 |                   1 |
| **Total**                      | **370** | **21** |              **63** |

The 278 scholarship targets plus 113 shared additions give **391 proposed records**. Count `add` and `update` in the register and in non-University inventory rows only. An update reserves the existing ID for evidence review; it does not require a field change. Preserve all other IDs, prior values and Plan references. Clarendon can use `oxford-graduate` without changing admissions.

Check organization, country, administrator, degree, application process and period before accepting a match. `providers` names sponsors, administrators or hosts to check, not a primary Provider assignment. Confirm the role and official website before adding a Provider. A listing alone cannot establish the sponsor. Hold dependent changes if the evidence falls short.

- Singapore's Nanyang uses `ntu-university`. Taiwan's National Taiwan University uses `uni-national-taiwan-university-ntu`. National Tsing Hua uses `uni-ror-00zdnkx70`, not Beijing's Tsinghua.
- Keep the joint ETH–EPFL degree once. PKU Beijing and Shenzhen have different schools and locations. Do not copy scholarship terms between campuses.
- Check independent selection before splitting Danish and NL offers, Nanyang MBA categories or CityUHK listings. An SFA number identifies a listing, not necessarily an independent award. Compare the held overlaps in `scope` first. Check INSTEP against `lpdp` before assigning a separate ID.
- Do not turn directory rows into records. The Erasmus catalogue includes unfunded courses. Taiwan's January and April lists use different numbering. Use the course and institution together, not a row number.

## Assign the 86 batches

Each batch fits one worker. Read only its rows, linked evidence and prerequisites. Look up each `providers` ID in the register. Find relevant Program rows by exact token in `reviewAwards`. The award owner owns links, scoped terms and any supported Rounds. Never edit another batch's shared records.

1. **Sample:** `SD` creates KAIST Data Science once. `SA` then checks the 2026 GKS link, a separate graduate KGPS offer and disputed DAAD All Disciplines access. Do not infer KGPS coverage or change `kaist-undergraduate`. `SB` checks ADB–JSP's two-year return and work rule. All sample Providers already exist. Review the sample before expanding.
2. **Providers:** `P01`–`P18` own 87 additions, at most five each. Reused IDs require no write. Never allocate a second ID to resolve a missing prerequisite.
3. **Degree Programs:** `D01`–`D05` own the other 25 degrees, five each. Wait for their University rows. Do not require a scholarship link to create a supported course.
4. **Awards:** `A01`–`A12` own 36 detailed records, three each. `B01`–`B47` own 235 shorter records, at most five except `B23` with both Fulbright levels (six). `I01` owns three index additions. Wait for the applicable Provider and Degree Program batches. Read `scope` and `support` rows with the same ID; do not process whole directories as separate assignments.

## Review evidence before transfer

Use the latest reliable terms for the same period and Route. Prefer official terms over institutional guidance, then secondary sources of equal scope. Reassess old findings against the pinned criteria. A newer omission does not cancel an earlier amount. Never infer an open Round or recurrence.

Keep both claims and the previous value when sources disagree. In particular, check DAAD's Indonesian access, HKBU FinTech scope and dates, Gates course exclusions, Monash deadlines and NTHU duration. Do not use disputed facts for matches.

Compare one award with tuition, housing and living costs for the same place and period. Count rent once. A waiver, maximum stipend or low-rent estimate cannot guarantee Full Funding. Record gaps in fees, taxes and duration. Do not infer departure from airfare or unrestricted application from missing rules.
