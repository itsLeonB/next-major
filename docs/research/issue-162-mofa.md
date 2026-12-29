---
meta:
  contentType: Reference
---

# Can MOFA Taiwan support an Indonesian master’s Study Option?

**Outcome on 2026-12-29: nationality assumed; mission application rules still pending.** The [maintainer’s follow-up decision](https://github.com/itsLeonB/next-major/issues/162#issuecomment-8183893573) permits an Indonesian nationality assumption from MOFA’s special-consideration clause and no explicit Indonesian exclusion. This does not prove an Indonesian Application Route or mission acceptance. Public searches did not establish local submission or attendance rules. The [mission-specific follow-up](issue-162-mofa-mission-followup.md) identifies TETO Jakarta but finds no applicable MOFA submission or interview procedure. Those gaps still exclude MOFA from both query checks, even with Likely Matches enabled. This is not an award-wide rejection.

## Scope and decision rules

This reference gives the implementer field-level evidence for [#162](https://github.com/itsLeonB/next-major/issues/162), under [#160](https://github.com/itsLeonB/next-major/issues/160). Its plan is to assess every shared criterion, preserve dated evidence, and state the remaining gaps. Use [the glossary](../../GLOSSARY.md) and [ADR 0005](../adr/0005-allow-conditional-and-qualitative-likely-matches.md).

Research date and new access date: **2026-12-29**. A source’s publication year is not its access date. New access confirms only the retrieved content, not an open Application Round. No deadlines or new Rounds follow from this note.

Read the existing `mofa-taiwan-scholarship` asset, transfer [A08](scholarship-transfer/batches/A08.md), Provider [P10](scholarship-transfer/batches/P10.md), and related course/Provider notes D03, D04, P14 and P15. Their saved evidence dates remain unchanged. The scholarship wiki received no changes. Only public sources informed this note.

MOFA means the Ministry of Foreign Affairs award. Ministry of Education (MOE), TaiwanICDF, university awards and INTENSE are separate awards. Their Indonesian access, benefits or duties cannot settle MOFA findings.

## Acceptance by criterion

| Criterion                            | Outcome and evidence                                                                                                                                                                   | Remaining limit                                                                                                                                                            |
| ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Master’s study                       | Supported at award level: E1 includes regular master’s degrees; E2 caps master’s support at two years                                                                                  | No individual admission or award follows                                                                                                                                   |
| English-taught Technology            | A named course lead now has direct evidence: E8 describes NTU Smart Medicine and Health Informatics as fully English-taught with AI/ML and ICT content; E9 lists it for master’s study | Do not attach the Engineering/EECS tuition figure to this International College course. Its applicable net fees and complete funded Study Option need their own assessment |
| Tuition, housing and ordinary living | E2, E5, E6 and E7 support the existing low-cost NTU dorm assumption for one four-month Engineering/EECS scenario                                                                       | Not guaranteed year-round coverage; no blanket tuition or housing waiver. High dorm and off-campus cases differ                                                            |
| Indonesian special consideration     | E1 permits non-allied-country consideration; E4 requires MOFA recognition or diplomatic relations                                                                                      | Assume MOFA considers Indonesian candidates under E1. No Indonesian acceptance procedure, quota or applicable mission terms found; acceptance remains discretionary        |
| Apply From Indonesia and attendance  | E3 assigns applications to the responsible home-country mission and lets missions set rules                                                                                            | No applicable Indonesian MOFA submission, interview location or attendance procedure found. Other missions’ rules do not transfer                                          |
| No required Prior Foreign Ties       | E3’s general eligibility does not require a foreign degree, citizenship or residence                                                                                                   | Indonesian special-consideration terms remain unknown; do not turn general silence into an Indonesian-route pass                                                           |
| No binding post-study departure      | Checked-silence assumption only: E1–E3 and the complete current blank agreement E10 state no express post-study duty to leave                                                          | Signed or mission-specific terms remain unknown. Return travel, farewell attendance and a permanent mailing address are not express departure duties                       |

The nationality finding is an approved inference, not a newly verified source fact. The evidence dates stay unchanged. Unknown mission attendance and route-specific prior-ties terms still block a complete Likely Match. This decision does not permit assumptions for those separate gaps.

## Exact evidence and source scope

Each entry gives the field, original URL, exact excerpt, access date and finding. All quoted English needs no translation. Excerpts retain source spelling. A statement about silence describes the full reviewed text, not a positive guarantee.

### E1: degree scope and special consideration

- **Fields:** `sharedFindings.degreeLevel`, `sharedFindings.nationality`, regular degree scope
- **Original URL:** [MOFA legal guidelines](https://law.mofa.gov.tw/EngLawContent.aspx?id=54&lan=E)
- **Access:** 2026-12-29; guidelines revised 2023-07-11
- **Exact excerpts:** “The Scholarship is, in principle, granted to students from countries that have diplomatic relations with Taiwan. However, special consideration may also be given to students from other countries.” “Degree programs: Recipients may apply for admission to any degree program leading to an undergraduate, master’s or doctoral degree, excluding in-service programs.”

These are affirmative evidence for master’s scope and discretionary consideration. They do not name Indonesia or require missions to accept every non-allied nationality. Keep that distinction visible.

### E2: stipend, costs, duration and deductions

- **Fields:** funding, duration, `studyOptions[].findings.fullFunding`
- **Original URL:** [MOFA legal guidelines, III–V and XV](https://law.mofa.gov.tw/EngLawContent.aspx?id=54&lan=E)
- **Access:** 2026-12-29
- **Exact excerpts:** “Scholarship recipients will be given a monthly stipend of NT$28,000 for the LEP and NT$33,000 for degree programs.” “Recipients are responsible for all expenses during their stay in Taiwan. MOFA will, in principle, not provide any other subsidies.” “Universities and colleges may offer Scholarship recipients reduced tuition and miscellaneous fees.” “Master’s program: two years maximum”. “If recipients are unable to arrive in Taiwan in the August of the first year of their study, the Scholarship becomes effective from the month of their arrival. However, the award period cannot be extended.” “Purchasing medical and student accident insurance policies for recipients before they join Taiwan’s National Health Insurance program. Insurance premiums should be deducted from the Scholarship stipends.”

Do not describe NT$33,000 as a net stipend after all deductions. A maximum two-year award does not promise 24 payments for every recipient. An unrestricted “full scholarship” inference would conflict with the express responsibility for costs and the scenario-specific shortfalls.

### E3: mission rules, documents and general eligibility

- **Fields:** `sharedFindings.attendance`, `sharedFindings.noPriorTies`, application method
- **Original URL:** [MOFA legal guidelines, VII–IX](https://law.mofa.gov.tw/EngLawContent.aspx?id=54&lan=E)
- **Access:** 2026-12-29
- **Exact excerpts:** “ROC embassies, consulates, representative offices and their branch offices (hereinafter “diplomatic missions”) should draw up their own general application rules based on these guidelines, as well as on circumstances in their localities, and accept applications accordingly.” “Applicants should submit the following documents to the ROC diplomatic mission responsible for their home country:”. “If applicants are unable to provide the above proof of English proficiency due to special circumstances, the diplomatic mission may assess their level of language proficiency through interviews or other tests.” “Other documents requested by diplomatic missions accepting the application.” “Recipients should submit a photocopy of the admission letter, as well as the signed Terms of Agreement for the Taiwan Scholarship Program, to the diplomatic mission accepting their applications”.
- **General eligibility excerpts:** “Is a high school graduate or above with an excellent academic record, of good moral character, and has no criminal record.” “Is not a national of the Republic of China (Taiwan).” “Is not an overseas compatriot student.” “Has never attended an educational institution in Taiwan at the same level of degree or LEP that he/she intends to apply for.” “Is not an exchange student through any cooperation agreement between a foreign university/college and an educational institute in Taiwan while receiving the Scholarship.” “Has not previously had a Scholarship revoked by an ROC government agency or other relevant institution.”

Eligibility excludes some prior Taiwan study; it does not require that history. Document authentication for an overseas qualification is conditional, not a requirement to hold an overseas qualification. No central clause proves remote attendance for an Indonesian route. The listed language interview is a possible assessment, not an established mandatory Indonesian interview.

### E4: official overview and official program-office mirror

- **Fields:** nationality, application location, source/version context
- **Original URLs:** [MOFA overview](https://en.mofa.gov.tw/cp.aspx?n=1325); [Taiwan Scholarship program office, MOFA section](https://taiwanscholarship.moe.gov.tw/web/pages.aspx?p=7)
- **Access:** 2026-12-29
- **Exact overview excerpt:** “The Scholarship is, in principle, granted to students from countries that have diplomatic relations with Taiwan. However, special consideration may also be given to students from other countries.”
- **Exact program-office excerpts:** “Countries that have diplomatic relations with Taiwan, or have been recognized as friendly relations with Taiwan by MOFA.” “All scholarship applications must be submitted to the local Taiwan Representative Office.” “MOFA Taiwan Scholarship Guidelines (EN)” followed by “(Updated on 2023.08.01)”. “MOFA Taiwan Scholarship Terms of Agreement”.

The program-office page hosts several awards. Only its MOFA column/section applies here. Its broader qualification description still does not identify Indonesia as recognized. Its linked MOE application-process page cannot supply MOFA-specific local steps.

### E5: NTU reduced fees and payment timing

- **Fields:** NTU-specific tuition reduction, stipend timing and performance conditions
- **Original URL:** [NTU scholarships, MOFA Taiwan Scholarship section](https://isss.ntu.edu.tw/finances/scholarships/)
- **Access:** 2026-12-29
- **Exact excerpts:** “The stipend will be remitted by the middle of each month.” “Any remaining fees the scholarship recipients must pay themselves.” “Reduced tuition fee (to the local Taiwanese student tuition rate)”. “Graduate /Undergraduate: NTD 33,000/month”. “If the recipient fails to pass the grade point standard for two consecutive semesters, the scholarship will be revoked.”

The page addresses existing award holders. It confirms NTU administration of MOFA benefits, not Indonesian eligibility or admission to a named course. Payment timing and performance conditions matter to cash flow and renewal.

### E6: NTU Engineering/EECS fee basis

- **Fields:** tuition for `ntu-low-cost-dorm-masters` and `ntu-low-off-campus-masters`
- **Original URL:** [NTU 2026/27 graduate tuition PDF](<https://www.aca.ntu.edu.tw/WebUPD/acaEN/SecretariatService/%E5%AD%B8%E7%94%9F%E7%B9%B3%E8%B2%BB%E6%A8%99%E6%BA%96%E4%B8%80%E8%A6%BD%E8%A1%A8-Eng(OK)_02%E7%A2%A9%E5%8D%9A%E7%8F%AD.pdf>)
- **Access:** 2026-12-29; two-page table, 2026/27 academic year
- **Exact table labels/values:** “Graduate Programs (per semester)”; “(excluding In-Service Master’s Programs & GMBA)”; “Tuition & Fees (including basic credit fees)”; “30,360”. The recipient row includes “and MOFA Taiwan Scholarship recipients”. The relevant column names Engineering, Electrical Engineering & Computer Science, and Graduate School of Advanced Technology.
- **Exact additional-fee excerpt:** “Credit fees will be charged additionally for those taking courses in the Teacher’s Education program, language practicums, or the Biotechnology program.”

Use NT$30,360 once for the combined tuition/fees figure in that column. Do not halve the already reduced amount. The same table has separate International College columns; E8 is not an Engineering/EECS course merely because it teaches AI. These excerpts are table cells, not a reconstructed continuous sentence.

### E7: NTU living costs and distinct cost scenarios

- **Fields:** housing, ordinary living, books and National Health Insurance
- **Original URL:** [NTU cost of living](https://isss.ntu.edu.tw/finances/cost-of-living/)
- **Access:** 2026-12-29; page gives no publication year
- **Exact excerpts:** “Estimated cost of living per semester (based on 4 months) in Taipei”; “Books”; “TWD 5,000 – 8,000”; “Prince House: TWD 22,480 – 42,280”; “Guo Qing Dorm: TWD 11,900 – 12,900”; “General Dorms: TWD 7,900 – 12,900”; “Off-campus:”; “TWD 48,000 – 72,000”; “National Health Insurance (applies only to degree students): TWD 4,956”; “Living expenses”; “TWD 48,000 – 72,000”.

The following calculations compare four stipends, NT$132,000, with that same four-month estimate and E6 tuition. Housing appears once.

| Engineering/EECS scenario                 | Tuition/fees | Housing | Living excluding housing | Books |   NHI |   Total | Result                                              |
| ----------------------------------------- | -----------: | ------: | -----------------------: | ----: | ----: | ------: | --------------------------------------------------- |
| Lowest published general dorm case        |       30,360 |   7,900 |                   48,000 | 5,000 | 4,956 |  96,216 | NT$35,784 margin before omitted costs; assumed only |
| Highest published dorm case, Prince House |       30,360 |  42,280 |                   72,000 | 8,000 | 4,956 | 157,596 | NT$25,596 shortfall in this scenario                |
| Lowest published off-campus case          |       30,360 |  48,000 |                   48,000 | 5,000 | 4,956 | 136,316 | NT$4,316 shortfall in this scenario                 |

**Assumptions:** dorm access, four paid months and the selected low spending levels. **Unchecked:** summer coverage, deposits, initial insurance deductions, taxes, extra course fees and start-up cash. No tax exemption or guaranteed bed follows. Keep the existing affordable dorm option distinct from higher-cost options. This calculation is not evidence of year-round Full Funding or a complete funded English course.

### E8: named English Technology course lead

- **Fields:** teaching language, Technology scope and master’s level; not a linked funding pass
- **Original URL:** [NTU Smart Medicine and Health Informatics overview](https://smartmhi.ntu.edu.tw/about/overview)
- **Access:** 2026-12-29
- **Exact excerpts:** “A 2-year, fully English-taught, and interdisciplinary program focused on personalized and smart medicine, artificial intelligence and machine learning, and biomedical signals and processing.” “the Master's Program in Smart Medicine and Health Informatics at National Taiwan University combines Information and Communications Technology and biomedical health sciences”.

The curriculum supports Technology scope through AI/ML and ICT, not through a management-course label. E1 permits regular master’s degrees and E5 confirms NTU’s general MOFA administration. Neither assigns the Engineering/EECS fee to this International College course. Do not add E8 language to the existing Engineering/EECS funding example. No proposal relies on an INTENSE/NVIDIA award or its separate employment terms.

### E9: official English-course reference and its warning

- **Fields:** named-course reference, evidence limits
- **Original URL:** [Program-office English-course reference PDF](https://drive.google.com/file/d/1N0adFppX-GM1W5_nDkvoTffT8vACiqG0/view?usp=sharing)
- **Access:** 2026-12-29 through the same file’s public download endpoint after viewer extraction failed
- **Exact excerpts:** “List of Universities/Colleges Providing Degree Programs Taught in English”; “(for Taiwan Scholarship Recipients)”; “2026 academic year”; “NOTE: This list is compiled from universities. Please refer to each university's admission guidelines for final details. For inquiries, please contact the institutions directly.” Row 216: “Master's Program in Smart Medicine and Health Informatics”; “Master's”.

The current public file has a 2026 academic-year heading. Do not claim an April document date from this new check. The old 2026-12-03 record’s April description stays a historical description. This list is not an exclusive MOFA eligibility roster or an Indonesian award confirmation.

### E10: current blank agreement and departure assessment

- **Fields:** `sharedFindings.noDeparture`, extra-cost responsibility, agreement limits
- **Original URL:** [MOFA Terms of Agreement currently linked by the program office](https://drive.google.com/file/d/1UYYSpYt4aOGG8Al1ZyyJaoxXtVSlq_pC/view?usp=sharing)
- **Access:** 2026-12-29 through the same file’s public download endpoint; full one-page bilingual text reviewed
- **Exact excerpts:** “Terms of Agreement for The MOFA Taiwan Scholarship Program”. “If I have expenses that exceed the amount of the scholarship stipend, I will be held fully responsible for those expenses.” “Upon completion of my study program in Taiwan, I will submit a school report and my permanent residence mailing address to the institution at which I was enrolled in Taiwan and to the representative office in my home country.” “I understand that I am required to comply with the policy of the government of the Republic of China regarding scholarship students, and am required to participate in all official activities related to the scholarship, such as the Recipients’ Orientation and the Farewell Party.” “This written promise is in both Chinese and English and should any conflict arise, the Chinese text will prevail.”
- **Chinese post-study clause:** “在臺學業完成後，本人須提出在學成績單與本人之永久通訊地址等資料予本人就讀之大學校院及所屬國家境內之中華民國駐外機構”. **Translation:** After completing studies in Taiwan, I must submit my academic transcript and permanent mailing address to my university/college and the ROC mission in my country.

The full blank agreement has no express post-study departure duty. Its mailing-address clause does not require moving to that address. E2’s return tickets and E3’s pre-arrival procedures do not create that duty either. Use only a checked-silence assumption, subject to signed/local terms. This finding makes no immigration or work-rights claim.

**Separate terms discrepancy:** E3’s Chinese-program requirement says “TOCFL ... Level 2 or above”; this agreement says “TOCFL) Level 3 (or above)” for students outside all-English study. Do not merge these into one verified language threshold. This discrepancy does not prove a departure obligation and does not justify a general eligibility pass.

## Existing higher-cost MBA evidence stays separate

These are saved 2026-12-03 findings from A08 and the asset, **not newly verified facts**. Their source dates must not change because this note exists.

| Saved scope                   | Original source                                                              | Retained finding and limit                                                                                                                                                                                           |
| ----------------------------- | ---------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| NCCU standard IMBA, 24 months | [NCCU tuition and fees](https://imba.nccu.edu.tw/en/Admissions/Tuition&Fees) | Saved items sum to NT$1,206,100; the source printed NT$1,216,100. Both exceed 24 stipends of NT$792,000. Retain the unresolved total discrepancy and standard-fee scope. Not an award-wide rejection                 |
| NTU standard GMBA, 24 months  | [NTU GMBA details](https://gmba.ntu.edu.tw/en/facts_figures/program_details) | Saved NT$550,000 tuition plus NT$25,000/month combined housing/meals yields NT$1,150,000. Net MOFA tuition and the housing/living split remain unknown. Keep funding unknown with a scoped standard-budget shortfall |

No new claim here relies on these pages’ current content. Reopen their exact source excerpts before proposing any change to these findings. An MBA does not establish Technology scope, and E6 expressly excludes GMBA.

## Bounded searches, failed access and stop reasons

The searches below cover the outstanding access/attendance/ties gaps across funder, institutions, official mirrors and secondary sources. Course and funding checks use separate direct sources above. Each query requested at most three results. Search results are discovery evidence unless a successful full fetch or PDF extraction is stated.

### Funder and responsible mission

| Query or direct attempt                                     | Relevant results checked                                                                                                                                                                                                             | Result and stop reason                                                                                                                                                                                                                                                                                                                                                                           |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `site.mofa.gov.tw "Taiwan Scholarship" "Indonesia" "MOFA"`  | [Jakarta 2025 notice](https://www.roc-taiwan.org/id/post/9353.html), [Jakarta study information](https://web.roc-taiwan.org:3000/id_en/post/215.html), [TAFS MOFA entry](https://tafs.mofa.gov.tw/SchDetailed.aspx?ItemId=15&loc=en) | Notice’s exact title is “MoE Taiwan Scholarship dan Huayu Enrichment Scholarship Tahun 2025”, meaning “MOE Taiwan Scholarship and Huayu Enrichment Scholarship for 2025”. Full fetch confirms another award. Study-information excerpt says “Representing the Ministry of Education”; generic Taiwan scholarships are not MOFA acceptance. TAFS result repeats discretion, not Indonesian access |
| `"MOFA Taiwan Scholarship" "Indonesia" site:roc-taiwan.org` | [Jakarta ICDF 2026 briefing](https://roc-taiwan.org/id_id/post/4617.html), [2017 departure seminar](https://www.roc-taiwan.org/id_id/post/901.html), same 2025 MOE notice                                                            | Results concern ICDF, MOE, Huayu or MOST. No MOFA Indonesian route. These cannot prove a MOFA duty or permission                                                                                                                                                                                                                                                                                 |
| Direct legal guidelines and MOFA overview                   | E1–E4                                                                                                                                                                                                                                | Successful full retrieval establishes discretion and local rule-making only. Stop without inventing a local procedure                                                                                                                                                                                                                                                                            |

TAFS’s direct fetch failed with `getaddrinfo ENOTFOUND tafs.mofa.gov.tw`. Its indexed result says “Edited Date：6/16/2022” and “NT$30,000 for degree programs.” Do not use this stale indexed amount over the retrieved 2023 rules’ NT$33,000. The legal guidelines and MOFA overview are the successful alternatives.

### Institutions and named courses

| Query                                                                 | Up to three results                                                                                                                                                                                                                                                                                                                                               | Result and stop reason                                                                                                                                                                                   |
| --------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `site.ntu.edu.tw "MOFA" "English" "Engineering" scholarship`          | NTU scholarships E5; [2022 Belizean recipient account](https://oia.ntu.edu.tw/en/oiavision/oiacolumn/student_anwarwade); [NTU chemical engineering international students](https://che.ntu.edu.tw/che/enche/internationalstudents.html)                                                                                                                           | E5 gives benefits. A Belizean undergraduate account does not establish an Indonesian master’s route. Generic Taiwan Scholarship instructions do not resolve MOFA local rules                             |
| `"MOFA" "Taiwan Scholarship" "Indonesia" site:ac.id`                  | [2019 NCU IESD brochure mirrored by ITS](https://www.its.ac.id/international/wp-content/uploads/sites/66/2019/12/IDES-2019brochure.pdf); [Brawijaya 2026 notice](https://io.ub.ac.id/taiwan-scholarship-2026-opportunity-to-study-in-taiwan-s1-s2-s3-mandarin-program/); [2013 ASEAN Studies paper](https://journal.binus.ac.id/index.php/jas/article/view/69/67) | Brochure separately lists MOFA and reports Indonesian students, but does not assign them MOFA funding. Brawijaya identifies MOE. Historical aggregate scholarship discussion is not a present MOFA route |
| `site.ntu.edu.tw "English-taught" "Master" "Artificial Intelligence"` | E8 overview; [NTU course directory](https://scholars.lib.ntu.edu.tw/entities/orgunit/6925d83b-0b7a-48f5-a70a-6cab32bc1652); Smart MHI INTENSE announcement                                                                                                                                                                                                        | E8 settles an English Technology course lead. Separate INTENSE benefits/duties cannot settle MOFA eligibility or funding. Stop without joining unrelated awards or fee columns                           |

### Official mirrors and archived versions

| Query or direct attempt                                                           | Relevant results checked                                                                                                                                                                                      | Result and stop reason                                                                                                                                                                                                                         |
| --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `"MOFA Taiwan Scholarship" Indonesia eligibility special consideration interview` | TAFS; program-office E4; [2019 legal PDF](https://law.mofa.gov.tw/EngLawContent.aspx?id=44&lan=E&media=downloadPDF)                                                                                           | E4 is a successful official mirror and links applicable guidelines/agreement. Older legal version does not prove Indonesian access                                                                                                             |
| `"MOFA Taiwan Scholarship" "Indonesia" "guidelines" archive`                      | [Chinese MOFA overview](https://www.mofa.gov.tw/cp.aspx?n=72); [StudyQA](https://studyqa.com/scholarships/view/859); [official English-law version list](https://law.mofa.gov.tw/EngLawList.aspx?id=GL000115) | Chinese overview restates general benefits. Official version list identifies 2023 and 2019 versions, not an Indonesian route. StudyQA’s nationality list and obsolete amounts cannot override current primary terms                            |
| Current program-office linked documents                                           | E9 and E10                                                                                                                                                                                                    | Google viewers failed extraction as JavaScript-rendered. Download endpoints succeeded through `curl` plus `pdftotext -layout`. Full agreement checked; relevant English-course row checked. Stop: neither supplies Indonesian local acceptance |

The currently linked agreement file ID differs from the asset’s saved `1pG75ZEhHMnSuqH2PDJZXCfmE_x37m6z-` file. Record E10 as a new source, not a fresh verification of the old file. No claim that the two files are identical follows.

### Secondary checks and rejected claims

| Query                                                                                                                 | Up to three results                                                                                                                                                                                                                                                                                                       | Result and stop reason                                                                                                                                                                                                                                                                           |
| --------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `"MOFA Taiwan Scholarship" "Indonesia" -site:mofa.gov.tw -site:roc-taiwan.org -site:facebook.com -site:instagram.com` | [Surabaya TEC scholarship index](https://idtec.asia.edu.tw/en/Live&StudyinTaiwan03/Scholarship02); [StudyGo mentoring page](https://www.studygo.id/bimbingan-beasiswa-ministry-of-foreign-affairs-taiwan-scholarship/); [TEC Indonesia scholarship index](http://oiep.thu.edu.tw/tecid/page12/super_pages.php?ID=page500) | TEC listings name several awards but do not establish Indonesian MOFA acceptance. Surabaya full fetch failed DNS; search excerpt only. The other TEC page fetched successfully and describes the broad TAFS awards. StudyGo is commercial mentoring, not applicable official acceptance evidence |
| `"MOFA Taiwan Scholarship" "Indonesia" "interview" university -site:studygo.id`                                       | [Dofmar](https://dofmar.com/taiwan-scholarship-for-indonesian-students/); [TMU 2024 MOFA-track admission PDF](https://oge.tmu.edu.tw/wp-content/uploads/2024/04/TMU-Master-and-PhD-Programs-Admissions-Guidelines-for-International-Students-Fall-2024-MOFA-v2.pdf); current legal guidelines E1                          | Dofmar asserts “paper/online via TETO Indonesia for MOFA/MOE” without applicable route terms; reject. TMU’s historical course interview process does not establish Indonesian mission acceptance or NTU attendance. Current law defers local rules                                               |

No sufficiently reliable secondary result supplied the missing Indonesian route. The search checked university mirrors and a journal as stronger alternatives; none ties Indonesian nationality to this MOFA award. A general course population or award directory is not that link.

StudyGo’s exact indexed claim is “Beasiswa Taiwan bisa diakses oleh individu dari segala negara asal sepanjang dokumen lengkap.” Translation: “The Taiwan scholarship is accessible to individuals from every country of origin provided their documents are complete.” Access date for this indexed excerpt: 2026-12-29. Reject its use for nationality: it removes MOFA’s discretionary restriction and supplies no applicable mission decision. Likewise, StudyQA’s “Tuition: Full coverage” conflicts with its own quoted responsibility for costs and primary E2. These are rejected claims, not two equally supported official positions.

## Catalog scope

Retain Provider `taiwan-mofa`, Opportunity `mofa-taiwan-scholarship`, existing Study Option IDs and historical evidence. No new Provider or Round is needed. Record nationality as assumed only if MOFA grants special consideration to Indonesian candidates. Do not add a route, deadline or funded-course relationship.

Both original-query and stricter-query tests retain exclusion because Apply From/attendance and route-specific ties remain unknown, even after nationality becomes assumed. Opting into Likely Matches must not bypass these gaps. Keep the scoped low-cost dorm assumption and explicit higher-cost failures; do not turn the whole award into a funding failure.

E1–E7 and E10 support field-level source updates only for the facts checked. E8–E9 establish a course lead, not a complete proposal with assessed net fees and Indonesian access. Existing Engineering/EECS language stays unknown.

**Precise remaining evidence:** applicable MOFA/TETO local submission/interview rules and any added eligibility or signed terms. An official decision accepting Indonesian candidates would also replace the nationality assumption with evidence of actual acceptance. If that evidence appears, assess the same course’s tuition, housing and ordinary living costs without borrowing the Engineering/EECS budget.

Research stops because the bounded public checks leave that named gap. It does not establish an award-wide refusal.
