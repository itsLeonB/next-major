---
meta:
  contentType: Reference
---

# What MOFA application rules can an Indonesian student use?

**Outcome on 2026-12-29: the Indonesian mission is identifiable, but its applicable MOFA application rules remain unavailable.** The Taipei Economic and Trade Office (TETO), Jakarta, is the relevant national mission. This does not establish that it accepts Indonesian candidates for the Ministry of Foreign Affairs (MOFA) Taiwan Scholarship. Neither attendance nor `noPriorTies` can change to a pass from this follow-up.

## Scope and decision

This reference checks local submission, interviews, special consideration and Prior Foreign Ties for [issue #162](https://github.com/itsLeonB/next-major/issues/162) and [PR #174](https://github.com/itsLeonB/next-major/pull/174). Its evidence plan is to check four source groups, follow relevant terms, and state any remaining gap. Read it with the [earlier MOFA research](issue-162-mofa.md), [glossary](../../GLOSSARY.md) and [ADR 0005](../adr/0005-allow-conditional-and-qualitative-likely-matches.md).

All new accesses below occurred on **2026-12-29**. Publication years and retrieval modes appear separately. A current retrieval does not prove a current Application Round.

| Field                        | Result                   | Evidence and limit                                                                                                                                                 |
| ---------------------------- | ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Responsible national mission | TETO Jakarta identified  | E1 identifies the office in Indonesia; E2 assigns applications to the responsible home-country mission. No MOFA-specific Jakarta/Surabaya allocation found         |
| `sharedFindings.nationality` | Keep approved assumption | E2 permits special consideration. No Indonesian procedure, nomination permission, quota or acceptance decision found                                               |
| `sharedFindings.attendance`  | Keep unknown             | E2 allows local rules and possible language assessments. No applicable Indonesian initial submission channel, interview format/location or required presence found |
| `sharedFindings.noPriorTies` | Keep unknown             | E2’s central eligibility requires no prior foreign degree or residence. Unknown Indonesian special-consideration terms prevent a route-specific pass               |
| Other findings and matches   | No change supported      | No new course, funding or departure assessment. MOFA remains pending, not an award-wide failure or a complete Likely Match                                         |

The [maintainer decision](https://github.com/itsLeonB/next-major/issues/162#issuecomment-8183893573) permits only the nationality assumption. It does not authorize assumed attendance, local acceptance, prior-ties or course findings. This research supports no promised increase in results.

## Exact evidence

The entries below separate central rules, local evidence for other awards and unsupported secondary claims. English excerpts need no translation. Quotations retain source spelling.

### E1: identify the mission, not an accepted MOFA route

- **Fields:** responsible mission; source scope
- **Original URLs:** [TETO Jakarta home page](https://www.roc-taiwan.org/id_en/index.html); [Jakarta study information](https://www.roc-taiwan.org/id_en/post/215.html)
- **Retrieval/year:** full readable HTML retrieval; pages do not state an applicable MOFA round year
- **Exact excerpts:** “Taipei Economic and Trade Office, Jakarta, Indonesia 駐印尼台北經濟貿易代表處”; “Representing the Ministry of Education, Republic of China (Taiwan), the Education Liaison of the Taipei Economic and Trade Office (TETO) aims to promote the academic and educational relationships between Taiwan and Indonesia.”
- **Translation of office name:** Taipei Economic and Trade Office in Indonesia

The Education Liaison represents the Ministry of Education (MOE). Its phrase “Administering Taiwan scholarships to Indonesian students” cannot establish MOFA acceptance. The [existing alternate host](https://web.roc-taiwan.org:3000/id_en/post/215.html) also retrieved successfully and gives the same MOE scope.

### E2: central MOFA rules leave local procedures open

- **Fields:** nationality; attendance; `noPriorTies`; submission and selection
- **Original URLs:** [English legal guidelines](https://law.mofa.gov.tw/EngLawContent.aspx?id=54&lan=E); [Chinese legal text](https://law.mofa.gov.tw/EngLawContent.aspx?id=54&lan=C)
- **Retrieval/year:** full readable HTML retrieval in both languages; revision 2023-07-11

| Provision                      | Exact excerpt                                                                                                                                                                                                                                                                        | Supported reading                                                                                    |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------- |
| II: discretion                 | “However, special consideration may also be given to students from other countries.”                                                                                                                                                                                                 | Permits exceptions; supplies no Indonesian procedure or right to consideration                       |
| VIII.1: local rules            | “ROC embassies, consulates, representative offices and their branch offices (hereinafter “diplomatic missions”) should draw up their own general application rules based on these guidelines, as well as on circumstances in their localities, and accept applications accordingly.” | Central rules do not settle local logistics                                                          |
| VIII.4: destination            | “Applicants should submit the following documents to the ROC diplomatic mission responsible for their home country:”                                                                                                                                                                 | Identifies the receiving authority, not mail, email, online or in-person delivery                    |
| VIII.4(7): language assessment | “If applicants are unable to provide the above proof of English proficiency due to special circumstances, the diplomatic mission may assess their level of language proficiency through interviews or other tests.”                                                                  | A possible assessment, not a mandatory Indonesian selection interview or remote-interview permission |
| VIII.4(8): extra documents     | “Other documents requested by diplomatic missions accepting the application.”                                                                                                                                                                                                        | Additional local terms remain possible                                                               |
| IX.1 and IX.4: decision        | “Diplomatic missions should examine the academic records and moral character of the applicants, and decide who to recommend.” “MOFA will then form a review committee to select recipients and announce the name list no later than June 30 every year.”                             | Mission recommendation and MOFA selection, not automatic acceptance                                  |

The Chinese language-assessment clause says “有特殊因素致申請人未能提出上述語文能力證明，駐外館處得以面試或其他測驗方式評定之。” Translation: If special circumstances prevent the applicant from supplying the language proof above, the mission may assess proficiency through an interview or other test. The English wording specifies English proof; the Chinese wording refers to language proof above. Neither specifies interview location or format.

Central eligibility VII includes these exact exclusions:

- “Is not a national of the Republic of China (Taiwan).”
- “Is not an overseas compatriot student.”
- “Has never attended an educational institution in Taiwan at the same level of degree or LEP that he/she intends to apply for.”
- “Is not an exchange student through any cooperation agreement between a foreign university/college and an educational institute in Taiwan while receiving the Scholarship.”
- “Has not previously had a Scholarship revoked by an ROC government agency or other relevant institution.”

These exclusions do not require prior foreign ties. The same-level-study exclusion is not a requirement to have studied abroad. VIII.4(3) conditionally addresses documents “If issued by a foreign educational institution”; that does not require a foreign qualification. No reviewed central clause supplies additional Indonesian special-consideration eligibility or confirms its absence.

### E3: postal steps and briefings occur at different stages

- **Fields:** attendance; document delivery after selection; pre-departure duties
- **Original URLs/year/mode:** E2’s English and Chinese guidelines; full HTML; 2023 revision
- **Exact Chinese excerpt, IX.5:** “受獎學生應於每年七月十五日前將入學許可影本及親簽之「臺灣獎學金承諾書」寄至受理申請之駐外館處，逾期視同放棄受獎資格。”
- **Translation:** Recipients must send a copy of the admission permit and the personally signed Taiwan Scholarship agreement to the accepting mission by July 15 each year. Failure to meet the deadline counts as giving up the award.
- **Exact English excerpts:** “Holding an orientation for recipients before they leave for Taiwan.” (XVI.6); “Holding an orientation for new recipients to explain the Scholarship regulations, as well as to provide information on studying and living in Taiwan.” (XV.1)

Chinese “寄至” supports sending the post-selection documents. It does not establish permission to submit the initial Indonesian application by post. VIII.4(3)’s direct-mail option concerns the previous institution sending academic records to the future institution, not the entire scholarship application.

XVI.6 assigns the mission a pre-departure briefing task. XV.1 concerns the institution’s new-recipient orientation. Neither defines an Indonesian application interview, its venue, remote access or mandatory applicant attendance. This distinction does not waive later official activities or signed agreement duties; the earlier research records those separately.

### E4: Indonesian notices concern other awards

- **Fields:** rejected attendance/application evidence; award identity
- **Original URL:** [2025 Jakarta scholarship notice](https://www.roc-taiwan.org/id/post/9353.html)
- **Retrieval/year:** full readable HTML; 2025 notice
- **Exact excerpt:** “MoE Taiwan Scholarship dan Huayu Enrichment Scholarship Tahun 2025”
- **Translation:** MOE Taiwan Scholarship and Huayu Enrichment Scholarship for 2025

This notice links the Education Division’s information. It is not MOFA terms, so its linked MOE/Huayu procedures cannot resolve MOFA logistics.

- **Original URL:** [2017 departure seminar](https://www.roc-taiwan.org/id_id/post/901.html)
- **Retrieval/year:** full readable HTML; 2017 historical event
- **Exact excerpt:** “Taiwan Scholarship dari Kementerian Pendidikan sebanyak 35 orang, Huayu Enrichment Scholarship dari Kementerian Pendidikan sebanyak 22 orang, Taiwan Scholarship dari Kementerian Riset dan Teknologi sebanyak 6 orang, ICDF Scholarship sebanyak 6 orang.”
- **Translation:** 35 MOE Taiwan Scholarship recipients, 22 MOE Huayu recipients, six science and technology ministry Taiwan Scholarship recipients, and six ICDF recipients

The notice describes a departure seminar and visa help, not an application interview. Its listed recipient groups do not include MOFA Taiwan Scholarship recipients. It cannot establish this award’s Indonesian presence rules.

### E5: a historical booklet claims a route without mission terms

- **Fields:** rejected local submission and nationality evidence
- **Original retrieved URL:** [FORMMIT booklet on PDFCOFFEE](https://pdfcoffee.com/booklet-panduan-beasiswa-formmit-pdf-pdf-free.html)
- **Retrieval/year:** readable HTML transcription, not the original PDF; foreword says “Taipei, Desember 2016” and names the 2016/2017 student association leadership
- **Exact excerpt, printed page 27:** “Submit dan kirimkan dokumen aplikasi ke Kantor TETO di Jakarta maupun Surabaya, antara lain:”
- **Translation:** Submit and send application documents to the TETO office in Jakarta or Surabaya, including:
- **Exact excerpt, document item 2:** “Fotokopi passport dan atau dokumen yang menunjukkan kewarganegaraan Indonesia”
- **Translation:** A passport copy and/or a document showing Indonesian citizenship

This is a more specific historical claim than the earlier commercial leads, but it is not an official mission notice. The MOFA section also calls applicants “Pelamar beasiswa MOE” and quotes the old NT$30,000 degree stipend. These defects limit its use. “Kirimkan” does not establish postal-only delivery, no interview or a remote route.

The section’s linked authority is the [old central MOFA overview URL](http://www.mofa.gov.tw/en/cp.aspx?n=A5C28AD214C3FD7C). That URL retrieved central scholarship content, including the special-consideration clause, but no Indonesian local procedure. No official mission acceptance evidence supports adopting the booklet’s Jakarta/Surabaya claim.

## Bounded searches and access limits

Four new targeted queries each requested at most three results. Search excerpts are discovery evidence unless the entries above state full retrieval. These checks supplement, not refresh, earlier searches.

| Source group and exact query                                                                 | Up to three results and outcome                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| -------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Funder/mission: `site.roc-taiwan.org (id OR id_id OR id_en) "外交部" "臺灣獎學金" 印尼 面試` | E4’s 2025 MOE/Huayu notice; [Chinese Education page](https://web.roc-taiwan.org:3000/id/post/348.html), fully retrieved and generic; E2’s Chinese central law. No local MOFA terms                                                                                                                                                                                                                                                                                                                                                                        |
| Institution/course: `site:ac.id "MOFA" "TETO" beasiswa wawancara`                            | [2026 UNISMA journal article](https://riset.unisma.ac.id/index.php/JISoP/article/download/25391/17740); [2026 UINSA student account](https://uinsa.ac.id/satu-semester-belajar-di-nchu-taiwan-keberanian-nabila-menembus-batas-dan-menemukan-perspektif-baru); [UNAIR repository paper](https://repository.unair.ac.id/81931/3/JURNAL_Fis.HI.01%2019%20Kri%20s.pdf). Indexed content concerns New Southbound Policy Elite Study Program exchanges or broad education policy, not this regular degree award. Do not substitute another MOFA-funded program |
| Official mirrors/archive: `"印尼" "外交部臺灣獎學金" 申請 簡章 archive`                      | [MOFA scholarship index](https://www.mofa.gov.tw/cl.aspx?n=70); [Studyin.tw overview](https://studyin.tw/zh-tw/costs/taiwan-scholarship/); [NTOU scholarship comparison](https://oia.ntou.edu.tw/p/406-1022-94859,r1559.php?Lang=zh-tw). NTOU full retrieval repeats friendly-country scope without identifying Indonesia and retains an old NT$30,000 stipend. Other results supply no local terms                                                                                                                                                       |
| Secondary: `"beasiswa MOFA" "Indonesia" wawancara pengiriman`                                | [Adoc document copy](https://adoc.pub/beasiswa-sekolah-ke-taiwan.html); E5’s FORMMIT booklet; [Danacita article](https://danacita.co.id/blog/beasiswa-gratis-taiwan/). Adoc merges MOFA/MOE instructions; Danacita gives general requirements. Only E5 makes a concrete Jakarta/Surabaya claim; its linked official authority does not confirm that claim                                                                                                                                                                                                 |

Archive attempts on the same access date:

| Attempt                                                                                                                                                                                                                             | Result, alternative and limit                                                                                                                               |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Wayback CDX mission wildcard filtered for MOFA in URL](https://web.archive.org/cdx/search/cdx?url=roc-taiwan.org/id*/*&output=json&filter=urlkey:.*mofa.*&filter=statuscode:200&collapse=urlkey&filter=mimetype:text/html&limit=3) | HTTP 503. Numeric mission post URLs make this filter incomplete even if it succeeds. Alternative: exact known notice URL below and live mission/legal pages |
| [Wayback CDX for known 2025 mission notice](https://web.archive.org/cdx/search/cdx?url=www.roc-taiwan.org/id/post/9353.html&output=json&filter=statuscode:200&collapse=timestamp:4&limit=3)                                         | Returned `[]`; no capture retrieved. The live notice succeeds but concerns MOE/Huayu. This does not prove the archive lacks other Indonesian MOFA documents |

## Remaining evidence and stop reason

The missing evidence is an official Indonesian MOFA notice, agreement or decision that establishes special-consideration acceptance and applicable local terms. It must settle initial delivery methods, interview format/location, required physical presence and any added prior-ties conditions. A briefing notice after selection cannot answer those application-stage questions.

Stop: the four bounded searches, directly followed authority and archive attempts leave this precise gap. Public evidence identifies the mission and central rules, but not a usable Indonesian MOFA Application Route. Keep attendance and `noPriorTies` unknown; do not convert missing rules into a pass or an award-wide refusal.
