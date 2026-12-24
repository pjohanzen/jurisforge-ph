# Where the official Bar questions come from

588 questions from 32 question papers the Supreme Court published, 2022 to 2026. The Court publishes no official answers for them, so the app labels every AI study outline as unofficial.

## What was checked

- Every paper was downloaded from sc.judiciary.gov.ph. The SHA-256 of each PDF is in `sources.json` (first 12 characters below).
- The text was extracted with one PDF library and compared with a second one.
- Each paper holds the expected number of questions, numbered without gaps, with no duplicate ids. This file was generated only after that check passed again.
- Subjects are mapped to the six SPJI subjects by the paper's printed title. The printed title is kept in `subject`.

## Limits

- The Court's site now answers scripts with 403. We do not disguise the importer as a browser, so a new year's papers must be downloaded by hand and passed to `scripts/import-sc-bar-pdf.ts`.
- `sc-2022-labor-10` has a paragraph break before its (b) part that the importer would not add on its own. Keep it if you import that paper again.
- `sc-2024-criminal-20` describes sexual abuse of a minor. It is a real Bar question. The Play Store content rating form must reflect it.
- No QuAMTO text is included. The UST Faculty of Civil Law holds that copyright. `quamto/README.md` explains how to import a licensed copy.

## Papers

| Year | Printed title | SPJI subject | Questions | Source | SHA-256 |
|---|---|---|---|---|---|
| 2022 | CIVIL LAW I | civil | 15 | [PDF](https://sc.judiciary.gov.ph/wp-content/uploads/2023/01/CIVIL-LAW-I.pdf) | `660594a3fc6a` |
| 2022 | CIVIL LAW II (WITH PRACTICAL EXERCISES) | civil | 12 | [PDF](https://sc.judiciary.gov.ph/wp-content/uploads/2023/01/CIVIL-LAW-II.pdf) | `a8a0b0f787ea` |
| 2022 | COMMERCIAL LAW | commercial-tax | 12 | [PDF](https://sc.judiciary.gov.ph/wp-content/uploads/2023/01/COMMERCIAL-LAW.pdf) | `22686d20edb1` |
| 2022 | CRIMINAL LAW (WITH PRACTICAL EXERCISES) | criminal | 15 | [PDF](https://sc.judiciary.gov.ph/wp-content/uploads/2023/01/CRIMINAL-LAW.pdf) | `a9e56937bfcb` |
| 2022 | LABOR LAW AND SOCIAL LEGISLATION | labor | 12 | [PDF](https://sc.judiciary.gov.ph/wp-content/uploads/2023/01/Labor-Law-and-Social-Legislation.pdf) | `e637cdfdb84b` |
| 2022 | POLITICAL LAW AND INTERNATIONAL LAW (WITH RELATED TAX PRINCIPLES) | political | 15 | [PDF](https://sc.judiciary.gov.ph/wp-content/uploads/2023/01/Political-Law-and-International-Law.pdf) | `bbd97692898d` |
| 2022 | REMEDIAL LAW I | remedial-ethics | 15 | [PDF](https://sc.judiciary.gov.ph/wp-content/uploads/2023/01/REMEDIAL-LAW-I.pdf) | `1ec669ef97df` |
| 2022 | REMEDIAL LAW II (WITH BASIC TAX REMEDIES) AND LEGAL ETHICS | remedial-ethics | 12 | [PDF](https://sc.judiciary.gov.ph/wp-content/uploads/2023/01/REMEDIAL-LAW-II.pdf) | `5c64e4d37ab3` |
| 2023 | CIVIL LAW | civil | 20 | [PDF](https://sc.judiciary.gov.ph/wp-content/uploads/2023/09/2023-Civil-Law.pdf) | `965920ca0bab` |
| 2023 | COMMERCIAL AND TAXATION LAWS | commercial-tax | 20 | [PDF](https://sc.judiciary.gov.ph/wp-content/uploads/2023/09/2023-Commercial-and-Taxation-Laws.pdf) | `d44e20207b93` |
| 2023 | CRIMINAL LAW | criminal | 20 | [PDF](https://sc.judiciary.gov.ph/wp-content/uploads/2023/09/BAR2023/09242023AM.pdf) | `07b0e18d1623` |
| 2023 | LABOR LAW | labor | 20 | [PDF](https://sc.judiciary.gov.ph/wp-content/uploads/2023/09/2023-Labor-Law.pdf) | `e2fd7df8b7d6` |
| 2023 | POLITICAL LAW AND PUBLIC INTERNATIONAL LAW | political | 20 | [PDF](https://sc.judiciary.gov.ph/wp-content/uploads/2023/09/2023-Political-Law-and-Public-International-Law.pdf) | `c985652130d5` |
| 2023 | REMEDIAL LAW | remedial-ethics | 20 | [PDF](https://sc.judiciary.gov.ph/wp-content/uploads/2023/09/BAR2023/09242023PM.pdf) | `60960b40e284` |
| 2024 | CIVIL LAW | civil | 20 | [PDF](https://sc.judiciary.gov.ph/wp-content/uploads/2024/09/1IURMWGOEZP.pdf) | `0c1fb6fdc3f2` |
| 2024 | COMMERCIAL AND TAXATION LAW | commercial-tax | 20 | [PDF](https://sc.judiciary.gov.ph/wp-content/uploads/2024/09/2EDJ864SJGR.pdf) | `4ceca7f25744` |
| 2024 | CRIMINAL LAW | criminal | 20 | [PDF](https://sc.judiciary.gov.ph/wp-content/uploads/2024/09/1BIJVUAWXJJ.pdf) | `97c823f756be` |
| 2024 | LABOR LAW AND SOCIAL LEGISLATIONS | labor | 20 | [PDF](https://sc.judiciary.gov.ph/wp-content/uploads/2024/09/2HGGBOKXAPZ.pdf) | `32b08db8be56` |
| 2024 | POLITICAL AND PUBLIC INTERNATIONAL LAW | political | 20 | [PDF](https://sc.judiciary.gov.ph/wp-content/uploads/2024/09/1PQ6BNEEUD6.pdf) | `e5d7b82fb513` |
| 2024 | REMEDIAL LAW, LEGAL AND JUDICIAL ETHICS | remedial-ethics | 20 | [PDF](https://sc.judiciary.gov.ph/wp-content/uploads/2024/09/2LUKPWKCJOR.pdf) | `2df5daae3b24` |
| 2025 | CIVIL LAW | civil | 20 | [PDF](https://sc.judiciary.gov.ph/wp-content/uploads/2025/09/JDCHYCLVBS.pdf) | `6708c2f7dc4d` |
| 2025 | COMMERCIAL AND TAXATION LAWS | commercial-tax | 20 | [PDF](https://sc.judiciary.gov.ph/wp-content/uploads/2025/09/GNFKKY9Z4Z.pdf) | `877c794a053a` |
| 2025 | CRIMINAL LAW | criminal | 20 | [PDF](https://sc.judiciary.gov.ph/wp-content/uploads/2025/09/VU7YFGL6SR.pdf) | `e6f02e6449f1` |
| 2025 | LABOR LAW AND SOCIAL LEGISLATIONS | labor | 20 | [PDF](https://sc.judiciary.gov.ph/wp-content/uploads/2025/09/6T6TZN3NY8.pdf) | `f76caef7e5b5` |
| 2025 | POLITICAL AND PUBLIC INTERNATIONAL LAW | political | 20 | [PDF](https://sc.judiciary.gov.ph/wp-content/uploads/2025/09/IXBYUDZS3U.pdf) | `7dcdc3adabe5` |
| 2025 | REMEDIAL LAW, LEGAL AND JUDICIAL ETHICS WITH PRACTICAL EXERCISES | remedial-ethics | 20 | [PDF](https://sc.judiciary.gov.ph/wp-content/uploads/2025/09/LCXLQ3T9FF.pdf) | `a7996a092280` |
| 2026 | CIVIL LAW AND LAND TITLES AND DEEDS | civil | 20 | [PDF](https://sc.judiciary.gov.ph/wp-content/uploads/2026/09/2026-BAR-Civil-Law-and-Land-Titles-and-Deeds.pdf) | `7c42fe7c81d8` |
| 2026 | COMMERCIAL AND TAXATION LAWS | commercial-tax | 20 | [PDF](https://sc.judiciary.gov.ph/wp-content/uploads/2026/09/2026-BAR-Commercial-and-Taxation-Laws.pdf) | `bbf84516da23` |
| 2026 | CRIMINAL LAW | criminal | 20 | [PDF](https://sc.judiciary.gov.ph/wp-content/uploads/2026/09/2026-BAR-Criminal-Law.pdf) | `fc8d37017054` |
| 2026 | LABOR LAW AND SOCIAL LEGISLATION | labor | 20 | [PDF](https://sc.judiciary.gov.ph/wp-content/uploads/2026/09/2026-BAR-Labor-Law-and-Social-Legislation.pdf) | `96333ab391b0` |
| 2026 | POLITICAL AND PUBLIC INTERNATIONAL LAW | political | 20 | [PDF](https://sc.judiciary.gov.ph/wp-content/uploads/2026/09/2026-BAR-Political-and-Public-International-Law-Law.pdf) | `7a52b68aa426` |
| 2026 | REMEDIAL LAW, LEGAL AND JUDICIAL ETHICS, WITH PRACTICAL EXERCISES | remedial-ethics | 20 | [PDF](https://sc.judiciary.gov.ph/wp-content/uploads/2026/09/2026-BAR-Remedial-Law-Legal-and-Judicial-Ethics-with-Practical-Exercises.pdf) | `c40ae629775e` |
