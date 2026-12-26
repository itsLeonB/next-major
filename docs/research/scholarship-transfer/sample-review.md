# Review the five scholarship transfer targets

**Maintainer review pending.** Check the evidence under [ADR 0003](../../adr/0003-catalog-management.md) before merge or publication. Do not expand the transfer yet.

[Issue #61](https://github.com/itsLeonB/next-major/issues/61) covers only [inventory](inventory.csv) batches SD, SA and SB, including both support rows. The [snapshot and screening rules](README.md) use revision `280338c61bce0c9d8288118bc2f52ef1996b10c5`. Dates below refer to saved evidence, not live checks.

## Compare the proposal

Run `bun run catalog:review d03d5b1 eb74466 <output-directory>` for the field changes, validation and raw diff. Both Catalog revisions passed. Repeat with the proposed head if the Catalog changes.

| Batch and target | Decision and public evidence |
| --- | --- |
| SD · `kaist-msc-data-science` | Add one Degree Program at `uni-kaist`. [KAIST](https://ise.kaist.ac.kr/gsds-masters) requires research credits and a thesis. [KAIST workbook, row 21](https://www.studyinkorea.go.kr/cmm/fms/FileDown.do?atchFileId=FILE_000000000532934&fileSn=4) lists the English-taught master’s in Daejeon. |
| SA · `gks` | Update the existing `niied` award. Add only `graduate-2026` from the [20 February revision](https://www.studyinkorea.go.kr/ko/plan/gksNoticeRead.do?bbsId=BBSMSTR_000000000461&nttId=4420). The general university list places KAIST in Type A. The workbook establishes the course. Keep the Indonesian embassy dates and quota separate from direct university applications. |
| SA · `kaist-global-presidential-scholarship` | Add the [graduate award](https://admission.kaist.ac.kr/intl-graduate/FinancialSupport/Scholarship/KAISTScholarship/) at `uni-kaist`. Selecting KAIST Scholarship triggers consideration, not selection. Exclude GDI-GTIP. The [graduate directory](https://admission.kaist.ac.kr/intl-graduate/Discover/ExplorePrograms) does not prove course coverage. Leave `kaist-undergraduate` unchanged. |
| SA · `daad-all-disciplines` | Add a separate `daad` award. The [2027 call](https://www2.daad.de/deutschland/stipendium/datenbank/en/21148-scholarship-database/?origin=5&status=3&detail=50026200) lists EUR 992 monthly and EUR 460 annually, not tuition. Do not import eligibility from STEM or EPOS. |
| SB · `adb-jsp` | Update the `asian-development-bank` award. The [FAQ](https://www.adb.org/work-with-us/careers/japan-scholarship-program/faq) requires return and at least two years of work at home. Record a failed departure criterion, not a discontinued award. Keep other findings unknown. |

The two lists support these decisions. Neither creates another entity. Reuse all four [Providers](providers.csv), including one University. Add four files including the Round, update two and remove none. No identity changes, new admissions or Plan changes. All 14 Catalog URLs come from the sample or existing records.

[Browser checks](../../../tests/scholarship-transfer.spec.ts) cover the search, the disputed offer and the return rule. [Build checks](../../../tests/build/static-catalog.test.ts) verify course links and findings. The calendar migration test now removes only the Rounds it rebuilds. Removing every Round broke the reference to `graduate-2026`.

## Check the limits before the next batch

1. **GKS, 16 November 2026.** Search for the English research master’s in Data Science in South Korea. Require Full Funding, no prior foreign ties and no departure. Only opt-in Likely Matches include the 2026 embassy option. The FAQ permits residence abroad, but applicants abroad must check interview arrangements. Do not extend the result to another location or intake.
2. **Budget.** [KAIST](https://admission.kaist.ac.kr/intl-graduate/FinancialSupport/Scholarship/GKS) states full tuition without naming a cohort. NIIED caps its contribution at KRW 5 million. Confirm who pays the excess. For a language-year exemption, compare half the KRW 16.56 million annual allowance with [six months on campus, page 20](https://mo.kaist.ac.kr/wp-content/uploads/2026/02/GT-TEP-Essentials-of-Application-Guide-International-Graduate-2026-Fall.pdf). KRW 700,000 rent plus 4,650,000 other costs includes insurance once. The estimate assumes full coverage of KRW 9,559,000 tuition, a dorm place and no extra fees or taxes. It does not cover a separate language year.
3. **Departure.** Check the signed terms against [Article 17](https://www.konkuk.ac.kr/bbs/ciss/1485/1207770/download.do). The Korean text addresses intended return. The English text describes departure reporting more broadly. The airfare rule addresses graduates who stay. Treat no mandatory departure as an assumption, not permission to work.
4. **DAAD, 15 December 2026.** [ISIC](https://www.isic.co.id/beasiswa/daad-study-scholarships-all-academic-fields-2027) includes Indonesia. [JadiBeasiswa](https://jadibeasiswa.id/beasiswa-daad/) reports exclusion. Neither is official. A generic call or omission cannot resolve this. Keep both claims in the nationality finding, outside both match tiers. Obtain country-specific terms before adding an Indonesian Round or deadline. The review tool reports zero record conflicts. Check individual findings too.
5. **Skipped inferences.** Do not turn the [KAIST admissions timeline](https://admission.kaist.ac.kr/intl-graduate/Admission/YearlyTimelines) into a KGPS Round. Check the intake, paid months and housing before claiming Full Funding. No sample update disputes a prior Catalog value or replaces an amount omitted by a newer source. Keep earlier values in such cases and exclude unresolved disagreements from matching.
