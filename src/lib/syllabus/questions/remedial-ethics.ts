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
    barBasis: "Tijam v. Sibonghanoy; B.P. Blg. 129, Sec. 33(1), as amended by R.A. No. 7691",
    factPattern:
      "In 2013, Elena filed a complaint for collection of a sum of money amounting to ₱350,000, exclusive of interest, damages, and attorney's fees, against Arturo before the Regional Trial Court (RTC) of Quezon City. Instead of moving to dismiss, Arturo filed an Answer with a permissive counterclaim for ₱500,000, actively participated in pre-trial, cross-examined Elena's witnesses, and presented his own documentary and testimonial evidence over the course of twelve years of protracted litigation. In 2025, the RTC rendered judgment ordering Arturo to pay Elena the full principal amount plus legal interest and dismissing his counterclaim. Arturo appealed to the Court of Appeals and, for the very first time in his Appellant's Brief, moved to dismiss the entire case on the ground that the RTC never had authority over the ₱350,000 claim, which properly belonged to the Metropolitan Trial Court.",
    questionPrompt:
      "Should the Court of Appeals grant Arturo's motion to dismiss? Explain.",
    suggestedAnswer:
      "No, the Court of Appeals should deny Arturo's motion to dismiss. Jurisdiction over the subject matter is conferred by law, and as a rule its absence may be raised at any stage of the proceedings, even on appeal. Under B.P. Blg. 129, Section 33(1), as amended by R.A. No. 7691, which governed when Elena filed in 2013, money claims in Metro Manila not exceeding ₱400,000 belonged to the Metropolitan Trial Court. The later increase to ₱2,000,000 under R.A. No. 11576 applies only to cases filed after its effectivity in 2021. Elena's ₱350,000 claim was therefore wrongly filed with the RTC. However, Tijam v. Sibonghanoy recognizes an exception: a party who invokes a court's jurisdiction to obtain affirmative relief, and who raises the lack of jurisdiction only after long and unexplained delay and an adverse decision, is barred by estoppel by laches. Figueroa v. People confirms that this remains an exception, applied only where the facts are similar to Tijam. Here, the facts are similar: Arturo sought affirmative relief through a permissive counterclaim, litigated through trial for twelve years without objection, and questioned jurisdiction only after he lost. Therefore, Arturo is barred by estoppel by laches from assailing the RTC's jurisdiction, and his motion must be denied.",
    controllingDoctrines: [
      {
        citation: "B.P. Blg. 129, Sec. 33(1), as amended by R.A. No. 7691 (1994) and R.A. No. 11576 (2021)",
        summary:
          "Under R.A. No. 7691, first-level courts in Metro Manila had exclusive original jurisdiction over demands not exceeding ₱400,000 (after the Section 5 adjustment), exclusive of interest, damages, attorney's fees, litigation expenses, and costs. R.A. No. 11576 raised the ceiling to ₱2,000,000, but only for cases filed from its effectivity.",
      },
      {
        citation: "Tijam v. Sibonghanoy, G.R. No. L-21450 (April 15, 1968)",
        summary:
          "As an exception to the rule that lack of subject matter jurisdiction may be raised at any stage, a party who sought affirmative relief from the court and raised the defect only after almost fifteen years and an adverse decision was barred by laches from questioning its jurisdiction.",
      },
      {
        citation: "Figueroa v. People, G.R. No. 147406 (July 14, 2008)",
        summary:
          "Lack of jurisdiction may be raised at any stage, even on appeal, and is not lost by waiver or estoppel. Estoppel by laches applies only in exceptional cases similar to the facts of Tijam. The accused, who raised the issue in his appeal after a four-year trial, was not estopped.",
      },
    ],
    materialFacts: [
      "Elena's 2013 complaint demanded ₱350,000 exclusive of interest, damages, and attorney's fees before the RTC.",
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
      "Yes, Gabriel's challenge will prosper because the service of summons was fatally defective and the RTC never acquired jurisdiction over his person. Under Rule 14, Section 6 of the 2019 Amendments to the Rules of Civil Procedure (A.M. No. 19-10-20-SC), substituted service may be resorted to only if, for justifiable causes, the defendant cannot be served personally after at least three (3) attempts on two (2) separate dates. When it is made at the defendant's residence, the copies must be left with a person at least eighteen (18) years of age and of sufficient discretion residing therein. Here, the sheriff violated both mandatory requirements: he made only a single attempt on one afternoon before immediately resorting to substituted service, and he left the summons with a 15-year-old nephew who was neither of legal age nor a resident of Gabriel's home. As held in Manotoc v. Court of Appeals, strict compliance with the rules on substituted service is required for the court to acquire jurisdiction over the defendant's person. Gabriel did not voluntarily appear in the action. Therefore, the declaration of default and the resulting judgment are void.",
    controllingDoctrines: [
      {
        citation: "Rules of Court, Rule 14, Sec. 6 (2019 Amendments, A.M. No. 19-10-20-SC)",
        summary:
          "Substituted service is valid only after at least three (3) attempts on two (2) separate dates to serve personally fail for justifiable causes, and if left at the residence, must be received by a person at least 18 years old and of sufficient discretion residing therein.",
      },
      {
        citation: "Manotoc v. Court of Appeals, G.R. No. 130974 (August 16, 2006)",
        summary:
          "Substituted service must strictly comply with the prescribed requirements, and a recipient at the residence must be of suitable age and discretion and must reside there. Failure to observe them renders the service invalid and prevents the court from acquiring jurisdiction over the defendant's person.",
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
      "No, the Court of Appeals should deny Victor's motion to remand the case. Under Rule 33, Section 1 of the Rules of Court, if a defendant's demurrer to evidence in a civil action is granted by the trial court and the order of dismissal is reversed on appeal, the movant is deemed to have waived the right to present evidence. As held in Radiowealth Finance Company v. Del Rosario, the reviewing court cannot remand the case for further proceedings and should render judgment on the evidence of the plaintiff. Criminal cases differ: when a demurrer under Rule 119, Section 23 is granted, the dismissal amounts to an acquittal that cannot be appealed because of double jeopardy, and is reviewable only by certiorari for grave abuse of discretion. A civil defendant who moves to dismiss on insufficiency of evidence takes the calculated risk that an appellate reversal will result in judgment being rendered solely on the plaintiff's evidence. Here, Victor chose to test the sufficiency of Clara's evidence instead of presenting his defense, and the Court of Appeals reversed the RTC's dismissal. Accordingly, Victor waived his right to adduce evidence, and the Court of Appeals must render judgment based on Clara's evidence alone without remanding the case.",
    controllingDoctrines: [
      {
        citation: "Rules of Court, Rule 33, Sec. 1 (Demurrer to Evidence in Civil Cases)",
        summary:
          "If a demurrer to evidence is granted by the trial court but the order of dismissal is reversed on appeal, the movant is deemed to have waived the right to present evidence.",
      },
      {
        citation: "Radiowealth Finance Company v. Spouses Del Rosario, G.R. No. 138739 (July 6, 2000)",
        summary:
          "When a demurrer to evidence granted by the trial court is reversed on appeal, the reviewing court cannot remand the case for further proceedings. It should render judgment on the basis of the plaintiff's evidence.",
      },
      {
        citation: "Rules of Court, Rule 119, Sec. 23 (Contrast with Criminal Cases)",
        summary:
          "If the demurrer is denied, the accused may present evidence only if it was filed with leave of court. A demurrer filed without leave waives the right to present evidence and submits the case for judgment on the prosecution's evidence.",
      },
      {
        citation: "People v. Sandiganbayan, G.R. No. 174504 (March 21, 2011)",
        summary:
          "In criminal cases, the grant of a demurrer to evidence is tantamount to an acquittal and cannot be appealed because it would place the accused in double jeopardy. It is reviewable only by certiorari under Rule 65 for grave abuse of discretion.",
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
    barBasis: "Rule 113, Sec. 5; 1987 Constitution, Art. III, Secs. 2 & 3(2); Veridiano v. People",
    factPattern:
      "At 10:00 a.m. on Monday, an armed man robbed a pawnshop in Quezon City and fled with several pieces of jewelry. Two days later, acting solely on an unverified tip from a barangay tanod who had not witnessed the robbery, police officers barged into Marco's rented room without a warrant, arrested him while he was sound asleep, and opened his bedside drawer where they seized a luxury watch matching the pawnshop's inventory. Marco was charged with robbery before the Regional Trial Court. During arraignment, without filing any motion to quash or objecting to the manner of his arrest, Marco entered a plea of 'Not Guilty' and proceeded to pre-trial. During trial, Marco's counsel moved to dismiss the case for lack of jurisdiction over Marco's person and simultaneously objected to the admission of the watch in evidence.",
    questionPrompt:
      "How should the RTC rule on Marco's motion to dismiss and his objection to the admissibility of the watch? Explain.",
    suggestedAnswer:
      "The RTC should deny Marco's motion to dismiss for lack of jurisdiction over his person, but sustain his objection and exclude the seized watch from evidence. Under Rule 113, Section 5 of the Rules of Criminal Procedure, Marco's warrantless arrest was illegal because he was merely sleeping when apprehended (not caught in flagrante delicto under Section 5(a)), and the robbery occurred two days earlier with the officers relying solely on an unverified tip rather than personal knowledge of facts indicating he committed an offense that had just been committed (not hot pursuit under Section 5(b)). Nevertheless, by entering a plea of 'Not Guilty' without questioning the legality of his arrest before arraignment, Marco waived any objection to the irregularity of his arrest and voluntarily submitted to the court's jurisdiction over his person. However, as held in People v. Racho and Veridiano v. People, a waiver of an illegal arrest does not carry with it a waiver of the inadmissibility of evidence seized during an unlawful warrantless search incidental to that arrest. Because the watch was obtained through an unconstitutional search, it is inadmissible for any purpose in any proceeding under Article III, Sections 2 and 3(2) of the 1987 Constitution.",
    controllingDoctrines: [
      {
        citation: "Rules of Criminal Procedure, Rule 113, Sec. 5(a)–(b)",
        summary:
          "A warrantless arrest is valid only when the person is caught in flagrante delicto or when an offense has just been committed and the arresting officer has probable cause based on personal knowledge of facts or circumstances that the person committed it.",
      },
      {
        citation: "Veridiano v. People, G.R. No. 200370 (June 7, 2017)",
        summary:
          "Failure to question an illegal warrantless arrest before entering a plea waives objections to jurisdiction over the person, but does not preclude the accused from questioning the admissibility of the evidence seized. The two are separate consequences of an illegal arrest.",
      },
      {
        citation: "People v. Racho, G.R. No. 186529 (August 3, 2010)",
        summary:
          "A waiver of an illegal warrantless arrest does not carry with it a waiver of the inadmissibility of evidence seized during that arrest. The accused was acquitted once the seized drugs were excluded.",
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
    barBasis: "2019 Revised Rules on Evidence, Rule 130, Secs. 37 & 38",
    factPattern:
      "After sustaining three gunshot wounds to the chest in an alley in Davao City, Rafael was rushed to the hospital bleeding heavily and struggling to breathe. When his sister Elena arrived at the emergency room, Rafael gripped her hand and gasped, 'Ate, hindi na ako aabot, mamamatay na ako—si Dario ang bumaril sa akin dahil sa lupa.' Rafael expired twenty minutes later from massive internal hemorrhage. During Dario's trial for murder, the prosecution called Elena to the witness stand to recount Rafael's final statement identifying Dario as his assailant. Dario's counsel objected to Elena's testimony on the ground that she did not witness the shooting and that repeating Rafael's out-of-court statement deprived the defense of the right to cross-examine the declarant.",
    questionPrompt: "Should the trial court admit Elena's testimony? Explain.",
    suggestedAnswer:
      "Yes, the trial court should overrule the objection and admit Elena's testimony as a valid exception to the hearsay rule. Under Rule 130, Section 38 of the 2019 Revised Rules on Evidence (A.M. No. 19-08-15-SC), the declaration of a dying person, made under the consciousness of an impending death, may be received in any case wherein his or her death is the subject of inquiry, as evidence of the cause and surrounding circumstances of such death. All four requisites restated in People v. Gatarin are present here: (1) Rafael's statement directly concerned the cause and circumstances of his death by naming Dario as the shooter and stating the motive; (2) it was made under the consciousness of impending death, shown by his three chest wounds, heavy bleeding, and explicit words that he was dying, followed by his death twenty minutes later; (3) Rafael would have been competent as a witness had he survived; and (4) the statement is offered in a murder prosecution where his death is the very subject of inquiry. Therefore, Elena's testimony is admissible as a dying declaration.",
    controllingDoctrines: [
      {
        citation: "2019 Revised Rules on Evidence (A.M. No. 19-08-15-SC), Rule 130, Sec. 38",
        summary:
          "A dying declaration made under consciousness of impending death is admissible as an exception to the hearsay rule in any case where the declarant's death is the subject of inquiry, as evidence of the cause and surrounding circumstances of such death.",
      },
      {
        citation: "People v. Gatarin, G.R. No. 198022 (April 7, 2014)",
        summary:
          "A dying declaration requires that (a) it concerns the cause and surrounding circumstances of the declarant's death; (b) it is made under a consciousness of impending death; (c) the declarant would have been competent to testify had he or she survived; and (d) it is offered in a case where that death is the subject of inquiry. The statement in Gatarin failed the second requisite and was admitted only as part of the res gestae.",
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
    barBasis: "Rule on the Writ of Amparo (A.M. No. 07-9-12-SC), Sec. 1; Tapuz v. Del Rosario; Canlas v. Napico Homeowners Association",
    factPattern:
      "Members of the Samahan ng mga Magsasaka occupying a five-hectare lot in Laguna received a final notice to vacate and demolish from the court sheriff enforcing a final ejectment judgment in favor of Vista Realty Corporation, a private developer. Claiming that armed private security guards hired by Vista Realty stationed themselves at the perimeter gate, blocked delivery of supplies, and threatened to dismantle their shanties, the farmers' association filed a petition for a writ of amparo before the Court of Appeals. In their petition, they alleged violations of their constitutional rights to life, liberty, and security, and prayed that the appellate court enjoin the demolition and recognize their right to remain in possession of the land.",
    questionPrompt: "Will the petition for a writ of amparo prosper? Explain.",
    suggestedAnswer:
      "No, the petition for a writ of amparo will not prosper. Under Section 1 of the Rule on the Writ of Amparo (A.M. No. 07-9-12-SC), the writ protects the rights to life, liberty and security against violation or threat by a public official or employee, or by a private individual or entity, and it covers extralegal killings and enforced disappearances or threats of them. In Tapuz v. Del Rosario, the Supreme Court held that it is not a writ to protect concerns that are purely property or commercial. In Canlas v. Napico Homeowners Association, the Court held that the threatened demolition of a dwelling by virtue of a final judgment is not among the rights that the writ protects. Here, the farmers ask the court to stop a demolition under a final ejectment judgment and to recognize their possession of the land. The acts of the private guards, namely blocking supplies and threatening to dismantle the shanties, relate to the disputed property. No fact alleged shows a killing, a disappearance, or a real threat to any person's life, liberty or security. If the guards committed crimes, the farmers may pursue ordinary criminal remedies. Therefore, the Court of Appeals should deny the petition.",
    controllingDoctrines: [
      {
        citation: "Rule on the Writ of Amparo (A.M. No. 07-9-12-SC), Sec. 1",
        summary:
          "The petition is available to any person whose right to life, liberty and security is violated or threatened with violation by an unlawful act or omission of a public official or employee, or of a private individual or entity. The writ covers extralegal killings and enforced disappearances or threats thereof.",
      },
      {
        citation: "Tapuz v. Del Rosario, G.R. No. 182484 (June 17, 2008)",
        summary:
          "The writ of amparo is not a writ to protect concerns that are purely property or commercial. Violent incidents that were property-related and focused on the disputed land did not justify it, and it should not substitute for appeal or certiorari.",
      },
      {
        citation: "Canlas v. Napico Homeowners Association, G.R. No. 182795 (June 5, 2008)",
        summary:
          "The threatened demolition of a dwelling by virtue of a final judgment is not covered by the writ of amparo. A claim to the dwelling, despite an adverse final judgment, is not a right to life, liberty and security.",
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
    barBasis: "CPRA (A.M. No. 22-09-01-SC), Canon III, Secs. 49–50 & Canon VI, Sec. 33(g)",
    factPattern:
      "Mateo engaged Atty. Soriano to process the transfer of an inherited parcel of land in Iloilo and entrusted him with ₱350,000 specifically to pay the capital gains tax and documentary stamp tax. Atty. Soriano deposited the ₱350,000 into his personal savings account where he also kept his own law office earnings. When his mother was unexpectedly hospitalized, Atty. Soriano withdrew ₱120,000 from that account to settle the hospital bills, intending to replace the amount once his other retainer fees were collected. Three months later, Mateo discovered that the taxes had never been paid and demanded an accounting and immediate return of his money. After Mateo filed an administrative complaint before the Integrated Bar of the Philippines, Atty. Soriano refunded the full ₱350,000 and argued that the complaint should be dismissed because Mateo suffered no ultimate financial loss.",
    questionPrompt:
      "Is Atty. Soriano administratively liable despite returning the full ₱350,000? Explain.",
    suggestedAnswer:
      "Yes, Atty. Soriano is administratively liable despite his full restitution of the ₱350,000. Under the Code of Professional Responsibility and Accountability (CPRA, A.M. No. 22-09-01-SC), Canon III, Section 49 requires a lawyer to account for client funds immediately upon receipt, to use funds entrusted for a specific purpose only for that purpose, and to return any unused amount promptly upon the client's demand. Section 50 requires a lawyer to keep client funds separate and apart from his or her own. Canon VI, Section 33(g) classifies the misappropriation of a client's funds as a serious offense. Here, Atty. Soriano violated his fiduciary duties twice: first, by commingling Mateo's ₱350,000 with his personal earnings in his own savings account; and second, by diverting ₱120,000 of the tax funds to pay personal hospital bills instead of the declared tax obligations. His later refund does not erase these violations. Under Canon VI, Section 38, the return of the amounts owed is only a mitigating circumstance that the Court may consider in fixing the penalty. Therefore, the complaint should not be dismissed, and Atty. Soriano is administratively liable.",
    controllingDoctrines: [
      {
        citation: "Code of Professional Responsibility and Accountability (A.M. No. 22-09-01-SC), Canon III, Secs. 49–50",
        summary:
          "A lawyer must promptly account for client funds, use entrusted money strictly for the client's declared purpose, and keep client funds separate and apart from personal funds.",
      },
      {
        citation: "CPRA, Canon VI, Secs. 33(g), 37 & 38",
        summary:
          "Misappropriating a client's funds or properties is a serious offense. The sanctions are disbarment, suspension for more than six months, revocation of the notarial commission with disqualification for at least two years, a fine exceeding ₱100,000, or a combination of these. Return of the amounts owed is only a mitigating circumstance.",
      },
      {
        citation: "Lizada v. Tecson, A.C. No. 14203 (February 18, 2025)",
        summary:
          "The duty to account for client funds is part of a lawyer's duty of fidelity. A lawyer who misappropriated his clients' just compensation was disbarred for gross misconduct under Section 33(a) and misappropriation under Section 33(g) of the CPRA.",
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
    barBasis: "CPRA (A.M. No. 22-09-01-SC), Canon II, Secs. 14, 19, 37 & 42",
    factPattern:
      "While serving as defense counsel in a widely publicized syndicated estafa trial pending before the Regional Trial Court of Pasig City, Atty. Valerio hosted a ten-minute public livestream on his personal TikTok and Facebook accounts. During the broadcast, he held up copies of prosecution witnesses' judicial affidavits, declared that the presiding judge was 'obviously biased and beholden to the complainants,' called the pending prosecution 'a fabricated scam that any honest judge would throw out tomorrow,' and urged his thousands of followers to flood the court's official email and social media pages to demand his client's immediate acquittal. Ordered by the court to explain why he should not be disciplined, Atty. Valerio invoked his constitutional right to freedom of speech and contended that his remarks were posted on his personal accounts outside courtroom hours.",
    questionPrompt:
      "Are Atty. Valerio's defenses meritorious? Explain.",
    suggestedAnswer:
      "No, Atty. Valerio's defenses have no merit, and he is administratively liable under the Code of Professional Responsibility and Accountability (CPRA). Under the sub judice rule in Canon II, Section 19, a lawyer shall not use any forum or medium to comment or publicize opinion on a pending proceeding that may cause a pre-judgment, sway public perception so as to impede, obstruct, or influence the decision of the court, impute improper motives against any of its members, or create a widespread perception of guilt or innocence before a final decision. Section 14 requires grievances against a judge to be brought only through the appropriate remedy and before the proper authorities. Section 37 requires that online posts, whether public or restricted, uphold the dignity of the legal profession and maintain respect for the law. Section 42 prohibits communicating with an officer of a court through social media, directly or indirectly, to influence the performance of official duties. Here, Atty. Valerio discussed pending evidence, called the prosecution a fabricated scam, accused the judge of bias without proof, and urged his followers to flood the court's pages to demand an acquittal. That he used personal accounts after office hours does not matter, because Section 19 covers any forum or medium. Freedom of speech is not a defense either: statements intended to pressure judges to decide a pending case in a particular way are excluded from its protection, as the Supreme Court stated in the contempt case against Lorraine Badoy (A.M. No. 22-09-16-SC). Therefore, he may be disciplined.",
    controllingDoctrines: [
      {
        citation: "Code of Professional Responsibility and Accountability (A.M. No. 22-09-01-SC), Canon II, Sec. 19",
        summary:
          "Under the sub judice rule, a lawyer shall not use any forum or medium to comment or publicize opinion on a pending proceeding that may cause a pre-judgment, sway public perception so as to influence the decision, impute improper motives against members of the court, or create a widespread perception of guilt or innocence before a final decision.",
      },
      {
        citation: "CPRA, Canon II, Secs. 14, 37 & 42",
        summary:
          "Grievances against a judge must be raised only through the appropriate remedy and before the proper authorities (Section 14). Online posts, whether public or restricted, must uphold the dignity of the profession (Section 37). A lawyer shall not communicate through social media, directly or indirectly, with an officer of a court to influence official duties (Section 42).",
      },
      {
        citation: "Re: Post of Atty. Erwin Erfe on Social Media, A.M. No. 23-07-26-SC (February 27, 2024)",
        summary:
          "A lawyer's Facebook post accusing the Court of judicial tyranny over a pending matter violated Sections 2, 14 and 19 of Canon II. Violation of the sub judice rule is a less serious offense under Canon VI, Section 34(j).",
      },
      {
        citation: "Re: Statements Made by Lorraine Marie T. Badoy, A.M. No. 22-09-16-SC (August 15, 2023)",
        summary:
          "Statements intended to pressure judges to decide a pending case in a particular way are excluded from the guarantee of free speech. Facebook posts attacking a judge over a pending case were punished as indirect contempt.",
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
    barBasis: "2004 Rules on Notarial Practice, Rule IV, Sec. 2(b) & CPRA, Canon VI, Sec. 33(p)",
    factPattern:
      "Hector brought a pre-signed Deed of Absolute Sale covering a conjugal condominium unit to his longtime friend, Atty. Mendoza, a commissioned notary public in Mandaluyong City. The deed bore the purported signatures of Hector and his wife, Clarissa, as sellers. Hector explained that Clarissa was currently working in Singapore and had signed the instrument before leaving, and handed Atty. Mendoza a photocopy of Clarissa's passport. Trusting his friend's assurance and believing he recognized Clarissa's signature from past dealings, Atty. Mendoza notarized the deed and certified in the acknowledgment that both spouses personally appeared before him. When Clarissa returned to the Philippines and discovered that her signature had been forged, she filed an administrative complaint against Atty. Mendoza, who pleaded good faith and honest reliance on a close friend.",
    questionPrompt:
      "Should Atty. Mendoza be held administratively liable? Explain.",
    suggestedAnswer:
      "Yes, Atty. Mendoza should be held administratively liable under the 2004 Rules on Notarial Practice and the Code of Professional Responsibility and Accountability (CPRA). Rule IV, Section 2(b) of the 2004 Rules on Notarial Practice (A.M. No. 02-8-13-SC) prohibits a notarial act if the signatory is not in the notary's presence personally at the time of the notarization and is not personally known to the notary or identified through competent evidence of identity. In Ascaño v. Panem, the Supreme Court read these as grounds that may each bar notarization, so knowing the signatory does not excuse the signatory's absence. Under Canon VI, Section 33(p) of the CPRA, a violation of the notarial rules, other than reportorial requirements, is a serious offense when attended by bad faith. Here, Atty. Mendoza knew that Clarissa was in Singapore, yet he certified that both spouses personally appeared before him. His reliance on Hector's word, a familiar signature and a photocopy of a passport cannot replace her appearance. His plea of good faith fails because he knowingly certified a false fact. Personal appearance matters because it allows the notary to verify the signature and converts a private document into a public one. Therefore, he is administratively liable, and the Court may suspend him from the practice of law, revoke his notarial commission, and disqualify him from being commissioned as a notary public under Canon VI, Section 37.",
    controllingDoctrines: [
      {
        citation: "2004 Rules on Notarial Practice (A.M. No. 02-8-13-SC), Rule IV, Sec. 2(b)",
        summary:
          "A notarial act shall not be performed if the signatory is not in the notary's presence personally at the time of the notarization and is not personally known to the notary or identified through competent evidence of identity.",
      },
      {
        citation: "Ascaño v. Panem, A.C. No. 13287 (June 21, 2023)",
        summary:
          "A notary is prohibited from notarizing if the signatory is not present, and/or is not personally known or identified through competent evidence of identity. A notary who violated the rules in bad faith was suspended from practice, had his commission revoked, and was disqualified as a notary for two years.",
      },
      {
        citation: "CPRA (A.M. No. 22-09-01-SC), Canon II, Sec. 1; Canon III, Sec. 2; Canon VI, Secs. 33(p) & 37",
        summary:
          "A lawyer shall not engage in dishonest or deceitful conduct and shall obey the law. Violation of the notarial rules, except reportorial requirements, is a serious offense when attended by bad faith. It may be punished by disbarment, suspension for more than six months, revocation of commission and disqualification for at least two years, or a fine.",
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
    barBasis: "Rules of Court, Rule 137, Sec. 1; Civil Code, Art. 966",
    factPattern:
      "A civil action for annulment of title was raffled to Branch 42 of the Regional Trial Court of Bacolod City, presided over by Judge Victor Reyes. During the initial hearing, the defendant discovered that the plaintiff's lead counsel, Atty. Paolo Reyes, is Judge Reyes's first cousin. The defendant immediately filed a motion asking Judge Reyes to disqualify himself from hearing the case. Judge Reyes denied the motion in open court, stating that he and Atty. Paolo Reyes had not spoken socially in over three years, that he was fully capable of deciding the case objectively based solely on the evidence, and that stepping down from a case is purely a matter of judicial discretion.",
    questionPrompt: "Was Judge Reyes correct in denying the motion? Explain.",
    suggestedAnswer:
      "No, Judge Reyes was incorrect in denying the motion because his disqualification is mandatory, not discretionary. Under the first paragraph of Rule 137, Section 1 of the Rules of Court, no judge shall sit in any case in which he is related to either party within the sixth degree of consanguinity or affinity, or to counsel within the fourth degree, computed according to the rules of civil law, without the written consent of all parties in interest signed by them and entered upon the record. Under Article 966 of the Civil Code, a first cousin is four degrees removed, so Atty. Paolo Reyes is within the prohibited degree. In Alzate v. Alzate, the Supreme Court held that inhibition on a ground listed in this paragraph is compulsory and not merely discretionary. Discretion applies only to voluntary inhibition for just or valid reasons other than those listed. Judge Reyes therefore had no discretion to retain the case despite his personal assurance of impartiality or lack of recent contact with his cousin, absent the written consent of all parties. Therefore, Judge Reyes must inhibit himself from the case.",
    controllingDoctrines: [
      {
        citation: "Rules of Court, Rule 137, Sec. 1 (Mandatory Disqualification vs. Voluntary Inhibition)",
        summary:
          "A judge is mandatorily disqualified from sitting in a case where he is related to a party within the 6th civil degree or to counsel within the 4th civil degree of consanguinity or affinity, unless all parties give signed written consent entered upon the record; discretion applies only to voluntary inhibition for other just or valid reasons.",
      },
      {
        citation: "Alzate v. Alzate, A.M. No. RTJ-25-099 (August 5, 2025)",
        summary:
          "Where a ground under the first paragraph of Rule 137, Section 1 exists, the judge's inhibition is not merely discretionary but compulsory. A judge who heard a case in which his wife had acted as counsel was held guilty of gross ignorance of the law or procedure.",
      },
      {
        citation: "Civil Code, Art. 966",
        summary:
          "In the collateral line, degrees are counted by ascending to the common ancestor and then descending to the other person. A first cousin is four degrees removed.",
      },
      {
        citation: "2025 Code of Judicial Conduct and Accountability (A.M. No. 25-04-04-SC)",
        summary:
          "This Code took effect on December 21, 2025 and applies to all incumbent justices and judges. It is now the governing code of conduct for judges, in place of the 2004 New Code of Judicial Conduct.",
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
