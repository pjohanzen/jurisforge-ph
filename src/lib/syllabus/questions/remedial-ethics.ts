import type { ExamQuestion } from "@/types/exam";

const CUTOFF = "June 30, 2026 SC Bar Cut-Off";

export const remedialEthicsExtraQuestions: ExamQuestion[] = [
  {
    id: "remedial-003",
    spjiSubjectId: "remedial-ethics",
    subject: "Remedial Law",
    topic: "Subject Matter Jurisdiction & Estoppel by Laches",
    yearLevel: "3L",
    mode: "LAW_SCHOOL",
    difficulty: "BAR_STANDARD",
    cutOffLabel: CUTOFF,
    sourceType: "PRACTICE_LAB",
    sourceLabel: "Original practice problem",
    barBasis: "Tijam v. Sibonghanoy & R.A. No. 11576",
    factPattern:
      "In 2013, Elena filed a complaint for collection of a sum of money amounting to ₱1,500,000, exclusive of interest, damages, and attorney's fees, against Arturo before the Regional Trial Court (RTC) of Quezon City. Instead of moving to dismiss, Arturo filed an Answer with a permissive counterclaim for ₱500,000, actively participated in pre-trial, cross-examined Elena's witnesses, and presented his own documentary and testimonial evidence over the course of twelve years of protracted litigation. In 2025, the RTC rendered judgment ordering Arturo to pay Elena the full principal amount plus legal interest and dismissing his counterclaim. Arturo appealed to the Court of Appeals and, for the very first time in his Appellant's Brief, moved to dismiss the entire case on the ground that the RTC never had authority over the ₱1,500,000 claim, which properly belonged to the Metropolitan Trial Court.",
    questionPrompt:
      "Should the Court of Appeals grant Arturo's motion to dismiss? Explain.",
    suggestedAnswer:
      "No, the Court of Appeals should deny Arturo's motion to dismiss. While subject matter jurisdiction is conferred by law, determined by the allegations in the complaint, and may generally be raised at any stage of the proceedings even on appeal, the Supreme Court in Tijam v. Sibonghanoy carved out the equitable exception of estoppel by laches. Under B.P. Blg. 129, as amended by R.A. No. 11576, a ₱1,500,000 money claim falls within the exclusive original jurisdiction of the Metropolitan Trial Court; however, Arturo voluntarily submitted to the RTC's authority, sought affirmative relief through a permissive counterclaim, and actively litigated for twelve years without objection until an adverse judgment was rendered against him. A party cannot invoke the jurisdiction of a court to secure affirmative relief and, after failing to obtain it, repudiate that very jurisdiction to escape an unfavorable verdict. Consequently, Arturo is barred by estoppel by laches from assailing the RTC's jurisdiction, and the Court of Appeals must deny his motion.",
    controllingDoctrines: [
      {
        citation: "B.P. Blg. 129, Sec. 33(1), as amended by R.A. No. 11576 (2021)",
        summary:
          "First-level courts (MTC/MeTC) exercise exclusive original jurisdiction over civil actions where the value of the personal property, estate, or amount of the demand does not exceed ₱2,000,000, exclusive of interest, damages, attorney's fees, litigation expenses, and costs.",
      },
      {
        citation: "Tijam v. Sibonghanoy, G.R. No. L-21450 (April 15, 1968)",
        summary:
          "As an exception to the rule that lack of subject matter jurisdiction may be raised at any stage, a party who actively participates in protracted proceedings and seeks affirmative relief is barred by estoppel by laches from questioning jurisdiction only after receiving an adverse judgment.",
      },
    ],
    materialFacts: [
      "Elena's complaint demanded ₱1,500,000 exclusive of interest, damages, and attorney's fees before the RTC.",
      "Arturo filed an Answer with a ₱500,000 permissive counterclaim seeking affirmative relief.",
      "Arturo actively litigated through pre-trial, cross-examination, and presentation of evidence for twelve years.",
      "Arturo questioned the RTC's jurisdiction for the first time on appeal only after losing the case.",
    ],
    timeLimitSeconds: 720,
  },
  {
    id: "remedial-004",
    spjiSubjectId: "remedial-ethics",
    subject: "Remedial Law",
    topic: "Substituted Service of Summons (2019 Amendments)",
    yearLevel: "3L",
    mode: "LAW_SCHOOL",
    difficulty: "BAR_STANDARD",
    cutOffLabel: CUTOFF,
    sourceType: "PRACTICE_LAB",
    sourceLabel: "Original practice problem",
    barBasis: "2019 Amendments to the Rules of Civil Procedure — Rule 14, Sec. 6",
    factPattern:
      "Marisol filed a complaint for breach of contract and damages against Gabriel before the Regional Trial Court of Makati City. On a Tuesday afternoon, the court sheriff went to Gabriel's residence in Makati to serve the summons, but was informed by a household helper that Gabriel was out of town on a three-day business trip. Without returning on another day, the sheriff immediately handed the summons and complaint to Gabriel's 15-year-old nephew, Miguel, who was merely visiting the house for the afternoon, and noted in his return that Gabriel could not be served personally. When Gabriel failed to file an Answer, the RTC declared him in default and rendered judgment against him. Upon learning of the decision, Gabriel filed a petition to nullify the judgment on the ground that the RTC never acquired authority over his person.",
    questionPrompt: "Will Gabriel's challenge to the default judgment prosper? Explain.",
    suggestedAnswer:
      "Yes, Gabriel's challenge will prosper because the service of summons was fatally defective and the RTC never acquired jurisdiction over his person. Under Rule 14, Section 6 of the 2019 Amendments to the Rules of Civil Procedure (A.M. No. 19-10-20-SC), substituted service may be resorted to only if, for justifiable causes, the defendant cannot be served personally after at least three (3) attempts on two (2) different dates, and copies must be left at the defendant's residence with a person at least eighteen (18) years of age and of sufficient discretion residing therein. Here, the sheriff violated both mandatory requirements: he made only a single attempt on one afternoon before immediately resorting to substituted service, and he left the summons with a 15-year-old nephew who was neither of legal age nor a resident of Gabriel's home. Because strict compliance with the rules on substituted service is indispensable to acquire jurisdiction over the defendant's person, the declaration of default and the resulting judgment are void.",
    controllingDoctrines: [
      {
        citation: "Rules of Court, Rule 14, Sec. 6 (2019 Amendments, A.M. No. 19-10-20-SC)",
        summary:
          "Substituted service is valid only after at least three (3) attempts on two (2) different dates to serve personally fail for justifiable causes, and if left at the residence, must be received by a person at least 18 years old and of sufficient discretion residing therein.",
      },
      {
        citation: "Manotoc v. Court of Appeals, G.R. No. 130974 (August 16, 2006)",
        summary:
          "Strict compliance with the statutory requirements for substituted service of summons is essential; failure to observe them renders the service invalid and prevents the court from acquiring jurisdiction over the defendant's person.",
      },
    ],
    materialFacts: [
      "The sheriff went to Gabriel's residence only once on a single Tuesday afternoon.",
      "Gabriel was temporarily away on a three-day business trip.",
      "The sheriff immediately left the summons with Gabriel's 15-year-old nephew who was only visiting for the afternoon.",
      "Gabriel did not file an Answer and was declared in default.",
    ],
    timeLimitSeconds: 720,
  },
  {
    id: "remedial-005",
    spjiSubjectId: "remedial-ethics",
    subject: "Remedial Law",
    topic: "Demurrer to Evidence in Civil vs. Criminal Cases",
    yearLevel: "3L",
    mode: "SC_BAR",
    difficulty: "CURVEBALL",
    cutOffLabel: CUTOFF,
    sourceType: "PRACTICE_LAB",
    sourceLabel: "Original practice problem",
    barBasis: "Rule 33, Sec. 1 vs. Rule 119, Sec. 23",
    factPattern:
      "In a civil action for recovery of ownership and damages filed by Clara against Victor before the Regional Trial Court of Cebu City, Clara presented her witnesses and rested her case. Believing that Clara's evidence failed to establish any title to the disputed lot, Victor filed a motion to dismiss on the ground of insufficiency of evidence without presenting any witness of his own. The RTC granted Victor's motion and dismissed Clara's complaint. On appeal, however, the Court of Appeals reversed the RTC, ruling that Clara had sufficiently proven her ownership by preponderance of evidence. Victor promptly filed a motion praying that the Court of Appeals remand the case to the RTC so he could present his defense evidence, arguing that he would otherwise be deprived of due process.",
    questionPrompt:
      "Should the Court of Appeals grant Victor's motion to remand the case for the presentation of his evidence? Explain.",
    suggestedAnswer:
      "No, the Court of Appeals should deny Victor's motion to remand the case. Under Rule 33, Section 1 of the Rules of Court, if a defendant's demurrer to evidence in a civil action is granted by the trial court and the order of dismissal is reversed on appeal, the movant is deemed to have waived the right to present evidence. Unlike in criminal cases under Rule 119, Section 23—where a granted demurrer operates as an acquittal barred from appeal by double jeopardy—a civil defendant who moves to dismiss on insufficiency of evidence takes the calculated risk that an appellate reversal will result in judgment being rendered solely on the plaintiff's evidence. Here, Victor chose to test the sufficiency of Clara's evidence instead of presenting his defense, and the Court of Appeals reversed the RTC's dismissal. Accordingly, Victor waived his right to adduce evidence, and the Court of Appeals must render judgment based on Clara's evidence alone without remanding the case.",
    controllingDoctrines: [
      {
        citation: "Rules of Court, Rule 33, Sec. 1 (Demurrer to Evidence in Civil Cases)",
        summary:
          "If a demurrer to evidence is granted by the trial court but the order of dismissal is reversed on appeal, the movant is deemed to have waived the right to present evidence, and the appellate court decides the case on the plaintiff's evidence.",
      },
      {
        citation: "Rules of Court, Rule 119, Sec. 23 (Contrast with Criminal Cases)",
        summary:
          "In criminal cases, the grant of a demurrer to evidence amounts to an acquittal that is immediately final and unappealable under the double jeopardy clause, whereas a denial allows presentation of defense evidence only if filed with prior leave of court.",
      },
    ],
    materialFacts: [
      "Clara rested her case in a civil action for recovery of ownership and damages.",
      "Victor moved to dismiss on the ground of insufficiency of evidence without presenting defense witnesses.",
      "The RTC granted Victor's motion and dismissed the complaint.",
      "The Court of Appeals reversed the dismissal on appeal, prompting Victor to ask for a remand to present his evidence.",
    ],
    timeLimitSeconds: 720,
  },
  {
    id: "remedial-006",
    spjiSubjectId: "remedial-ethics",
    subject: "Remedial Law",
    topic: "Warrantless Arrests, Waiver by Plea & Exclusionary Rule",
    yearLevel: "4L",
    mode: "SC_BAR",
    difficulty: "BAR_STANDARD",
    cutOffLabel: CUTOFF,
    sourceType: "PRACTICE_LAB",
    sourceLabel: "Original practice problem",
    barBasis: "Rule 113, Sec. 5; Veridiano v. People",
    factPattern:
      "At 10:00 a.m. on Monday, an armed man robbed a pawnshop in Quezon City and fled with several pieces of jewelry. Two days later, acting solely on an unverified tip from a barangay tanod who had not witnessed the robbery, police officers barged into Marco's rented room without a warrant, arrested him while he was sound asleep, and opened his bedside drawer where they seized a luxury watch matching the pawnshop's inventory. Marco was charged with robbery before the Regional Trial Court. During arraignment, without filing any motion to quash or objecting to the manner of his arrest, Marco entered a plea of 'Not Guilty' and proceeded to pre-trial. During trial, Marco's counsel moved to dismiss the case for lack of jurisdiction over Marco's person and simultaneously objected to the admission of the watch in evidence.",
    questionPrompt:
      "How should the RTC rule on Marco's motion to dismiss and his objection to the admissibility of the watch? Explain.",
    suggestedAnswer:
      "The RTC should deny Marco's motion to dismiss for lack of jurisdiction over his person, but sustain his objection and exclude the seized watch from evidence. Under Rule 113, Section 5 of the Rules of Criminal Procedure, Marco's warrantless arrest was illegal because he was merely sleeping when apprehended (not caught in flagrante delicto under Section 5(a)), and the robbery occurred two days earlier with the officers relying solely on an unverified tip rather than personal knowledge of facts indicating he committed an offense that had just been committed (not hot pursuit under Section 5(b)). Nevertheless, by entering a plea of 'Not Guilty' without questioning the legality of his arrest before arraignment, Marco waived any objection to the irregularity of his arrest and voluntarily submitted to the court's jurisdiction over his person. However, as held in People v. Racho and Veridiano v. People, a waiver of an illegal arrest does not carry with it a waiver of the inadmissibility of evidence seized during an unlawful warrantless search incidental to that arrest. Because the watch was obtained through an unconstitutional search, it is inadmissible as fruit of the poisonous tree under Article III, Sections 2 and 3(2) of the 1987 Constitution.",
    controllingDoctrines: [
      {
        citation: "Rules of Criminal Procedure, Rule 113, Sec. 5(a)–(b)",
        summary:
          "A warrantless arrest is valid only when the person is caught in flagrante delicto or when an offense has just been committed and the arresting officer has probable cause based on personal knowledge of facts or circumstances that the person committed it.",
      },
      {
        citation: "Veridiano v. People, G.R. No. 200370 (June 7, 2017)",
        summary:
          "Failure to question an illegal warrantless arrest before entering a plea waives objections to jurisdiction over the person, but does not waive the inadmissibility of evidence seized during an unlawful search incidental to that arrest.",
      },
    ],
    materialFacts: [
      "Police arrested Marco without a warrant two days after the pawnshop robbery while he was sleeping.",
      "The officers acted solely on an unverified tip from a barangay tanod who was not an eyewitness.",
      "During the arrest, police opened Marco's bedside drawer and seized a watch.",
      "Marco entered a 'Not Guilty' plea at arraignment without first questioning the legality of his arrest.",
    ],
    timeLimitSeconds: 720,
  },
  {
    id: "remedial-007",
    spjiSubjectId: "remedial-ethics",
    subject: "Remedial Law",
    topic: "Hearsay Rule & Dying Declaration Exception",
    yearLevel: "4L",
    mode: "SC_BAR",
    difficulty: "BAR_STANDARD",
    cutOffLabel: CUTOFF,
    sourceType: "PRACTICE_LAB",
    sourceLabel: "Original practice problem",
    barBasis: "2019 Revised Rules on Evidence — Rule 130, Secs. 37 & 38",
    factPattern:
      "After sustaining three gunshot wounds to the chest in an alley in Davao City, Rafael was rushed to the hospital bleeding heavily and struggling to breathe. When his sister Elena arrived at the emergency room, Rafael gripped her hand and gasped, 'Ate, hindi na ako aabot, mamamatay na ako—si Dario ang bumaril sa akin dahil sa lupa.' Rafael expired twenty minutes later from massive internal hemorrhage. During Dario's trial for murder, the prosecution called Elena to the witness stand to recount Rafael's final statement identifying Dario as his assailant. Dario's counsel objected to Elena's testimony on the ground that she did not witness the shooting and that repeating Rafael's out-of-court statement deprived the defense of the right to cross-examine the declarant.",
    questionPrompt: "Should the trial court admit Elena's testimony? Explain.",
    suggestedAnswer:
      "Yes, the trial court should overrule the objection and admit Elena's testimony as a valid exception to the hearsay rule. Under Rule 130, Section 38 of the 2019 Revised Rules on Evidence (A.M. No. 19-08-15-SC), the declaration of a dying person, made under the consciousness of an impending death, may be received in any case wherein his or her death is the subject of inquiry, as evidence of the cause and surrounding circumstances of such death. All four requisites are present here: (1) Rafael's statement directly concerned the cause and circumstances of his death by naming Dario as the shooter and stating the motive; (2) it was made under the consciousness of impending death, shown by his three chest wounds, heavy bleeding, and explicit words that he was dying, followed by his death twenty minutes later; (3) Rafael would have been competent as a witness had he survived; and (4) the statement is offered in a murder prosecution where his death is the very subject of inquiry. Therefore, Elena's testimony is admissible as a dying declaration.",
    controllingDoctrines: [
      {
        citation: "2019 Revised Rules on Evidence (A.M. No. 19-08-15-SC), Rule 130, Sec. 38",
        summary:
          "A dying declaration made under consciousness of impending death is admissible as an exception to the hearsay rule in any case where the declarant's death is the subject of inquiry, as evidence of the cause and surrounding circumstances of such death.",
      },
      {
        citation: "People v. Gatarin, G.R. No. 198022 (April 7, 2014)",
        summary:
          "The trustworthiness of a dying declaration rests on the necessity of the case and the solemn belief that a person on the brink of death has no motive to fabricate.",
      },
    ],
    materialFacts: [
      "Rafael suffered three gunshot wounds to the chest and was bleeding heavily in the emergency room.",
      "Rafael told his sister Elena that he was about to die and named Dario as the person who shot him over a land dispute.",
      "Rafael died twenty minutes after making the statement.",
      "The prosecution offered Elena's testimony in Dario's murder trial over the defense's objection.",
    ],
    timeLimitSeconds: 720,
  },
  {
    id: "remedial-008",
    spjiSubjectId: "remedial-ethics",
    subject: "Remedial Law",
    topic: "Scope of the Writ of Amparo",
    yearLevel: "4L",
    mode: "SC_BAR",
    difficulty: "BAR_STANDARD",
    cutOffLabel: CUTOFF,
    sourceType: "PRACTICE_LAB",
    sourceLabel: "Original practice problem",
    barBasis: "A.M. No. 07-9-12-SC; Tapuz v. Del Rosario",
    factPattern:
      "Members of the Samahan ng mga Magsasaka occupying a five-hectare lot in Laguna received a final notice to vacate and demolish from the court sheriff enforcing a final ejectment judgment in favor of Vista Realty Corporation, a private developer. Claiming that armed private security guards hired by Vista Realty stationed themselves at the perimeter gate, blocked delivery of supplies, and threatened to dismantle their shanties, the farmers' association filed a petition for a writ of amparo before the Court of Appeals. In their petition, they alleged violations of their constitutional rights to life, liberty, and security, and prayed that the appellate court enjoin the demolition and recognize their right to remain in possession of the land.",
    questionPrompt: "Will the petition for a writ of amparo prosper? Explain.",
    suggestedAnswer:
      "No, the petition for a writ of amparo will not prosper. Under Section 1 of the Rule on the Writ of Amparo (A.M. No. 07-9-12-SC) and settled jurisprudence such as Tapuz v. Del Rosario and Canlas v. Napico Homeowners Association, the writ of amparo is an extraordinary remedy strictly confined to cases of extralegal killings and enforced disappearances, or threats thereof, involving state participation or acquiescence; it does not cover disputes involving property rights, possession, or commercial and agrarian claims. Here, the farmers' grievance stems from the enforcement of a final ejectment judgment and alleged harassment by private security guards over possession of land, with no showing of any extralegal killing, enforced disappearance, or state involvement. Because the writ of amparo cannot be used to stay a lawful demolition or adjudicate possessory rights, the Court of Appeals must dismiss the petition.",
    controllingDoctrines: [
      {
        citation: "Rule on the Writ of Amparo (A.M. No. 07-9-12-SC), Sec. 1",
        summary:
          "The writ of amparo is a remedy available to any person whose right to life, liberty, and security is violated or threatened with violation by an unlawful act or omission of a public official or employee, or of a private individual or entity, specifically covering extralegal killings and enforced disappearances or threats thereof.",
      },
      {
        citation: "Tapuz v. Del Rosario, G.R. No. 182484 (June 17, 2008)",
        summary:
          "The writ of amparo does not protect purely property or possessory rights and cannot be invoked to resolve land disputes or halt demolition orders arising from ejectment cases.",
      },
    ],
    materialFacts: [
      "The farmers' association faced a sheriff's notice enforcing a final ejectment judgment in favor of a private developer.",
      "Private security guards allegedly harassed the occupants and threatened to dismantle their shanties.",
      "The association filed a petition for a writ of amparo before the Court of Appeals.",
      "The petition sought to enjoin the demolition and recognize their possessory rights over the land.",
    ],
    timeLimitSeconds: 720,
  },
  {
    id: "ethics-002",
    spjiSubjectId: "remedial-ethics",
    subject: "Legal Ethics",
    topic: "CPRA — Accounting for Client Funds & Prohibition Against Commingling",
    yearLevel: "4L",
    mode: "LAW_SCHOOL",
    difficulty: "BAR_STANDARD",
    cutOffLabel: CUTOFF,
    sourceType: "PRACTICE_LAB",
    sourceLabel: "Original practice problem",
    barBasis: "CPRA (A.M. No. 22-09-01-SC), Canon III, Secs. 49–50 & Canon VI, Sec. 33(f)",
    factPattern:
      "Mateo engaged Atty. Soriano to process the transfer of an inherited parcel of land in Iloilo and entrusted him with ₱350,000 specifically to pay the capital gains tax and documentary stamp tax. Atty. Soriano deposited the ₱350,000 into his personal savings account where he also kept his own law office earnings. When his mother was unexpectedly hospitalized, Atty. Soriano withdrew ₱120,000 from that account to settle the hospital bills, intending to replace the amount once his other retainer fees were collected. Three months later, Mateo discovered that the taxes had never been paid and demanded an accounting and immediate return of his money. After Mateo filed an administrative complaint before the Integrated Bar of the Philippines, Atty. Soriano refunded the full ₱350,000 and argued that the complaint should be dismissed because Mateo suffered no ultimate financial loss.",
    questionPrompt:
      "Is Atty. Soriano administratively liable despite returning the full ₱350,000? Explain.",
    suggestedAnswer:
      "Yes, Atty. Soriano is administratively liable despite his full restitution of the ₱350,000. Under the Code of Professional Responsibility and Accountability (CPRA, A.M. No. 22-09-01-SC), Canon III, Section 49 mandates that a lawyer shall account for client funds upon receipt and use funds entrusted for a specific purpose strictly for that declared purpose, while Section 50 requires a lawyer to keep client funds separate and apart from his own funds. Moreover, Canon VI, Section 33(f) classifies the misappropriation of a client's funds as a serious offense. Here, Atty. Soriano violated his fiduciary duties twice: first, by commingling Mateo's ₱350,000 with his personal earnings in his own savings account; and second, by diverting ₱120,000 of the tax funds to pay personal hospital bills instead of the declared tax obligations. In disciplinary proceedings, subsequent restitution does not extinguish administrative liability—though it may be considered in determining the penalty—because the breach of trust and fidelity to the client has already been committed.",
    controllingDoctrines: [
      {
        citation: "Code of Professional Responsibility and Accountability (A.M. No. 22-09-01-SC), Canon III, Secs. 49–50",
        summary:
          "A lawyer must promptly account for client funds, use entrusted money strictly for the client's declared purpose, and keep client funds separate and apart from personal funds.",
      },
      {
        citation: "CPRA, Canon VI, Sec. 33(f)",
        summary:
          "Misappropriating a client's funds or properties constitutes a serious offense punishable by disbarment, suspension, or fine; subsequent restitution does not absolve the lawyer of administrative liability.",
      },
    ],
    materialFacts: [
      "Mateo entrusted ₱350,000 to Atty. Soriano specifically to pay capital gains and documentary stamp taxes.",
      "Atty. Soriano deposited the money into his personal savings account containing his own income.",
      "Atty. Soriano withdrew ₱120,000 from the account to pay his mother's hospital bills and failed to pay the taxes.",
      "Atty. Soriano refunded the ₱350,000 only after Mateo demanded an accounting and filed an IBP complaint.",
    ],
    timeLimitSeconds: 720,
  },
  {
    id: "ethics-003",
    spjiSubjectId: "remedial-ethics",
    subject: "Legal Ethics",
    topic: "CPRA — Responsible Use of Social Media & Sub Judice Rule",
    yearLevel: "4L",
    mode: "LAW_SCHOOL",
    difficulty: "BAR_STANDARD",
    cutOffLabel: CUTOFF,
    sourceType: "PRACTICE_LAB",
    sourceLabel: "Original practice problem",
    barBasis: "CPRA (A.M. No. 22-09-01-SC), Canon II, Secs. 19 & 36–44",
    factPattern:
      "While serving as defense counsel in a widely publicized syndicated estafa trial pending before the Regional Trial Court of Pasig City, Atty. Valerio hosted a ten-minute public livestream on his personal TikTok and Facebook accounts. During the broadcast, he held up copies of prosecution witnesses' judicial affidavits, declared that the presiding judge was 'obviously biased and beholden to the complainants,' called the pending prosecution 'a fabricated scam that any honest judge would throw out tomorrow,' and urged his thousands of followers to flood the court's official email and social media pages to demand his client's immediate acquittal. Ordered by the court to explain why he should not be disciplined, Atty. Valerio invoked his constitutional right to freedom of speech and contended that his remarks were posted on his personal accounts outside courtroom hours.",
    questionPrompt:
      "Are Atty. Valerio's defenses meritorious? Explain.",
    suggestedAnswer:
      "No, Atty. Valerio's defenses are devoid of merit, and he is administratively liable under the Code of Professional Responsibility and Accountability (CPRA). Under Canon II, Section 19 of the CPRA, a lawyer shall not use any forum or medium to comment or publicize opinion pertaining to a pending proceeding before any court that may create a serious and imminent threat to the fair administration of justice (the sub judice rule). Furthermore, Canon II, Sections 36, 37, and 42 explicitly govern a lawyer's responsible use of social media, holding lawyers accountable for online posts even on personal accounts and prohibiting them from using social media to influence a court or tribunal or to malign judicial officers without basis. Here, by publicly dissecting pending evidence, accusing the presiding judge of bias without proof, and mobilizing online followers to pressure the court for an acquittal, Atty. Valerio directly undermined judicial independence and public confidence in the courts. A lawyer's freedom of speech is not absolute and is bounded by his sworn duties as an officer of the court.",
    controllingDoctrines: [
      {
        citation: "Code of Professional Responsibility and Accountability (A.M. No. 22-09-01-SC), Canon II, Sec. 19",
        summary:
          "Under the sub judice rule, a lawyer shall not use any forum or medium to comment or publicize opinion on a pending proceeding that tends to pre-judge, influence, or obstruct the administration of justice.",
      },
      {
        citation: "CPRA, Canon II, Secs. 36, 37 & 42 (Responsible Use of Social Media)",
        summary:
          "Lawyers must uphold the dignity of the legal profession on social media, remain accountable for online posts regardless of personal account settings, and are prohibited from using social media to influence a court or tribunal.",
      },
    ],
    materialFacts: [
      "Atty. Valerio livestreamed comments on his personal TikTok and Facebook pages about a pending syndicated estafa case he was handling.",
      "He displayed prosecution affidavits, accused the presiding judge of being biased and beholden to the complainants, and prejudged the merits.",
      "He urged thousands of followers to flood the court's official email and pages to demand his client's acquittal.",
      "He invoked freedom of speech and argued the posts were made on personal accounts outside courtroom hours.",
    ],
    timeLimitSeconds: 720,
  },
  {
    id: "ethics-004",
    spjiSubjectId: "remedial-ethics",
    subject: "Legal Ethics",
    topic: "2004 Rules on Notarial Practice — Mandatory Personal Appearance",
    yearLevel: "4L",
    mode: "SC_BAR",
    difficulty: "BAR_STANDARD",
    cutOffLabel: CUTOFF,
    sourceType: "PRACTICE_LAB",
    sourceLabel: "Original practice problem",
    barBasis: "2004 Rules on Notarial Practice, Rule IV, Sec. 2(b) & CPRA",
    factPattern:
      "Hector brought a pre-signed Deed of Absolute Sale covering a conjugal condominium unit to his longtime friend, Atty. Mendoza, a commissioned notary public in Mandaluyong City. The deed bore the purported signatures of Hector and his wife, Clarissa, as sellers. Hector explained that Clarissa was currently working in Singapore and had signed the instrument before leaving, and handed Atty. Mendoza a photocopy of Clarissa's passport. Trusting his friend's assurance and believing he recognized Clarissa's signature from past dealings, Atty. Mendoza notarized the deed and certified in the acknowledgment that both spouses personally appeared before him. When Clarissa returned to the Philippines and discovered that her signature had been forged, she filed an administrative complaint against Atty. Mendoza, who pleaded good faith and honest reliance on a close friend.",
    questionPrompt:
      "Should Atty. Mendoza be held administratively liable? Explain.",
    suggestedAnswer:
      "Yes, Atty. Mendoza should be held administratively liable for violating the 2004 Rules on Notarial Practice and the Code of Professional Responsibility and Accountability (CPRA). Under Rule IV, Section 2(b) of the 2004 Rules on Notarial Practice (A.M. No. 02-8-13-SC), a notary public is strictly prohibited from performing a notarial act if the signatory is not personally present before the notary at the time of notarization and is not personally known to the notary or identified through competent evidence of identity. Here, Clarissa was physically in Singapore when the deed was notarized, yet Atty. Mendoza falsely certified in the acknowledgment that both spouses personally appeared before him, relying merely on Hector's word and a photocopy of a passport. Notarization is not a routinary act because it converts a private document into a public one entitled to full faith and credit; neither good faith nor friendship excuses the blatant omission of personal appearance. Consequently, Atty. Mendoza's notarial commission must be revoked, he must be disqualified from being commissioned as a notary public, and he must be suspended from the practice of law.",
    controllingDoctrines: [
      {
        citation: "2004 Rules on Notarial Practice (A.M. No. 02-8-13-SC), Rule IV, Sec. 2(b)",
        summary:
          "A notary public shall not perform a notarial act if the signatory is not in the notary's presence personally at the time of notarization and is not personally known or identified through competent evidence of identity.",
      },
      {
        citation: "CPRA (A.M. No. 22-09-01-SC), Canon II, Sec. 1 & Canon VI, Sec. 33(p)",
        summary:
          "Falsely certifying the personal appearance of an absent signatory violates a lawyer's duty of propriety and honesty and constitutes a serious notarial violation warranting revocation of commission, disqualification, and suspension.",
      },
    ],
    materialFacts: [
      "Hector presented a pre-signed Deed of Absolute Sale bearing his and his wife Clarissa's purported signatures.",
      "Clarissa was in Singapore at the time and did not personally appear before Atty. Mendoza.",
      "Atty. Mendoza relied solely on Hector's assurance, familiarity with Clarissa's signature, and a photocopy of her passport.",
      "Atty. Mendoza certified in the notarial acknowledgment that both spouses personally appeared before him, and Clarissa's signature turned out to be forged.",
    ],
    timeLimitSeconds: 720,
  },
  {
    id: "ethics-005",
    spjiSubjectId: "remedial-ethics",
    subject: "Legal Ethics",
    topic: "Judicial Ethics — Mandatory Disqualification vs. Voluntary Inhibition",
    yearLevel: "4L",
    mode: "SC_BAR",
    difficulty: "CURVEBALL",
    cutOffLabel: CUTOFF,
    sourceType: "PRACTICE_LAB",
    sourceLabel: "Original practice problem",
    barBasis: "Rule 137, Sec. 1 & New Code of Judicial Conduct, Canon 3",
    factPattern:
      "A civil action for annulment of title was raffled to Branch 42 of the Regional Trial Court of Bacolod City, presided over by Judge Victor Reyes. During the initial hearing, the defendant discovered that the plaintiff's lead counsel, Atty. Paolo Reyes, is Judge Reyes's first cousin. The defendant immediately filed a motion asking Judge Reyes to disqualify himself from hearing the case. Judge Reyes denied the motion in open court, stating that he and Atty. Paolo Reyes had not spoken socially in over three years, that he was fully capable of deciding the case objectively based solely on the evidence, and that stepping down from a case is purely a matter of judicial discretion.",
    questionPrompt: "Was Judge Reyes correct in denying the motion? Explain.",
    suggestedAnswer:
      "No, Judge Reyes was incorrect in denying the motion because his disqualification is mandatory, not discretionary. Under the first paragraph of Rule 137, Section 1 of the Rules of Court and Canon 3, Section 5(d) of the New Code of Judicial Conduct for the Philippine Judiciary (A.M. No. 03-05-01-SC), no judge shall sit in any case in which he is related to either party within the sixth degree of consanguinity or affinity, or to counsel within the fourth degree, computed according to the rules of civil law, without the written consent of all parties in interest signed by them and entered upon the record. Under the civil law method of computation, a first cousin is related to the judge within the fourth degree of consanguinity. Because the ground falls under mandatory disqualification—unlike voluntary inhibition under the second paragraph of Rule 137, Section 1—Judge Reyes had no discretion to retain the case despite his personal assurance of impartiality or lack of recent contact with his cousin, absent the written consent of all parties. Therefore, Judge Reyes must inhibit himself from the case.",
    controllingDoctrines: [
      {
        citation: "Rules of Court, Rule 137, Sec. 1 (Mandatory Disqualification vs. Voluntary Inhibition)",
        summary:
          "A judge is mandatorily disqualified from sitting in a case where he is related to a party within the 6th civil degree or to counsel within the 4th civil degree of consanguinity or affinity, unless all parties give signed written consent entered upon the record; discretion applies only to voluntary inhibition under paragraph 2.",
      },
      {
        citation: "New Code of Judicial Conduct (A.M. No. 03-05-01-SC), Canon 3, Sec. 5",
        summary:
          "Judges shall disqualify themselves from participating in any proceedings in which they are unable to decide the matter impartially or in which it may appear to a reasonable observer that they are unable to do so, including prohibited familial relationships.",
      },
    ],
    materialFacts: [
      "Plaintiff's lead counsel, Atty. Paolo Reyes, is the first cousin (4th civil degree of consanguinity) of presiding Judge Victor Reyes.",
      "The defendant timely moved for Judge Reyes's disqualification and did not give written consent.",
      "Judge Reyes denied the motion, citing lack of recent social contact and his personal ability to remain objective.",
      "Judge Reyes treated the request as purely discretionary.",
    ],
    timeLimitSeconds: 720,
  },
];
