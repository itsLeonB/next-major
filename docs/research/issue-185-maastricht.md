# Reassess Maastricht with upfront-cost exceptions

Checked on 2026-12-31 for [#185](https://github.com/itsLeonB/next-major/issues/185). The maintainer approved applicant-paid one-off upfront fees and airfare in this session. [ADR 0006](../adr/0006-allow-upfront-fees-and-airfare-exceptions.md) records the change. This supersedes the funding outcome in [the #167 report](issue-167-maastricht.md), not its historical source record.

## Outcome and scope

Propose an assumed Full Funding pass for the existing `health-digital-transformation-published-budget` Study Option only: one joint UM High Potential/NL award, Maastricht, one-year full-time MSc Health and Digital Transformation, single student, 13 months, 2027–28. Both the original search and English/Technology/no-departure search require Likely Matches. Confirmed-only searches still exclude it.

UM's award-specific budget totals EUR 1,550 monthly: housing 960, groceries/hygiene 160, telephone 60, travel 100, books 90, clothing/hobbies 125 and miscellaneous 55. The EUR 20,150 allowance equals 13 months of that budget. The previous EUR 20,225 comparison included approximately EUR 75 cleaning, giving a EUR 75 shortfall. Preserve that arithmetic, but exclude the one-off cleaning fee under the new policy. No ongoing cost decreases.

The separate Nibud 2024 average-cost scenario totals EUR 1,705 monthly after substituting EUR 960 housing and removing separately covered health insurance: 960 + 272 + 53 + 67 + 238 + 60 + 55. Its EUR 155 monthly shortfall remains valid for that scenario. It does not prove a minimum or contradict UM's distinct award-specific spending scenario. Do not publish the Nibud scenario as a passing option or claim actual lower spending is verified.

The provider's full-scholarship claim supports a qualitative assumption, not a confirmed affordability result. Retain the ongoing numeric comparison under `assessment.knownBudget`. Its zero tax amount means no tax amount is quantified, not that tax is exempt. Any supported extra ongoing shortfall would block this scenario. No other award changes automatically.

## Evidence mapped to fields

All sources below were accessed on 2026-12-31. Excerpts are English as published; no translation is needed.

1. [UM award terms](https://www.maastrichtuniversity.nl/studeren/toelating-inschrijving/financing-your-studies/scholarships/maastricht-university-nl-high): “18 full scholarships, including tuition fee waiver and monthly stipend”; “€ 20,150” for 13 months; “Tuition fees” / “At cost”; “Cleaning fee (approx. € 75) is not included in the Scholarship and has to be paid to Maastricht Housing upfront.” These support `/funding` and `/studyOptions/0/findings/fullFunding/{sources,assumption,assessment}`. The full table now loads; no Brightlands substitution or secondary mirror is needed. Visa, insurance and training are separately arranged, not extra stipend cash. Air tickets remain candidate-paid.
2. [UM handling fee](https://www.maastrichtuniversity.nl/study/admission-enrolment/aanmelden-bij-universiteit-maastricht/handling-fee): “Applicants whose diploma is based on a non-EU/EEA* curriculum need to pay a handling fee of € 100 (excl. bank costs)”; “Once you have started your studies at UM, the handling fee will be refunded to you (excl. bank costs).”; “The refund of the handling fee (excl. bank costs) can only be transferred to a SEPA bank account.” These support the applicant-paid fee and refund warnings, not a waiver. The page says refund bank-detail requests go out in October for September starters.
3. [UM cost guide](https://www.maastrichtuniversity.nl/studeren/studentenleven/cost-studying-financial-assistance): “The following table shows figures from the 2024 Nibud national student survey”; “Your personal budget should be based on your actual monthly bills.” The table gives the Nibud inputs above. This supports the alternate-scenario limit, not a mandatory spending floor.
4. [UM housing](https://www.maastrichtuniversity.nl/studeren/studentenleven/housing-maastricht): “Registering with Maastricht Housing costs €35 (one-time fee).” [UM BsGW guidance](https://www.maastrichtuniversity.nl/studeren/studentenleven/budgeting-your-studies/councils-and-water-boards-tax-bsgw): “For some student houses, the estimated taxes are included in the rent.” These support the unchecked-cost warnings, not scholarship-specific fee applicability or a tax waiver.
5. [2027–28 eligible-course list](https://www.maastrichtuniversity.nl/file/um-hhpstudieprogrammas-2027-2028pdf-1): “MSc Health and Digital Transformation”. [UM course page](https://www.maastrichtuniversity.nl/education/master/programmes/health-and-digital-transformation): “This is a one-year, full-time programme or a two-year, part-time programme.” These confirm the existing named course and full-time duration. Reuse the 2026-12-30 English/Technology evidence in the #167 report within this same scope.

## Access, remaining gaps and stop reason

The award, course, eligible list, fee, budget, housing and BsGW pages loaded. No failed direct access remains from the earlier truncated award page. Tax status, scholarship-specific housing registration charges, first payout and housing after 16 July 2028 remain unverified. The award allocates a mandatory room only until that date; the 13-month budget is not proof of 13-month housing access.

Targeted searches used up to three results per query:

- Funder: `site:studyinnl.org "Maastricht" scholarship "tax" payment`. The [NL Scholarship page](https://www.studyinnl.org/finances/nl-scholarship) gives general first-year funding, not the joint award's payment schedule or tax status. Do not add its EUR 5,000 again.
- Institution: `site:maastrichtuniversity.nl "High Potential" "first payment" tax`. Checked the award and [2026 Student Support Fund regulations](https://www.maastrichtuniversity.nl/file/student-support-fund-2026pdf), including Part V. Part I Article 7 states: “The conditions set out in PART I of this Regulation do not apply to financial support in the form of scholarships for non-EU/EEA students.” Thus Part I Article 6's three-month payment rule does not establish this award's payout schedule.
- Mirrors/archives: `"Maastricht" "High Potential" scholarship "disbursement" archive.org`. Results returned the live award, [2023 official regulations](https://www.maastrichtuniversity.nl/file/profileringsfonds-regulationsengpdf) and an expired [2024 secondary listing](https://www.scholarshipsads.com/maastricht-university-nl-high-potential-scholarship-netherlands-fully-funded). No applicable archived payment schedule surfaced. Old amounts do not establish 2027–28 coverage.
- Secondary: `"Maastricht High Potential" scholarship "payment" "tax" site:scholarshipportal.com`. [ScholarshipPortal](https://www.scholarshipportal.com/scholarships/netherlands) returned different award counts and amounts without a matching cycle or net-payment determination. Reject those figures for this scenario.

Additional searches for `"Maastricht" "High Potential" scholarship payment schedule tax archive` and `"Maastricht" "High Potential" "housing" "35" payment` returned the same official terms and no scholarship-specific registration-fee decision. Stop here: these checks do not settle the gaps, and the new policy does not require inventing net amounts. Publish only the stated qualitative assumption with unchecked-cost warnings. No funder contact or private award-letter access occurred.

## Preserved conditions

The existing joint award, ministry co-funder, course and Study Option IDs, Round and dates remain unchanged. The admission file had to be complete before 10 December 2026; the 1 February 2027 scholarship deadline applies only after that prerequisite. Do not create a new deadline or copy amounts into 2028–29.

Retain the exact no-EU/EEA/Swiss-dual-nationality and no-prior-Dutch-degree-study conditions, Indonesian application/permit assumptions and checked-silence no-departure finding. The award requires ambassador activity during and after study. No immigration or work rights follow. No private Plans, other Rounds or Routes change.
