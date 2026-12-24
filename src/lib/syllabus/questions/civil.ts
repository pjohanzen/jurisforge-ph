import type { ExamQuestion } from "@/types/exam";

const CUTOFF = "June 30, 2026 SC Bar Cut-Off";

export const civilExtraQuestions: ExamQuestion[] = [
  {
    id: "civil-004",
    spjiSubjectId: "civil",
    subject: "Civil Law",
    topic: "Persons & Family Relations · Psychological Incapacity (Art. 36)",
    yearLevel: "1L",
    mode: "LAW_SCHOOL",
    difficulty: "1L_FOUNDATION",
    cutOffLabel: CUTOFF,
    sourceType: "PRACTICE_LAB",
    sourceLabel: "Original practice problem",
    barBasis: "Family Code Art. 36 & Tan-Andal v. Andal (2021)",
    timeLimitSeconds: 720,
    factPattern:
      "After eight years of marriage, Clarissa filed a petition before the Regional Trial Court to declare her marriage to Marco void from the beginning. During trial, Clarissa did not present any psychiatrist or psychologist to testify on Marco's mental state. Instead, she, Marco's older sister, and their longtime family friend testified in detail that even before the wedding, Marco had been chronically unable to hold steady employment, repeatedly abandoned his family for months to gamble away household funds, and treated his marital and parental duties with total indifference despite repeated family interventions. The Office of the Solicitor General opposed the petition, arguing that the case must be dismissed because no medical expert examined Marco or diagnosed him with a clinical personality disorder. Finding the lay testimonies clear and convincing, the RTC granted the petition.",
    questionPrompt:
      "Did the RTC err in granting the petition without expert medical testimony? Explain.",
    suggestedAnswer:
      "No, the RTC did not err in granting the petition despite the absence of expert medical testimony. Under Article 36 of the Family Code, as definitively clarified by the Supreme Court in Tan-Andal v. Andal (G.R. No. 196359, May 11, 2021), psychological incapacity is a legal concept rather than a medical or clinical one; it does not require a medically identified mental or personality disorder, nor is the testimony of a psychiatrist or psychologist mandatory. Ordinary witnesses who have been present in the life of the spouses before the marriage may testify on behaviors they consistently observed, provided the totality of evidence clearly and convincingly establishes gravity, juridical antecedence, and legal incurability (enduring and persistent relative to a specific partner). Here, the corroborated testimonies of Clarissa, Marco's sister, and a longtime family friend established Marco's deep-seated, pre-marital, and persistent inability to assume essential marital obligations. Hence, the RTC properly granted the petition.",
    controllingDoctrines: [
      {
        citation: "Family Code Art. 36; Tan-Andal v. Andal, G.R. No. 196359 (May 11, 2021)",
        summary:
          "Psychological incapacity is a legal, not medical, concept; expert psychiatric testimony is not required if lay testimony clearly and convincingly proves gravity, juridical antecedence, and legal incurability.",
      },
    ],
    materialFacts: [
      "Clarissa presented no psychiatrist or psychologist at trial",
      "Clarissa, Marco's sister, and a longtime family friend testified on pre-marital and continuing behaviors",
      "Marco chronically failed to work, abandoned his family, and gambled away household funds",
      "OSG opposed the petition for lack of clinical diagnosis by a medical expert",
    ],
  },
  {
    id: "civil-005",
    spjiSubjectId: "civil",
    subject: "Civil Law",
    topic: "Persons & Family Relations · Property Regime of Void Marriages (Arts. 147 & 148)",
    yearLevel: "1L",
    mode: "LAW_SCHOOL",
    difficulty: "1L_FOUNDATION",
    cutOffLabel: CUTOFF,
    sourceType: "PRACTICE_LAB",
    sourceLabel: "Original practice problem",
    barBasis: "Family Code Arts. 147 & 148",
    timeLimitSeconds: 720,
    factPattern:
      "In 2016, while still legally married to his estranged wife Elena, Roberto began living exclusively with Bianca in a townhouse in Quezon City. During their seven-year cohabitation, Roberto purchased a condominium unit in Pasig City entirely from his corporate salary, while Bianca left her job to manage their household and raise their two children. When Roberto died in 2023, Bianca filed a claim asserting one-half ownership over the Pasig condominium, contending that her full-time care of the home and children constituted an equal contribution to its acquisition. Elena opposed Bianca's claim and submitted proof that her prior marriage to Roberto had never been annulled or dissolved.",
    questionPrompt:
      "Is Bianca entitled to a one-half share in the Pasig condominium? Explain.",
    suggestedAnswer:
      "No, Bianca is not entitled to a one-half share in the Pasig condominium. Under Article 148 of the Family Code, which governs cohabitation between parties who suffer from a legal impediment to marry each other—such as an existing prior marriage—only properties acquired through their actual joint contribution of money, property, or industry are owned in common in proportion to their respective contributions. Unlike Article 147, which applies only when both parties are capacitated to marry each other, Article 148 does not recognize care and maintenance of the family and household as an actual contribution, and the share of a party who is validly married to another accrues to the absolute community or conjugal partnership of that existing marriage. Here, Roberto had a subsisting marriage to Elena throughout his cohabitation with Bianca, and the condominium was purchased solely from Roberto's salary without any monetary or material contribution from Bianca. Therefore, Bianca acquired no co-ownership share in the Pasig condominium, which instead belongs to Roberto's existing marital property regime with Elena.",
    controllingDoctrines: [
      {
        citation: "Family Code Art. 148 (in contrast with Art. 147)",
        summary:
          "In adulterous or bigamous cohabitation where a legal impediment exists, only actual joint contribution of money, property, or industry creates co-ownership; domestic care alone does not suffice.",
      },
      {
        citation: "Agapay v. Palang, G.R. No. 116668 (July 28, 1997)",
        summary:
          "Without proof of actual contribution under Art. 148, a paramour cannot claim co-ownership over property acquired during the illicit union, and the married partner's share accrues to the subsisting marriage.",
      },
    ],
    materialFacts: [
      "Roberto remained legally married to Elena during his cohabitation with Bianca",
      "Roberto bought the Pasig condominium solely with his corporate salary",
      "Bianca stopped working to manage the household and care for their children",
      "Elena proved her marriage to Roberto was never dissolved",
    ],
  },
  {
    id: "civil-006",
    spjiSubjectId: "civil",
    subject: "Civil Law",
    topic: "Obligations & Contracts · Fortuitous Event & Concurrent Negligence (Art. 1174)",
    yearLevel: "1L",
    mode: "LAW_SCHOOL",
    difficulty: "1L_FOUNDATION",
    cutOffLabel: CUTOFF,
    sourceType: "PRACTICE_LAB",
    sourceLabel: "Original practice problem",
    barBasis: "Civil Code Art. 1174 & Nakpil & Sons v. CA",
    timeLimitSeconds: 720,
    factPattern:
      "Luzon Cold Logistics Inc. contracted to transport five tons of temperature-sensitive vaccines for MedCare Pharma from Manila to Legazpi City on a fixed delivery date. Although weather advisories had warned two days earlier that a severe typhoon would strike the Bicol region, Luzon Cold Logistics dispatched an aging refrigerated truck with bald tires and a defective cooling seal, and directed its driver to take a flood-prone coastal road instead of the elevated national highway. Midway through the trip, flash floods from the typhoon inundated the coastal road, the truck skidded and stalled, and the entire shipment of vaccines spoiled. When MedCare Pharma demanded indemnification, Luzon Cold Logistics disclaimed liability, insisting that the typhoon was beyond human control.",
    questionPrompt:
      "Is Luzon Cold Logistics Inc. exempt from liability for the loss of the vaccines? Explain.",
    suggestedAnswer:
      "No, Luzon Cold Logistics Inc. is not exempt from liability for the spoiled vaccines. Under Article 1174 of the Civil Code, a debtor is exempt from liability for a fortuitous event only when four requisites concur: (1) the cause is independent of the debtor's will; (2) the event is unforeseeable or unavoidable; (3) the event renders normal fulfillment impossible; and (4) the debtor is free from any participation in, or aggravation of, the resulting injury. As held in Nakpil & Sons v. Court of Appeals (G.R. No. L-47851, October 3, 1986), when the negligence of a person concurs with an act of God in producing a loss, such person is not exempt from liability. Here, despite prior typhoon warnings, Luzon Cold Logistics dispatched an unroadworthy truck with bald tires and a defective cooling seal along a flood-prone coastal route. Because its concurrent negligence contributed to and aggravated the loss, Luzon Cold Logistics remains liable for damages.",
    controllingDoctrines: [
      {
        citation: "Civil Code Art. 1174",
        summary:
          "Except where the law expressly provides, the parties stipulate, or the nature of the obligation requires the assumption of risk, no person is responsible for events that could not be foreseen or, though foreseen, were inevitable. A debtor whose own negligence contributed to the loss cannot invoke this exemption (Nakpil).",
      },
      {
        citation: "Juan F. Nakpil & Sons v. Court of Appeals, G.R. No. L-47851 (Oct. 3, 1986)",
        summary:
          "To be exempt due to caso fortuito, the obligor must be completely free from any participation in or aggravation of the injury; human negligence mingling with an act of God negates exemption.",
      },
    ],
    materialFacts: [
      "Typhoon warnings were issued two days before dispatch",
      "Carrier dispatched an aging truck with bald tires and a defective cooling seal",
      "Driver was directed to take a flood-prone coastal road instead of the elevated highway",
      "Flash floods stalled the truck and spoiled the vaccine shipment",
    ],
  },
  {
    id: "civil-007",
    spjiSubjectId: "civil",
    subject: "Civil Law",
    topic: "Obligations & Contracts · Statute of Frauds & Partial Execution (Art. 1403[2])",
    yearLevel: "1L",
    mode: "SC_BAR",
    difficulty: "BAR_STANDARD",
    cutOffLabel: CUTOFF,
    sourceType: "PRACTICE_LAB",
    sourceLabel: "Original practice problem",
    barBasis: "Civil Code Arts. 1403(2)(e) & 1405",
    timeLimitSeconds: 720,
    factPattern:
      "In March 2024, Mang Tomas verbally agreed to sell his 300-square-meter residential lot in Bulacan to his neighbor Liza for ₱1,200,000, without putting the agreement in writing. Relying on their verbal deal, Liza paid Mang Tomas ₱400,000 as down payment, took possession of the lot with his consent, and built a concrete perimeter fence and a small store thereon. Two months later, Mang Tomas received a higher offer of ₱1,800,000 from a real estate developer and refused to execute a deed of sale or accept Liza's tender of the ₱800,000 balance. When Liza sued for specific performance, Mang Tomas moved to dismiss the complaint on the ground that an oral contract for the sale of real property cannot be enforced in court.",
    questionPrompt:
      "Should the trial court grant Mang Tomas's motion to dismiss? Explain.",
    suggestedAnswer:
      "No, the trial court should deny Mang Tomas's motion to dismiss. While Article 1403(2)(e) of the Civil Code (Statute of Frauds) requires an agreement for the sale of real property to be in writing to be enforceable by action, settled jurisprudence holds that the Statute of Frauds applies exclusively to purely executory contracts and not to those that have been partially or completely executed. Moreover, under Article 1405 of the Civil Code, contracts infringing the Statute of Frauds are ratified by the acceptance of benefits under them. Here, the oral sale was partially executed and ratified when Mang Tomas accepted Liza's ₱400,000 down payment and allowed her to take possession and introduce improvements on the lot. Thus, the oral sale is taken out of the Statute of Frauds, and Liza may prove it by parol evidence and compel specific performance.",
    controllingDoctrines: [
      {
        citation: "Civil Code Arts. 1403(2)(e) & 1405",
        summary:
          "The Statute of Frauds applies only to executory contracts; partial performance and acceptance of benefits ratify an oral sale of real property and render it enforceable.",
      },
      {
        citation: "Ortega v. Leonardo, G.R. No. L-11311 (May 28, 1958)",
        summary:
          "The Statute of Frauds does not bar an oral sale of land that has been partially performed; partial performance is not limited to payment of part of the price and includes possession, valuable improvements made with the vendor's knowledge, and similar acts referable to the contract.",
      },
    ],
    materialFacts: [
      "Mang Tomas verbally agreed to sell his Bulacan lot to Liza for ₱1,200,000",
      "Liza paid ₱400,000 as down payment which Mang Tomas accepted",
      "Liza took possession with Mang Tomas's consent and built a fence and store",
      "Mang Tomas refused the ₱800,000 balance after receiving a higher offer",
    ],
  },
  {
    id: "civil-008",
    spjiSubjectId: "civil",
    subject: "Civil Law",
    topic: "Property · Builder in Good Faith & Landowner's Options (Art. 448)",
    yearLevel: "2L",
    mode: "LAW_SCHOOL",
    difficulty: "BAR_STANDARD",
    cutOffLabel: CUTOFF,
    sourceType: "PRACTICE_LAB",
    sourceLabel: "Original practice problem",
    barBasis: "Civil Code Art. 448 & Depra v. Dumlao",
    timeLimitSeconds: 720,
    factPattern:
      "Honestly believing that a vacant 250-square-meter parcel in Laguna was covered by the title he inherited from his father, Paolo secured municipal building permits and constructed a ₱2,500,000 two-story house on the lot. A subsequent relocation survey revealed that the lot actually belonged to his neighbor, Diana, under a title registered decades earlier. Diana immediately sued to compel Paolo to demolish the house at his own expense and vacate the land, whereas Paolo countered by demanding that Diana be ordered to sell the lot to him at fair market value. Both parties stipulated that Paolo had no knowledge of any flaw in his supposed title when he built the house.",
    questionPrompt:
      "Are Diana's demand for demolition and Paolo's demand to compel the sale of the land legally tenable? Explain.",
    suggestedAnswer:
      "No, neither Diana's demand for immediate demolition nor Paolo's demand to compel the sale of the land is legally tenable. Under Article 448 of the Civil Code, when a person builds on another's land in good faith, the option belongs exclusively to the landowner—not the builder—who may choose only between two remedies: (1) to appropriate the building as her own after paying the builder the indemnity provided in Articles 546 and 548, with the builder retaining possession until paid; or (2) to oblige the builder to pay the price of the land, unless its value is considerably more than that of the building, in which case the builder shall pay reasonable rent. As held in Depra v. Dumlao (G.R. No. L-57348, May 16, 1985), the landowner cannot refuse both options and demand demolition as a first recourse, nor can the builder force the landowner to sell the land. Here, because Paolo built in good faith, Diana must first exercise her statutory choice under Article 448; demolition may only be sought if Diana elects to sell the land and Paolo fails to pay its price.",
    controllingDoctrines: [
      {
        citation: "Civil Code Arts. 448, 546 & 548",
        summary:
          "The landowner has the exclusive option either to appropriate the improvement upon paying indemnity or to compel the builder in good faith to buy the land (or pay rent if the land is considerably more valuable).",
      },
      {
        citation: "Depra v. Dumlao, G.R. No. L-57348 (May 16, 1985)",
        summary:
          "Neither immediate demolition by the landowner nor forced sale by the builder in good faith is permitted under Art. 448; the landowner must first exercise one of the two statutory options.",
      },
    ],
    materialFacts: [
      "Paolo built a ₱2,500,000 house honestly believing the lot was covered by his inherited title",
      "Relocation survey showed the lot belonged to neighbor Diana",
      "Diana sued for immediate demolition at Paolo's expense",
      "Paolo demanded that Diana be compelled to sell the land to him",
    ],
  },
  {
    id: "civil-009",
    spjiSubjectId: "civil",
    subject: "Civil Law",
    topic: "Torts & Damages · Medical Negligence & Res Ipsa Loquitur",
    yearLevel: "2L",
    mode: "LAW_SCHOOL",
    difficulty: "BAR_STANDARD",
    cutOffLabel: CUTOFF,
    sourceType: "PRACTICE_LAB",
    sourceLabel: "Original practice problem",
    barBasis: "Civil Code Art. 2176, Ramos v. CA & PSI v. Agana",
    timeLimitSeconds: 720,
    factPattern:
      "Marisa underwent a routine appendectomy performed by Dr. Reyes, an accredited consultant surgeon, inside an operating room owned and staffed by St. Jude Medical Center. Three weeks after her discharge, Marisa developed severe abdominal pain and infection, prompting an emergency scan and corrective surgery at another hospital that extracted a surgical gauze pad left inside her abdominal cavity. Marisa sued Dr. Reyes and St. Jude Medical Center for damages, submitting her medical charts and the second surgeon's operative report, but without presenting an independent medical expert to testify on the professional standard of surgical care. Dr. Reyes moved to dismiss, contending that negligence in a medical procedure cannot be established without expert medical testimony.",
    questionPrompt:
      "Is Dr. Reyes's contention that expert medical testimony is indispensable to prove his negligence meritorious? Explain.",
    suggestedAnswer:
      "No, Dr. Reyes's contention is unmeritorious because expert medical testimony is not indispensable where the doctrine of res ipsa loquitur applies. Under Ramos v. Court of Appeals (G.R. No. 124354, December 29, 1999), in relation to Article 2176 of the Civil Code, when res ipsa loquitur applies the need for expert medical testimony is dispensed with, and the doctrine applies when: (1) the accident is of a kind which ordinarily does not occur in the absence of negligence; (2) it is caused by an instrumentality within the exclusive control of the defendant; and (3) the possibility of contributing conduct by the plaintiff is eliminated. Ramos lists the leaving of a foreign object in a patient's body after an operation among the classic applications, and Professional Services, Inc. v. Agana (G.R. No. 126297, January 31, 2007) holds that leaving sponges or other foreign substances in the wound after the incision is closed is at least prima facie negligence by the operating surgeon. Here, Marisa was under anesthesia, the surgical gauze was within the exclusive control of Dr. Reyes and the operating team, and she could not have contributed to the error; hence, expert medical testimony is unnecessary, and the burden shifts to Dr. Reyes to prove due care.",
    controllingDoctrines: [
      {
        citation: "Professional Services, Inc. v. Agana, G.R. No. 126297 (Jan. 31, 2007)",
        summary:
          "Leaving sponges or other foreign substances in the wound after the incision is closed is at least prima facie negligence by the operating surgeon. Res ipsa loquitur was held inapplicable to a second doctor who did not control the instrumentality.",
      },
      {
        citation: "Ramos v. Court of Appeals, G.R. No. 124354 (Dec. 29, 1999); Civil Code Art. 2176",
        summary:
          "Res ipsa loquitur applies when the injury does not ordinarily occur without negligence, the instrumentality is under defendant's exclusive control, and contributing conduct by the patient is eliminated; when it applies, expert medical testimony is dispensed with.",
      },
    ],
    materialFacts: [
      "Dr. Reyes performed a routine appendectomy on Marisa at St. Jude Medical Center",
      "A surgical gauze pad was discovered and removed from Marisa's abdomen three weeks later",
      "Marisa presented medical charts and the second operative report without an independent medical expert",
      "Dr. Reyes argued that expert testimony is indispensable to prove medical negligence",
    ],
  },
  {
    id: "civil-010",
    spjiSubjectId: "civil",
    subject: "Civil Law",
    topic: "Succession · Preterition of a Compulsory Heir in the Direct Line (Art. 854)",
    yearLevel: "BAR",
    mode: "SC_BAR",
    difficulty: "BAR_STANDARD",
    cutOffLabel: CUTOFF,
    sourceType: "PRACTICE_LAB",
    sourceLabel: "Original practice problem",
    barBasis: "Civil Code Art. 854 & Nuguid v. Nuguid",
    timeLimitSeconds: 720,
    factPattern:
      "Don Alfredo, a widower, died leaving a net estate worth ₱12,000,000 and two legitimate children, Rafael and Sofia. In his duly probated notarial will, Don Alfredo instituted Rafael as sole heir to his entire estate and bequeathed a ₱1,000,000 cash legacy to his longtime driver, Mang Arturo, without mentioning Sofia anywhere in the instrument. During his lifetime, Don Alfredo had never given Sofia any property or advance by way of donation. Sofia assailed the will's dispositions, asserting that both Rafael's institution as sole heir and Mang Arturo's legacy must be invalidated in full so that the entire ₱12,000,000 estate will pass by intestate succession.",
    questionPrompt:
      "How should Don Alfredo's ₱12,000,000 estate be distributed? Explain.",
    suggestedAnswer:
      "Mang Arturo shall receive his ₱1,000,000 legacy, while the remaining ₱11,000,000 shall be divided equally between Rafael and Sofia at ₱5,500,000 each. Under Article 854 of the Civil Code, the preterition or total omission of a compulsory heir in the direct line—whether living at the time of the execution of the will or born after the testator's death—annuls the institution of heir, but devises and legacies remain valid insofar as they are not inofficious. Unlike imperfect disinheritance under Article 918, which merely reduces the institution to satisfy the legitime, preterition completely annuls the institution of heir and opens intestate succession as to the undisposed remainder. Here, Sofia is a legitimate child (a compulsory heir in the direct descending line) who was totally omitted from the will and received nothing inter vivos, resulting in preterition. Consequently, Rafael's institution as sole heir is annulled in full; however, Mang Arturo's ₱1,000,000 legacy is well within the ₱6,000,000 free portion (since the combined legitime of the two legitimate children is one-half of the ₱12,000,000 estate, or ₱6,000,000) and is therefore valid, leaving the balance of ₱11,000,000 to be inherited equally by Rafael and Sofia by intestacy.",
    controllingDoctrines: [
      {
        citation: "Civil Code Art. 854",
        summary:
          "Preterition of a compulsory heir in the direct line annuls the institution of heir in its entirety, but devises and legacies remain valid insofar as they are not inofficious.",
      },
      {
        citation: "Nuguid v. Nuguid, G.R. No. L-23445 (June 23, 1966)",
        summary:
          "Where preterition occurs, the institution of heir is totally annulled and intestate succession ensues for the estate not covered by valid, non-inofficious legacies or devises.",
      },
    ],
    materialFacts: [
      "Don Alfredo left a ₱12,000,000 net estate and two legitimate children, Rafael and Sofia",
      "The will instituted Rafael as sole heir and gave a ₱1,000,000 cash legacy to Mang Arturo",
      "Sofia was completely omitted from the will and received no inter vivos donations",
      "Sofia sought to invalidate both Rafael's institution and Mang Arturo's legacy",
    ],
  },
  {
    id: "civil-011",
    spjiSubjectId: "civil",
    subject: "Civil Law",
    topic: "Succession · Holographic Will & Unauthenticated Alterations (Arts. 810 & 814)",
    yearLevel: "BAR",
    mode: "SC_BAR",
    difficulty: "CURVEBALL",
    cutOffLabel: CUTOFF,
    sourceType: "PRACTICE_LAB",
    sourceLabel: "Original practice problem",
    barBasis: "Civil Code Arts. 810 & 814; Ajero v. CA & Kalaw v. Relova",
    timeLimitSeconds: 720,
    factPattern:
      "Esteban, a bachelor with no compulsory heirs, executed a handwritten will entirely written, dated, and signed in his own hand containing three separate dispositions: a house in Baguio to his sister Clara, a parcel of riceland in Pangasinan to his brother Mateo, and a condominium unit in Makati to his nephew Gabriel. A year later, Esteban crossed out Gabriel's name in the third disposition, wrote the name of his niece Bianca above it, and placed only his initials 'E.M.' beside the change. Upon Esteban's death, Gabriel opposed the probate of the entire will, arguing that the unauthenticated alteration rendered the whole instrument void.",
    questionPrompt:
      "Should the probate court disallow the entire will, and how should the third disposition be treated? Explain.",
    suggestedAnswer:
      "No, the probate court should admit the will to probate as to the uncancelled dispositions, but the unauthenticated insertion in favor of Bianca is invalid. Under Article 810 of the Civil Code, a holographic will is valid if entirely written, dated, and signed by the hand of the testator himself, and under Article 814, any insertion, cancellation, erasure, or alteration must be authenticated by the testator's full signature—mere initials do not suffice. As held in Ajero v. Court of Appeals (G.R. No. 106720, September 15, 1994), failure to comply with Article 814 does not invalidate the entire holographic will, which remains valid as to its other unaltered dispositions; this is distinct from Kalaw v. Relova (G.R. No. L-40207, September 28, 1984), where the entire will was voided only because it contained a single sole disposition. Here, Esteban's initials 'E.M.' fail to authenticate the substitution of Bianca under Article 814, rendering the insertion in her favor void while the original dispositions to Clara and Mateo remain valid and enforceable. Whether the condominium stays with Gabriel or passes by intestacy is not settled by these cases: Ajero states only that lack of authentication results in disallowance of the change, while Kalaw declined to give effect to the will as first written because doing so would disregard the testator's change of mind. Either way, the will as a whole must be allowed to probate.",
    controllingDoctrines: [
      {
        citation: "Civil Code Arts. 810 & 814; Ajero v. Court of Appeals, G.R. No. 106720 (Sept. 15, 1994)",
        summary:
          "Unauthenticated alterations in a holographic will require the testator's full signature (not mere initials); noncompliance invalidates only the unauthenticated change, not the entire will.",
      },
      {
        citation: "Kalaw v. Relova, G.R. No. L-40207 (Sept. 28, 1984)",
        summary:
          "An unauthenticated alteration voids the entire holographic will only when it affects the sole substantial disposition therein.",
      },
    ],
    materialFacts: [
      "Esteban's will was entirely written, dated, and signed in his own hand",
      "The will contained three separate dispositions to Clara, Mateo, and Gabriel",
      "Esteban crossed out Gabriel's name, inserted Bianca, and placed only his initials 'E.M.'",
      "Gabriel opposed probate of the entire will due to the unauthenticated alteration",
    ],
  },
  {
    id: "civil-012",
    spjiSubjectId: "civil",
    subject: "Civil Law",
    topic: "Land Titles & Deeds · Forged Deed & Innocent Purchaser for Value (P.D. 1529 Sec. 53)",
    yearLevel: "BAR",
    mode: "SC_BAR",
    difficulty: "BAR_STANDARD",
    cutOffLabel: CUTOFF,
    sourceType: "PRACTICE_LAB",
    sourceLabel: "Original practice problem",
    barBasis: "P.D. No. 1529 Secs. 53 & 95; Fule v. Legare",
    timeLimitSeconds: 720,
    factPattern:
      "While registered owner Ernesto was working abroad, his nephew Bruno stole the owner's duplicate Transfer Certificate of Title to Ernesto's vacant lot in Cavite, forged a Deed of Absolute Sale in Bruno's own favor, and succeeded in having a new clean TCT issued in Bruno's name by the Registry of Deeds. Bruno then offered the lot for sale to Veronica, who inspected the vacant property, verified the authenticity and clean status of Bruno's TCT at the Registry of Deeds, paid the full ₱4,000,000 purchase price, and obtained a new TCT in her name. Upon returning to the Philippines and discovering the fraud, Ernesto filed an action for reconveyance and cancellation of Veronica's title, arguing that a forged deed conveys no title whatsoever.",
    questionPrompt:
      "Will Ernesto's action to cancel Veronica's title prosper? Explain.",
    suggestedAnswer:
      "No, Ernesto's action to cancel Veronica's title will not prosper because Veronica is an innocent purchaser for value who relied on a clean Torrens title. While the general rule is that a forged deed is a nullity and conveys no title, Section 53 of P.D. No. 1529 (Property Registration Decree) and settled jurisprudence (Fule v. Legare, G.R. No. L-17951, February 28, 1963) establish the exception that a forged deed may become the root of a valid title when the certificate of title has already been transferred from the true owner's name to that of the forger, and an innocent purchaser for value subsequently acquires the property, because the buyer has the right to rely on what appears in the certificate. Here, Bruno had already secured a clean TCT in his own name before selling to Veronica, who paid full value in good faith after verifying the title at the Registry of Deeds and inspecting the vacant lot. Consequently, Veronica's title is indefeasible, and Ernesto's proper remedy is an action for damages against Bruno and, if uncollectible, a claim against the Assurance Fund under Section 95 of P.D. No. 1529.",
    controllingDoctrines: [
      {
        citation: "P.D. No. 1529 Sec. 53 & Sec. 95",
        summary:
          "A forged deed is void, but once title is transferred to the forger's name, a subsequent innocent purchaser for value acquires a valid title; the defrauded owner's recourse is against the forger and the Assurance Fund.",
      },
      {
        citation: "Fule v. Legare, G.R. No. L-17951 (Feb. 28, 1963)",
        summary:
          "A forged deed is a nullity, but it may become the root of a valid title where the certificate was already transferred from the true owner to the forger and, while it remained so, the land was sold to an innocent purchaser for value, who may rely on what appears in the certificate.",
      },
    ],
    materialFacts: [
      "Bruno forged a Deed of Sale and had a new clean TCT issued in his own name",
      "Veronica inspected the vacant lot and verified Bruno's TCT at the Registry of Deeds",
      "Veronica paid the full ₱4,000,000 purchase price and obtained a new TCT",
      "Ernesto sued to cancel Veronica's title on the ground that the prior deed was forged",
    ],
  },
  {
    id: "civil-013",
    spjiSubjectId: "civil",
    subject: "Civil Law",
    topic: "Obligations & Contracts · Solidary Obligations & Remission After Payment (Arts. 1207 & 1219)",
    yearLevel: "BAR",
    mode: "SC_BAR",
    difficulty: "BAR_STANDARD",
    cutOffLabel: CUTOFF,
    sourceType: "PRACTICE_LAB",
    sourceLabel: "Original practice problem",
    barBasis: "Civil Code Arts. 1207, 1217 & 1219",
    timeLimitSeconds: 720,
    factPattern:
      "Andres, Benito, and Cesar executed a promissory note binding themselves 'jointly and severally' to pay ₱900,000 to creditor Delfin on 15 June 2025. On the due date, Andres paid the entire ₱900,000 to Delfin out of his own funds to avoid default interest. Two days later, unaware that Delfin had already been paid in full, Benito received a signed letter from Delfin gratuitously waiving Benito's ₱300,000 share out of longtime friendship. When Andres subsequently demanded ₱300,000 reimbursement from Benito, Benito refused to pay, presenting Delfin's written waiver.",
    questionPrompt:
      "Is Benito's refusal to reimburse Andres legally justified? Explain.",
    suggestedAnswer:
      "No, Benito's refusal to reimburse Andres is not legally justified. Under Article 1207 of the Civil Code, solidarity exists when the obligation expressly so states, and the phrase 'jointly and severally' creates a solidary obligation under which payment by one solidary debtor extinguishes the obligation and entitles him to claim reimbursement from his co-debtors for the shares corresponding to each under Article 1217. Crucially, under Article 1219 of the Civil Code, the remission made by the creditor of the share which affects one of the solidary debtors does not release the latter from his responsibility towards his co-debtors in case the debt had been totally paid by anyone of them before the remission was effected. Here, Andres already extinguished the entire ₱900,000 obligation on 15 June 2025—two days before Delfin executed the waiver in Benito's favor—leaving nothing for Delfin to remit and preventing fraud against the paying co-debtor. Therefore, Benito remains legally bound to reimburse Andres his ₱300,000 share.",
    controllingDoctrines: [
      {
        citation: "Civil Code Arts. 1207 & 1217",
        summary:
          "Stipulating 'jointly and severally' creates a solidary obligation; full payment by one solidary debtor extinguishes the debt and grants a right of reimbursement against co-debtors for their respective shares.",
      },
      {
        citation: "Civil Code Art. 1219",
        summary:
          "A creditor's remission of one solidary debtor's share does not release that debtor from reimbursing a co-debtor who totally paid the debt before the remission was made.",
      },
    ],
    materialFacts: [
      "Andres, Benito, and Cesar bound themselves 'jointly and severally' to pay ₱900,000 to Delfin",
      "Andres paid the entire ₱900,000 to Delfin on the due date",
      "Two days after full payment, Delfin issued a written waiver forgiving Benito's ₱300,000 share",
      "Benito refused Andres's demand for ₱300,000 reimbursement citing Delfin's waiver",
    ],
  },
];
