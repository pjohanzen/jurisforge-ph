import type { ExamQuestion, SpjiSubjectId, SpjiSubjectMeta } from "@/types/exam";
import { civilExtraQuestions } from "./questions/civil";
import { commercialTaxExtraQuestions } from "./questions/commercial-tax";
import { criminalExtraQuestions } from "./questions/criminal";
import { laborExtraQuestions } from "./questions/labor";
import { politicalExtraQuestions } from "./questions/political";
import { remedialEthicsExtraQuestions } from "./questions/remedial-ethics";

export const SC_BAR_CUTOFF_LABEL = "June 30, 2026 SC Bar Cut-Off";

/**
 * Official modernized Supreme Court Philippine Bar Exam (SPJI) 6-subject structure.
 * Weights sum strictly to 100%. Passing GWA is 75.0%.
 */
export const spjiBarSubjects: SpjiSubjectMeta[] = [
  {
    id: "political",
    title: "Political and Public International Law",
    shortTitle: "Political Law",
    daySchedule: "Day 1 · AM",
    weight: 15,
    subAreas: ["Constitutional Law", "Bill of Rights", "Administrative Law", "Public International Law"],
    topicHint: "Constitutional Initiative · Legislative Contempt · Prior Restraint",
    dot: "bg-[#5f63e8]",
    accent: "from-[#dff7ff] to-[#ebe5ff]",
    defaultQuestionId: "political-001",
  },
  {
    id: "commercial-tax",
    title: "Commercial and Taxation Laws",
    shortTitle: "Commercial & Tax",
    daySchedule: "Day 1 · PM",
    weight: 20,
    subAreas: ["Revised Corporation Code", "Negotiable Instruments", "Insurance & IP", "National & Local Taxation"],
    topicHint: "Piercing the Veil · Donor's Tax (NIRC Sec. 100) · RPT Exemption",
    dot: "bg-[#7c66f0]",
    accent: "from-[#ebe5ff] to-[#e4f3ff]",
    defaultQuestionId: "commercial-001",
  },
  {
    id: "civil",
    title: "Civil Law and Land Titles and Deeds",
    shortTitle: "Civil Law",
    daySchedule: "Day 2 · AM",
    weight: 20,
    subAreas: ["Persons & Family (Art. 26[2])", "Obligations & Novation", "Double Sale & Property", "Succession & Land Titles"],
    topicHint: "Foreign Divorce (Art. 26[2]) · Double Sale (Art. 1544) · Preterition",
    dot: "bg-[#2f967b]",
    accent: "from-[#daf7ee] to-[#ddf0ff]",
    defaultQuestionId: "civil-001",
  },
  {
    id: "labor",
    title: "Labor Law and Social Legislation",
    shortTitle: "Labor Law",
    daySchedule: "Day 2 · PM",
    weight: 10,
    subAreas: ["Illegal Dismissal & Probationary Employment", "Twin-Notice Due Process", "Regular vs. Project Employment", "Labor Relations & Social Welfare"],
    topicHint: "Illegal Dismissal · Probationary Standards · Floating Status",
    dot: "bg-[#2b8f8c]",
    accent: "from-[#e2f8f0] to-[#edf4ff]",
    defaultQuestionId: "labor-001",
  },
  {
    id: "criminal",
    title: "Criminal Law",
    shortTitle: "Criminal Law",
    daySchedule: "Day 3 · AM",
    weight: 10,
    subAreas: ["Book I — Justifying & Aggravating", "Quasi-Recidivism vs. Recidivism", "Book II — Crimes Against Persons & Property", "Special Penal Laws (RA 9262)"],
    topicHint: "Quasi-Recidivism · Extraterritorial RA 9262 · Self-Defense",
    dot: "bg-[#c85b8e]",
    accent: "from-[#ffeef5] to-[#eae5ff]",
    defaultQuestionId: "criminal-001",
  },
  {
    id: "remedial-ethics",
    title: "Remedial Law, Legal and Judicial Ethics, with Practical Exercises",
    shortTitle: "Remedial & Ethics",
    daySchedule: "Day 3 · PM",
    weight: 25,
    subAreas: ["Civil & Criminal Procedure", "Hierarchy of Courts & Rule 57 Attachment", "Evidence", "Legal & Judicial Ethics (CPRA & 2025 CJCA)"],
    topicHint: "Hierarchy of Courts · Preliminary Attachment · CPRA Ethics",
    dot: "bg-[#4f74df]",
    accent: "from-[#e0ecff] to-[#efe7ff]",
    defaultQuestionId: "remedial-001",
  },
];

export const lawSchoolSubjects = [
  {
    year: "1L",
    title: "Foundations",
    subjects: [
      { name: "Persons & Family Relations", questionId: "civil-003" },
      { name: "Obligations & Contracts", questionId: "civil-001" },
      { name: "Constitutional Law I", questionId: "political-003" },
      { name: "Criminal Law I", questionId: "criminal-001" },
    ],
  },
  {
    year: "2L",
    title: "Core Doctrine",
    subjects: [
      { name: "Criminal Law II", questionId: "criminal-003" },
      { name: "Torts & Damages", questionId: "civil-002" },
      { name: "Constitutional Law II", questionId: "political-002" },
      { name: "Corporation Law (RCC)", questionId: "commercial-001" },
    ],
  },
  {
    year: "3L",
    title: "Procedure & Commerce",
    subjects: [
      { name: "Civil Procedure", questionId: "remedial-001" },
      { name: "Labor Standards & Relations", questionId: "labor-001" },
      { name: "Project Employment & Security of Tenure", questionId: "labor-002" },
      { name: "Local & National Taxation", questionId: "taxation-001" },
    ],
  },
  {
    year: "4L",
    title: "Practice & Bar Review",
    subjects: [
      { name: "Remedial Law Review", questionId: "remedial-002" },
      { name: "Legal Ethics (CPRA)", questionId: "ethics-001" },
      { name: "Taxation Review", questionId: "taxation-002" },
      { name: "Commercial Law Review", questionId: "commercial-002" },
    ],
  },
] as const;

/**
 * Legacy 8-item flat list kept for backwards compatibility with earlier imports/tests.
 */
export const barSubjects = [
  {
    title: "Political Law",
    spjiSubjectId: "political" as SpjiSubjectId,
    questionId: "political-001",
    weight: "15%",
    topicHint: "Bill of Rights · Prior Restraint",
    accent: "from-[#dff7ff] to-[#ebe5ff]",
    dot: "bg-[#5f63e8]",
  },
  {
    title: "Commercial Law",
    spjiSubjectId: "commercial-tax" as SpjiSubjectId,
    questionId: "commercial-001",
    weight: "20% (w/ Tax)",
    topicHint: "Revised Corporation Code · Veil Piercing",
    accent: "from-[#ebe5ff] to-[#e4f3ff]",
    dot: "bg-[#7c66f0]",
  },
  {
    title: "Criminal Law",
    spjiSubjectId: "criminal" as SpjiSubjectId,
    questionId: "criminal-001",
    weight: "10%",
    topicHint: "RPC Art. 11 · Self-Defense",
    accent: "from-[#ffeef5] to-[#eae5ff]",
    dot: "bg-[#c85b8e]",
  },
  {
    title: "Civil Law",
    spjiSubjectId: "civil" as SpjiSubjectId,
    questionId: "civil-001",
    weight: "20%",
    topicHint: "Obligations & Contracts · Double Sale",
    accent: "from-[#daf7ee] to-[#ddf0ff]",
    dot: "bg-[#2f967b]",
  },
  {
    title: "Labor Law",
    spjiSubjectId: "labor" as SpjiSubjectId,
    questionId: "labor-001",
    weight: "10%",
    topicHint: "Illegal Dismissal · Twin-Notice Rule",
    accent: "from-[#e2f8f0] to-[#edf4ff]",
    dot: "bg-[#2b8f8c]",
  },
  {
    title: "Remedial Law",
    spjiSubjectId: "remedial-ethics" as SpjiSubjectId,
    questionId: "remedial-001",
    weight: "25% (w/ Ethics)",
    topicHint: "Civil Procedure · Res Judicata",
    accent: "from-[#e0ecff] to-[#efe7ff]",
    dot: "bg-[#4f74df]",
  },
  {
    title: "Legal Ethics",
    spjiSubjectId: "remedial-ethics" as SpjiSubjectId,
    questionId: "ethics-001",
    weight: "25% (w/ Rem)",
    topicHint: "CPRA · Conflict of Interest",
    accent: "from-[#f0e9ff] to-[#dff5f6]",
    dot: "bg-[#8858d6]",
  },
  {
    title: "Taxation Law",
    spjiSubjectId: "commercial-tax" as SpjiSubjectId,
    questionId: "taxation-001",
    weight: "20% (w/ Comm)",
    topicHint: "LGC · Strictissimi Juris",
    accent: "from-[#e8f6ff] to-[#e4f9f1]",
    dot: "bg-[#3d7ec7]",
  },
] as const;

export const sampleQuestions: ExamQuestion[] = [
  {
    id: "civil-001",
    spjiSubjectId: "civil",
    subject: "Civil Law",
    topic: "Obligations & Contracts · Double Sale",
    yearLevel: "BAR",
    mode: "SC_BAR",
    difficulty: "BAR_STANDARD",
    cutOffLabel: SC_BAR_CUTOFF_LABEL,
    sourceType: "PRACTICE_LAB",
    sourceLabel: "Original practice problem",
    barBasis: "Civil Code Arts. 1475, 1358 & 1544",
    timeLimitSeconds: 720,
    codalIds: ["cc-art1159", "cc-art1475", "cc-art1544", "cc-art1191"],
    factPattern:
      "On 3 January 2025, Ana sold to Ben a specific 2020 sedan for ₱500,000. Ben paid in full, and Ana promised to deliver the car on 10 January. Before delivery, Ana sold and delivered the same car to Cara, who bought it in good faith after checking the registration. Ben demanded delivery or rescission and damages. Ana argues that their agreement was not notarized and therefore was not binding.",
    questionPrompt:
      "Is Ben entitled to compel delivery of the sedan from Ana? Explain using the ALAC method.",
    suggestedAnswer:
      "No, Ben cannot compel physical delivery of the sedan after its sale and delivery to Cara in good faith, although Ben is entitled to rescission and damages against Ana. Under Article 1159 of the Civil Code, obligations arising from contracts have the force of law between the contracting parties, and under Article 1475, a contract of sale is perfected by mere consent—notarization is not essential to validity. However, under Article 1544 governing double sale of movable property, ownership transfers to the person who first takes possession in good faith. Here, while Ben paid in full and had a perfected sale, Cara was the first buyer to obtain actual delivery in good faith after verifying the registration. Thus, Cara acquired ownership over the sedan, and Ben's proper remedy is rescission with restitution and damages against Ana under Article 1191.",
    controllingDoctrines: [
      {
        citation: "Civil Code Arts. 1159, 1475 & 1544",
        summary:
          "Sales are perfected by consent without notarization; in double sale of movables, the first possessor in good faith prevails.",
      },
      {
        citation: "Civil Code Art. 1191",
        summary:
          "The injured party in a reciprocal obligation may seek rescission and damages upon substantial breach.",
      },
    ],
    materialFacts: [
      "Ben paid in full",
      "Ana promised delivery on 10 January",
      "Cara bought and received the same car in good faith",
      "Ana claims notarization was required",
    ],
  },
  {
    id: "civil-002",
    spjiSubjectId: "civil",
    subject: "Civil Law",
    topic: "Torts & Damages · Employer Vicarious Liability",
    yearLevel: "2L",
    mode: "SC_BAR",
    difficulty: "BAR_STANDARD",
    cutOffLabel: SC_BAR_CUTOFF_LABEL,
    sourceType: "PRACTICE_LAB",
    sourceLabel: "Original practice problem",
    barBasis: "Civil Code Arts. 2176 & 2180",
    timeLimitSeconds: 720,
    codalIds: ["cc-art2176"],
    factPattern:
      "Leo, a delivery van driver employed by Metro Express Corp., ran a red light while delivering parcels and severely injured pedestrian Tessa. Tessa sued Metro Express directly for damages based on quasi-delict without first suing Leo criminally. Metro Express moved to dismiss, arguing that its liability as an employer is merely subsidiary and arises only after Leo is convicted and found insolvent. At trial, Metro Express presented no proof of driver screening or road-safety supervision.",
    questionPrompt:
      "Is Metro Express Corp.'s defense of subsidiary liability tenable? Explain.",
    suggestedAnswer:
      "No, Metro Express Corp.'s defense is untenable because its liability under quasi-delict is direct and primary, not subsidiary. Under Article 2176 in relation to Article 2180 of the New Civil Code, employers are directly and solidarily liable for damages caused by their employees acting within the scope of their assigned tasks, unless the employer proves it exercised the diligence of a good father of a family in both the selection and supervision of the employee. Unlike subsidiary civil liability ex delicto under Article 103 of the Revised Penal Code, an action based on quasi-delict under Article 2180 is entirely separate and does not require prior criminal conviction or insolvency of the driver. Here, Leo negligently ran a red light while making deliveries within the scope of his work, and Metro Express failed to prove diligence in selection and supervision. Hence, Tessa may recover damages directly from Metro Express.",
    controllingDoctrines: [
      {
        citation: "Civil Code Arts. 2176 & 2180",
        summary:
          "Employer vicarious liability for quasi-delict is direct and primary, rebuttable only by proving diligence in both selection and supervision.",
      },
    ],
    materialFacts: [
      "Leo ran a red light while delivering parcels",
      "Tessa sued Metro Express directly based on quasi-delict",
      "Metro Express argued liability is merely subsidiary",
      "Metro Express presented no proof of driver screening or supervision",
    ],
  },
  {
    id: "criminal-001",
    spjiSubjectId: "criminal",
    subject: "Criminal Law",
    topic: "Justifying Circumstances · Self-Defense",
    yearLevel: "BAR",
    mode: "SC_BAR",
    difficulty: "BAR_STANDARD",
    cutOffLabel: SC_BAR_CUTOFF_LABEL,
    sourceType: "PRACTICE_LAB",
    sourceLabel: "Original practice problem",
    barBasis: "RPC Art. 11(1) & Art. 69",
    timeLimitSeconds: 720,
    codalIds: ["rpc-art11-1"],
    factPattern:
      "At 11:00 p.m., Victor saw Ramon, carrying a knife, force open the gate of Victor's home and enter the living room. Ramon shouted that he would kill Victor's daughter. Victor picked up a licensed handgun and fired once, hitting Ramon's leg. Ramon fell, dropped the knife, and raised both hands. Victor then fired a second shot that killed Ramon. Victor claims complete self-defense for both shots.",
    questionPrompt:
      "May Victor invoke complete self-defense for the killing of Ramon? Explain.",
    suggestedAnswer:
      "No, Victor cannot invoke complete self-defense for the fatal second shot. Under Article 11(1) of the Revised Penal Code, complete self-defense requires three concurring elements: (1) unlawful aggression, (2) reasonable necessity of the means employed to prevent or repel it, and (3) lack of sufficient provocation on the part of the person defending himself. Unlawful aggression is the indispensable requisite; when it ceases, the right to defend oneself likewise ceases. Here, Ramon's armed intrusion and threat against Victor's daughter constituted unlawful aggression justifying the first shot. Once Ramon fell, dropped the knife, and raised both hands in surrender, unlawful aggression ceased, making the second fatal shot unnecessary and retaliatory. Hence, complete self-defense fails, though Victor may invoke privileged or ordinary mitigating circumstances depending on the evidence.",
    controllingDoctrines: [
      {
        citation: "Revised Penal Code Art. 11(1)",
        summary:
          "Self-defense requires continuing unlawful aggression, reasonable necessity of means, and lack of sufficient provocation.",
      },
    ],
    materialFacts: [
      "Ramon entered with a knife",
      "Ramon threatened Victor's daughter",
      "first shot hit Ramon's leg",
      "Ramon dropped the knife and surrendered",
      "second shot caused death",
    ],
  },
  {
    id: "criminal-002",
    spjiSubjectId: "criminal",
    subject: "Criminal Law",
    topic: "Article 4(1) · Aberratio Ictus & Complex Crime",
    yearLevel: "2L",
    mode: "SC_BAR",
    difficulty: "CURVEBALL",
    cutOffLabel: SC_BAR_CUTOFF_LABEL,
    sourceType: "PRACTICE_LAB",
    sourceLabel: "Original practice problem",
    barBasis: "RPC Arts. 4(1) & 48",
    timeLimitSeconds: 720,
    codalIds: ["rpc-art4-1"],
    factPattern:
      "Intending to kill his rival Carlo, Mateo fired a single gunshot at Carlo from behind inside a crowded jeepney terminal. The bullet grazed Carlo's shoulder (causing non-fatal injuries) and struck an innocent bystander, Nena, killing her instantly. Mateo argues he cannot be held criminally liable for Nena's death because he had no intent to kill her.",
    questionPrompt:
      "Is Mateo criminally liable for Nena's death, and how should the offenses be characterized? Explain.",
    suggestedAnswer:
      "Yes, Mateo is criminally liable for Nena's death under the principle of aberratio ictus, and his single act produces a complex crime. Under Article 4(1) of the Revised Penal Code, criminal liability is incurred by any person committing a felony although the wrongful act done be different from that which he intended, provided the felonious act is the proximate cause of the resulting injury. Under Article 48 of the Revised Penal Code, when a single act constitutes two or more grave or less grave felonies (compound crime / delito compuesto), the penalty for the most serious crime shall be imposed in its maximum period. Here, Mateo's single treacherous shot aimed at Carlo missed its fatal mark and killed bystander Nena while wounding Carlo. Because Mateo was committing a felony when he shot at Carlo, lack of intent against Nena does not absolve him; hence, he is liable for the complex crime of Murder (or Homicide, depending on qualifying treachery) with Attempted Murder/Homicide.",
    controllingDoctrines: [
      {
        citation: "Revised Penal Code Arts. 4(1) & 48",
        summary:
          "Aberratio ictus (mistake in the blow) does not excuse criminal liability; a single felonious act causing two grave felonies forms a complex crime.",
      },
    ],
    materialFacts: [
      "Mateo intended to kill rival Carlo from behind",
      "fired a single gunshot",
      "bullet grazed Carlo's shoulder",
      "struck and killed innocent bystander Nena instantly",
    ],
  },
  {
    id: "political-001",
    spjiSubjectId: "political",
    subject: "Political Law",
    topic: "Bill of Rights · Content-Based Prior Restraint",
    yearLevel: "BAR",
    mode: "SC_BAR",
    difficulty: "BAR_STANDARD",
    cutOffLabel: SC_BAR_CUTOFF_LABEL,
    sourceType: "PRACTICE_LAB",
    sourceLabel: "Original practice problem",
    barBasis: "1987 Const. Art. III, Sec. 4 & BP 880",
    timeLimitSeconds: 720,
    codalIds: ["const-art3-sec4"],
    factPattern:
      "Congress enacted the Public Assembly Transparency Act, requiring every organizer of a peaceful rally to obtain a permit from the Mayor at least 30 days in advance. The Mayor may deny the permit whenever, in the Mayor's opinion, the rally's message is likely to embarrass the city. Liza's group gave notice for a peaceful rally against a city project, but the Mayor denied it solely because the message was critical of city officials.",
    questionPrompt:
      "Is the permit requirement and the Mayor's denial constitutionally valid? Explain.",
    suggestedAnswer:
      "No, both the discretionary provision and the Mayor's denial are unconstitutional. Under Article III, Section 4 of the 1987 Constitution, no law shall be passed abridging the freedom of speech or the right of the people peaceably to assemble and petition the government for redress of grievances. Under Philippine jurisprudence, content-based prior restraints bear a heavy presumption of invalidity and must survive strict scrutiny under the clear and present danger test. While the State may impose reasonable, content-neutral time, place, and manner regulations, empowering the Mayor to deny a peaceful rally merely because its message embarrasses officials grants unbridled, content-based discretion. Because the Mayor rejected Liza's peaceful assembly solely due to criticism of officials, the denial violates free speech and peaceful assembly.",
    controllingDoctrines: [
      {
        citation: "1987 Constitution Art. III, Sec. 4",
        summary:
          "Content-based prior restraints on speech and peaceful assembly are presumed unconstitutional and subject to strict scrutiny.",
      },
    ],
    materialFacts: [
      "rally is peaceful",
      "permit required 30 days in advance",
      "Mayor may deny messages embarrassing the city",
      "denial was based only on criticism of officials",
    ],
  },
  {
    id: "political-002",
    spjiSubjectId: "political",
    subject: "Political Law",
    topic: "Bill of Rights · Warrantless Search & Exclusionary Rule",
    yearLevel: "2L",
    mode: "SC_BAR",
    difficulty: "BAR_STANDARD",
    cutOffLabel: SC_BAR_CUTOFF_LABEL,
    sourceType: "PRACTICE_LAB",
    sourceLabel: "Original practice problem",
    barBasis: "1987 Const. Art. III, Secs. 2 & 3(2)",
    timeLimitSeconds: 720,
    codalIds: ["const-art3-sec2"],
    factPattern:
      "Acting solely on an unverified anonymous text tip that a commuter wearing a red jacket was carrying illegal drugs, police officers flagged down a public bus at a routine checkpoint, ordered passenger Noel (wearing a red jacket) to step down, and unzipped his closed backpack without a warrant or his consent. Inside, officers discovered sachets of shabu and immediately arrested Noel. During trial, Noel objected to the admissibility of the seized drugs.",
    questionPrompt:
      "Are the seized drugs admissible in evidence against Noel? Explain.",
    suggestedAnswer:
      "No, the seized drugs are inadmissible in evidence under the constitutional exclusionary rule. Under Article III, Section 2 of the 1987 Constitution, searches and seizures generally require a judicial warrant issued upon probable cause, and under Article III, Section 3(2), any evidence obtained in violation thereof is inadmissible for any purpose in any proceeding. While warrantless searches of moving vehicles and routine checkpoints are recognized exceptions, police at routine checkpoints are limited to visual inspection unless independent probable cause exists; an unverified anonymous tip alone does not establish probable cause to conduct an intrusive search of a closed bag, nor was there a valid prior lawful arrest. Here, officers forcibly unzipped Noel's closed backpack based solely on an unverified text tip without consent or overt criminal act. Therefore, the search was illegal and the seized shabu is inadmissible as fruit of the poisonous tree.",
    controllingDoctrines: [
      {
        citation: "1987 Constitution Art. III, Secs. 2 & 3(2)",
        summary:
          "An unverified anonymous tip alone cannot justify an intrusive warrantless search of a closed bag; evidence obtained is inadmissible.",
      },
    ],
    materialFacts: [
      "police acted solely on an unverified anonymous text tip",
      "routine bus checkpoint",
      "officers unzipped Noel's closed backpack without warrant or consent",
      "arrest happened only after drugs were found",
    ],
  },
  {
    id: "commercial-001",
    spjiSubjectId: "commercial-tax",
    subject: "Commercial Law",
    topic: "Revised Corporation Code · Piercing the Corporate Veil",
    yearLevel: "BAR",
    mode: "SC_BAR",
    difficulty: "BAR_STANDARD",
    cutOffLabel: SC_BAR_CUTOFF_LABEL,
    sourceType: "PRACTICE_LAB",
    sourceLabel: "Original practice problem",
    barBasis: "R.A. 11232 (RCC) & Concept Builders",
    timeLimitSeconds: 720,
    codalIds: ["rcc-sec2"],
    factPattern:
      "Marco owns 98% of Apex Builders Corp. After Apex lost a ₱12M arbitration award to Supplier Inc., Marco incorporated Nova Builders Corp. the next day with his siblings as nominal stockholders, transferred all of Apex's trucks, contracts, and bank balances to Nova for nominal consideration, and shut down Apex's office. Supplier Inc. seeks to hold Nova and Marco solidarily liable for the judgment.",
    questionPrompt:
      "May the corporate veil be pierced to hold Nova Builders Corp. and Marco liable for Apex's debt? Explain.",
    suggestedAnswer:
      "Yes, the doctrine of piercing the veil of corporate fiction applies to hold Nova Builders Corp. and Marco liable. Under the Revised Corporation Code, a corporation has a separate juridical personality distinct from its stockholders and other corporations. However, jurisprudence allows courts to disregard this fiction when the corporate entity is used as a cloak for fraud, to evade an existing obligation, or as an alter ego / mere continuation of another entity. Here, immediately after an adverse ₱12M award, Marco—controlling 98% of Apex—created Nova with nominal stockholders and stripped Apex of its assets, trucks, and contracts for nominal consideration solely to defeat Supplier Inc.'s judgment. Accordingly, Nova is a mere continuation and alter ego of Apex, justifying piercing the corporate veil to hold both Nova and Marco solidarily liable.",
    controllingDoctrines: [
      {
        citation: "Revised Corporation Code (R.A. 11232) · Doctrine of Piercing the Corporate Veil",
        summary:
          "Separate juridical personality is disregarded when used to perpetrate fraud, evade obligations, or operate a mere alter ego.",
      },
    ],
    materialFacts: [
      "Marco owns 98% of Apex Builders",
      "Apex lost a ₱12M arbitration award",
      "Marco incorporated Nova the next day with nominal stockholders",
      "Apex transferred trucks, contracts, and funds for nominal consideration",
    ],
  },
  {
    id: "taxation-001",
    spjiSubjectId: "commercial-tax",
    subject: "Taxation Law",
    topic: "Local Taxation · Strictissimi Juris",
    yearLevel: "BAR",
    mode: "SC_BAR",
    difficulty: "BAR_STANDARD",
    cutOffLabel: SC_BAR_CUTOFF_LABEL,
    sourceType: "PRACTICE_LAB",
    sourceLabel: "Original practice problem",
    barBasis: "1987 Const. Art. VI, Sec. 28(3) & LGC",
    timeLimitSeconds: 720,
    codalIds: ["const-art6-sec28-3", "lgc-sec234"],
    factPattern:
      "St. Jude Medical Foundation, a non-stock, non-profit hospital, leases its entire ground floor to a commercial coffee chain and a retail pharmacy for ₱400,000 monthly rent, using the rental income to subsidize charity beds upstairs. The City Assessor assessed real property tax on the leased ground-floor portion. The Foundation refuses to pay, arguing that all its properties are constitutionally exempt because the rent supports its charitable mission.",
    questionPrompt:
      "Is the leased ground-floor portion exempt from real property tax? Explain.",
    suggestedAnswer:
      "No, the leased ground-floor portion is subject to real property tax. Under Article VI, Section 28(3) of the 1987 Constitution and Section 234(b) of the Local Government Code, charitable institutions are exempt from real property taxation only on lands, buildings, and improvements actually, directly, and exclusively used for charitable purposes. Tax exemptions are construed strictissimi juris against the taxpayer; what determines exemption is the actual use of the property, not the ownership or the destination of the income derived therefrom (Lung Center of the Philippines v. Quezon City). Here, while the rental income subsidizes charity beds upstairs, the ground floor itself is actually used for commercial retail and coffee shop operations by private lessees. Therefore, the City Assessor validly assessed real property tax on the commercially leased ground-floor portion.",
    controllingDoctrines: [
      {
        citation: "1987 Constitution Art. VI, Sec. 28(3); LGC Sec. 234(b); Lung Center doctrine",
        summary:
          "Real property tax exemption depends on actual, direct, and exclusive use for charitable purposes, not merely use of rental income.",
      },
    ],
    materialFacts: [
      "St. Jude is a non-stock non-profit hospital",
      "ground floor is leased to commercial coffee chain and retail pharmacy",
      "rental income is used to subsidize charity beds",
      "City Assessor assessed only the leased ground-floor portion",
    ],
  },
  {
    id: "labor-001",
    spjiSubjectId: "labor",
    subject: "Labor Law",
    topic: "Termination of Employment · Twin-Notice Rule",
    yearLevel: "BAR",
    mode: "SC_BAR",
    difficulty: "BAR_STANDARD",
    cutOffLabel: SC_BAR_CUTOFF_LABEL,
    sourceType: "PRACTICE_LAB",
    sourceLabel: "Original practice problem",
    barBasis: "Labor Code Art. 297 & King of Kings Transport v. Mamac",
    timeLimitSeconds: 720,
    codalIds: ["lc-art297"],
    factPattern:
      "Elena worked as a regular accounting clerk at Solis Logistics for 5 years. On Monday morning, management discovered a missing ₱40,000 petty cash voucher linked to Elena's desk. Without issuing any written notice or giving Elena a chance to explain, the HR Manager handed Elena an immediate termination letter that afternoon citing loss of trust and confidence. Elena filed a complaint for illegal dismissal.",
    questionPrompt:
      "Was Elena's dismissal valid? Discuss both substantive and procedural due process.",
    suggestedAnswer:
      "No, Elena's dismissal is invalid for failure to satisfy both substantive and procedural due process under the Labor Code. Under Article 297 (formerly 282) of the Labor Code, loss of trust and confidence as a just cause requires that the employee occupy a position of trust and that the breach be willful and grounded on clearly established facts—not mere suspicion. Procedurally, jurisprudence (King of Kings Transport, Inc. v. Mamac, G.R. No. 166208, June 29, 2007) mandates the twin-notice rule and hearing: (1) a first written notice specifying the grounds and giving at least five calendar days to submit a written explanation, (2) an opportunity to be heard, and (3) a second written notice of termination. Here, management relied solely on an uninvestigated link to Elena's desk and summarily fired her the same afternoon without either notice or hearing. Therefore, Elena was illegally dismissed and is entitled to reinstatement without loss of seniority rights and full backwages.",
    controllingDoctrines: [
      {
        citation: "Labor Code Art. 297 & Twin-Notice Rule",
        summary:
          "Valid termination for just cause requires substantial evidence of willful breach plus two written notices and opportunity to be heard.",
      },
    ],
    materialFacts: [
      "Elena was a regular employee for 5 years",
      "missing ₱40,000 voucher linked to Elena's desk",
      "no written notice or chance to explain was given",
      "immediate termination letter handed the same afternoon",
    ],
  },
  {
    id: "labor-002",
    spjiSubjectId: "labor",
    subject: "Labor Law",
    topic: "Regular vs. Project Employment · Security of Tenure",
    yearLevel: "3L",
    mode: "SC_BAR",
    difficulty: "BAR_STANDARD",
    cutOffLabel: SC_BAR_CUTOFF_LABEL,
    sourceType: "PRACTICE_LAB",
    sourceLabel: "Original practice problem",
    barBasis: "Labor Code Art. 295",
    timeLimitSeconds: 720,
    codalIds: ["lc-art295"],
    factPattern:
      "For four consecutive years, BuildRight Corp. hired Jun as a 'project electrician' under 12 consecutive 4-month contracts with no gaps between assignments, deploying him across maintenance tasks in the company's own headquarters and various client sites. BuildRight never submitted a single DOLE establishment termination report upon completion of any contract. When BuildRight suddenly declined to renew his 13th contract, Jun sued for illegal dismissal.",
    questionPrompt:
      "Is Jun a project employee or a regular employee entitled to security of tenure? Explain.",
    suggestedAnswer:
      "Jun is a regular employee entitled to security of tenure. Under Article 295 (formerly 280) of the Labor Code, an employee engaged to perform activities usually necessary or desirable in the usual business of the employer is deemed regular unless hired for a specific project whose completion or termination was predetermined and made known at engagement. Jurisprudence holds that continuous and repeated rehiring over an extended period for vital tasks, coupled with the employer's failure to file termination reports with DOLE under D.O. No. 19, strongly indicates regular rather than project employment. Here, Jun worked non-stop for four years under 12 back-to-back contracts performing essential electrical work even at headquarters, with zero DOLE termination reports filed. Consequently, Jun attained regular status and his summary non-renewal constitutes illegal dismissal.",
    controllingDoctrines: [
      {
        citation: "Labor Code Art. 295 (formerly 280) & DOLE D.O. No. 19 (Series of 1993)",
        summary:
          "Repeated continuous rehiring for essential tasks without DOLE project termination reports establishes regular employment.",
      },
    ],
    materialFacts: [
      "hired for four consecutive years under 12 back-to-back contracts",
      "no gaps between assignments",
      "performed electrical maintenance even at company headquarters",
      "BuildRight never filed DOLE termination reports",
    ],
  },
  {
    id: "remedial-001",
    spjiSubjectId: "remedial-ethics",
    subject: "Remedial Law",
    topic: "Civil Procedure · Res Judicata & Forum Shopping",
    yearLevel: "BAR",
    mode: "SC_BAR",
    difficulty: "BAR_STANDARD",
    cutOffLabel: SC_BAR_CUTOFF_LABEL,
    sourceType: "PRACTICE_LAB",
    sourceLabel: "Original practice problem",
    barBasis: "2019 Rules, Rule 7 Sec. 5 & Rule 39 Sec. 47",
    timeLimitSeconds: 720,
    codalIds: ["roc-rule39-sec47", "roc-rule7-sec4-5"],
    factPattern:
      "Dante sued Rico in the RTC of Makati to annul a deed of sale over Lot 5, claiming his signature was forged. After full trial, the RTC dismissed the complaint for lack of proof of forgery, and the decision became final and executory. Six months later, Dante filed a new action in the RTC of Makati against Rico for reconveyance and quieting of title over the same Lot 5, again alleging that the same deed of sale was forged.",
    questionPrompt:
      "Should the second complaint be dismissed on the ground of res judicata? Explain.",
    suggestedAnswer:
      "Yes, the second complaint must be dismissed on the ground of res judicata by bar by prior judgment. Under Rule 39, Section 47(b) of the Rules of Court, res judicata applies when: (1) the former judgment is final and executory, (2) it was rendered by a court having jurisdiction over the subject matter and parties, (3) it is a judgment on the merits, and (4) there is identity of parties, subject matter, and causes of action. A party cannot evade res judicata merely by varying the form of action or styling the relief differently when the same evidence would sustain both actions. Here, both cases involve Dante and Rico, the same Lot 5, and the exact same core factual allegation of forgery already resolved on the merits after full trial in a final RTC judgment. Hence, the second suit is barred by res judicata and must be dismissed.",
    controllingDoctrines: [
      {
        citation: "Rules of Court Rule 39, Sec. 47(b)",
        summary:
          "Final judgment on the merits bars a subsequent suit between the same parties on the same subject matter and cause of action.",
      },
    ],
    materialFacts: [
      "first suit sought annulment of deed of sale over Lot 5 based on forgery",
      "RTC dismissed after full trial and judgment became final",
      "second suit filed six months later between same parties over Lot 5",
      "second suit again alleges forgery under reconveyance and quieting of title",
    ],
  },
  {
    id: "ethics-001",
    spjiSubjectId: "remedial-ethics",
    subject: "Legal Ethics",
    topic: "CPRA · Conflict of Interest & Confidentiality",
    yearLevel: "BAR",
    mode: "SC_BAR",
    difficulty: "BAR_STANDARD",
    cutOffLabel: SC_BAR_CUTOFF_LABEL,
    sourceType: "PRACTICE_LAB",
    sourceLabel: "Original practice problem",
    barBasis: "CPRA (A.M. No. 22-09-01-SC), Canon III, Secs. 13, 18 & 27",
    timeLimitSeconds: 720,
    codalIds: ["cpra-canon3-sec13"],
    factPattern:
      "Atty. Cruz previously represented Verde Corp. in drafting its exclusive distribution agreement with Horizon Trading and received confidential pricing memoranda from Verde's CFO. Two years later, after Verde terminated his retainer, Horizon Trading engaged Atty. Cruz to file a breach-of-contract suit against Verde Corp. attacking the validity of the very same distribution agreement. Atty. Cruz did not seek Verde's written consent.",
    questionPrompt:
      "Did Atty. Cruz violate the Code of Professional Responsibility and Accountability (CPRA)? Explain.",
    suggestedAnswer:
      "Yes, Atty. Cruz violated the rules against conflict of interest and the duty to preserve client confidences under the Code of Professional Responsibility and Accountability (CPRA). Under Canon III, Sections 13, 18, and 27 of the CPRA, a lawyer is prohibited from representing conflicting interests except by written informed consent of all concerned after full disclosure; specifically, under Section 18 (conflict-of-interest representation involving former clients), a lawyer may not represent a prospective client in the same or a related legal matter where the latter's interests are materially adverse to a former client's without the former client's written informed consent, and the duty to maintain the confidences of a former client survives the termination of the engagement (Secs. 18[a] & 27). Here, Atty. Cruz drafted the very distribution agreement now under attack, received Verde's confidential pricing memoranda, and accepted Horizon's engagement without Verde's written informed consent. Consequently, Atty. Cruz is administratively liable under the CPRA.",
    controllingDoctrines: [
      {
        citation: "CPRA (A.M. No. 22-09-01-SC) Canon III, Secs. 13, 18 & 27",
        summary:
          "Lawyers cannot represent adverse interests against a former client in the same or a related matter without written informed consent and must guard former client confidences even after termination of the engagement.",
      },
    ],
    materialFacts: [
      "Atty. Cruz drafted Verde's distribution agreement",
      "received confidential pricing memoranda from Verde's CFO",
      "later represented Horizon suing Verde over the same agreement",
      "did not obtain Verde's written consent",
    ],
  },
  {
    id: "civil-003",
    spjiSubjectId: "civil",
    subject: "Civil Law",
    topic: "Persons & Family Relations · Foreign Divorce (Art. 26[2])",
    yearLevel: "1L",
    mode: "LAW_SCHOOL",
    difficulty: "BAR_STANDARD",
    cutOffLabel: SC_BAR_CUTOFF_LABEL,
    sourceType: "PRACTICE_LAB",
    sourceLabel: "Original practice problem",
    barBasis: "Family Code Art. 26(2) & Republic v. Manalo",
    timeLimitSeconds: 720,
    factPattern:
      "Elena, a Filipino citizen, married Kenji, a Japanese national, in Cebu City. Five years later, due to irreconcilable differences, Elena herself initiated and obtained a valid divorce decree in Japan that capacitated Kenji to remarry under Japanese law. Elena returned to the Philippines and filed a Petition for Judicial Recognition of Foreign Divorce before the Regional Trial Court, attaching an apostilled copy of the Japanese divorce decree, but she failed to present any proof of the pertinent Japanese divorce law. The Office of the Solicitor General opposed on two grounds: (1) Elena, being the Filipino spouse, initiated the divorce; and (2) Japanese law was not proven.",
    questionPrompt:
      "Will Elena's petition for judicial recognition of foreign divorce prosper? Explain.",
    suggestedAnswer:
      "No, Elena's petition will not prosper unless she proves the pertinent Japanese law on divorce, although the OSG's first objection is without merit. Under Article 26, paragraph 2 of the Family Code, as interpreted in Republic v. Manalo (G.R. No. 221029, April 24, 2018), a foreign divorce validly obtained abroad by either the alien spouse or the Filipino spouse that capacitates the alien spouse to remarry likewise capacitates the Filipino spouse to remarry under Philippine law. However, under Rule 132, Sections 24 and 25 of the 2019 Revised Rules on Evidence (A.M. No. 19-08-15-SC), Philippine courts do not take judicial notice of foreign judgments and foreign laws; both the foreign divorce decree and the foreign national law allowing the divorce and remarriage must be alleged and proven as facts. Here, while Elena's act of initiating the divorce does not bar recognition under Manalo, her failure to prove the applicable Japanese divorce law is fatal to the grant of her petition. Consequently, the RTC cannot grant recognition unless Elena proves the governing Japanese law.",
    controllingDoctrines: [
      {
        citation: "Family Code, Art. 26(2) & Republic v. Manalo (G.R. No. 221029, Apr. 24, 2018)",
        summary:
          "A foreign divorce validly obtained abroad by either the Filipino or foreign spouse capacitating the alien spouse to remarry also capacitates the Filipino spouse.",
      },
      {
        citation: "2019 Revised Rules on Evidence, Rule 132, Secs. 24–25",
        summary:
          "Both the foreign divorce decree and the pertinent foreign law must be proven as facts; Philippine courts do not take judicial notice of foreign law.",
      },
    ],
    materialFacts: [
      "Elena is a Filipino married to Japanese national Kenji",
      "Elena herself initiated and obtained a valid Japanese divorce decree",
      "divorce capacitated Kenji to remarry under Japanese law",
      "Elena attached an apostilled divorce decree but failed to prove Japanese law",
    ],
  },
  {
    id: "political-003",
    spjiSubjectId: "political",
    subject: "Political Law",
    topic: "Legislative Department · Inquiry in Aid of Legislation & Contempt",
    yearLevel: "1L",
    mode: "LAW_SCHOOL",
    difficulty: "BAR_STANDARD",
    cutOffLabel: SC_BAR_CUTOFF_LABEL,
    sourceType: "PRACTICE_LAB",
    sourceLabel: "Original practice problem",
    barBasis: "1987 Const. Art. VI, Sec. 21 & Balag v. Senate",
    timeLimitSeconds: 720,
    factPattern:
      "During a Senate committee inquiry in aid of legislation on alleged procurement irregularities, resource person Marco refused to answer questions regarding his private company's bids, prompting the committee to cite him in contempt and order his detention in the Senate premises 'until he purges himself of contempt.' Three months later, the committee submitted its final report and terminated the inquiry, and Congress adjourned sine die, yet the Senate Sergeant-at-Arms refused to release Marco because he still had not answered the committee's questions.",
    questionPrompt:
      "Is Marco's continued detention by the Senate constitutional? Explain.",
    suggestedAnswer:
      "No, Marco's continued detention is unconstitutional. Under Article VI, Section 21 of the 1987 Constitution, the Senate or the House of Representatives may conduct inquiries in aid of legislation and exercise the implied power of contempt to compel attendance and testimony, subject to respect for the rights of persons appearing therein. However, as held in Balag v. Senate of the Philippines (G.R. No. 234608, July 3, 2018), the period of imprisonment under the Senate's inherent power of contempt is not indefinite; it terminates upon the approval or disapproval of the Committee Report or upon the expiration of the Congress, whichever comes first, because the legislative purpose for coercing testimony has already ceased. Here, the Senate committee already submitted its final report, terminated the inquiry, and Congress adjourned sine die. Hence, Marco's continued detention violates his constitutional right to liberty and he must be immediately released.",
    controllingDoctrines: [
      {
        citation: "1987 Constitution, Art. VI, Sec. 21",
        summary:
          "Congress may conduct inquiries in aid of legislation in accordance with published rules of procedure while respecting witness rights.",
      },
      {
        citation: "Balag v. Senate of the Philippines (G.R. No. 234608, July 3, 2018)",
        summary:
          "Legislative contempt detention cannot be indefinite; it ends upon termination of the inquiry (Committee Report action) or expiration of Congress.",
      },
    ],
    materialFacts: [
      "Marco was cited in contempt during a Senate inquiry in aid of legislation",
      "order detained him 'until he purges himself of contempt'",
      "committee already submitted its final report and terminated the inquiry",
      "Congress adjourned sine die while Marco remained detained",
    ],
  },
  {
    id: "criminal-003",
    spjiSubjectId: "criminal",
    subject: "Criminal Law",
    topic: "Crimes Against Property · Qualified Theft vs. Estafa",
    yearLevel: "2L",
    mode: "LAW_SCHOOL",
    difficulty: "BAR_STANDARD",
    cutOffLabel: SC_BAR_CUTOFF_LABEL,
    sourceType: "PRACTICE_LAB",
    sourceLabel: "Original practice problem",
    barBasis: "RPC Arts. 308, 310 & 315(1)(b)",
    timeLimitSeconds: 720,
    factPattern:
      "Dante was employed as a bank teller at Metro Savings Bank. During his shift, a depositor handed Dante PHP 250,000.00 in cash for deposit to the depositor's savings account. Instead of crediting the account, Dante pocketed the PHP 250,000.00 and used it to pay his personal gambling debts. The prosecutor charged Dante with Estafa with abuse of confidence under Article 315(1)(b) of the Revised Penal Code, arguing that the money was received in trust.",
    questionPrompt:
      "Is the charge of Estafa correct, or did Dante commit Qualified Theft? Explain.",
    suggestedAnswer:
      "No, the charge of Estafa is incorrect; Dante committed Qualified Theft under Article 310 in relation to Article 308 of the Revised Penal Code. In Philippine jurisprudence, the distinction between Estafa with abuse of confidence and Theft turns on whether the offender acquired juridical possession or merely material/physical possession of the money. A bank teller who receives cash deposits from clients acquires only physical or material possession on behalf of the bank, while juridical possession remains with the bank; taking the money with intent to gain and grave abuse of confidence constitutes Qualified Theft, not Estafa. Here, Dante received the PHP 250,000.00 solely in his capacity as bank teller and misappropriated it for personal debts, abusing the trust reposed in him by the bank. Therefore, Dante is liable for Qualified Theft rather than Estafa.",
    controllingDoctrines: [
      {
        citation: "Revised Penal Code, Arts. 308 & 310 (Qualified Theft)",
        summary:
          "Misappropriation by an employee who has only material/physical possession of property with grave abuse of confidence constitutes Qualified Theft.",
      },
      {
        citation: "Revised Penal Code, Art. 315(1)(b) (Estafa)",
        summary:
          "Estafa with abuse of confidence requires that the offender received the money or property in juridical possession (in trust, on commission, or for administration).",
      },
    ],
    materialFacts: [
      "Dante was employed as a bank teller at Metro Savings Bank",
      "depositor handed PHP 250,000.00 in cash for deposit",
      "Dante pocketed the cash for personal gambling debts",
      "prosecutor charged Estafa under Art. 315(1)(b)",
    ],
  },
  {
    id: "remedial-002",
    spjiSubjectId: "remedial-ethics",
    subject: "Remedial Law",
    topic: "Special Civil Actions · Rule 65 Certiorari & Hierarchy of Courts",
    yearLevel: "4L",
    mode: "SC_BAR",
    difficulty: "BAR_STANDARD",
    cutOffLabel: SC_BAR_CUTOFF_LABEL,
    sourceType: "PRACTICE_LAB",
    sourceLabel: "Original practice problem",
    barBasis: "Rule 65 Sec. 1 & Doctrine of Hierarchy of Courts",
    timeLimitSeconds: 720,
    factPattern:
      "After the Regional Trial Court denied Apex Builders' Motion for Reconsideration of an interlocutory order denying its Motion to Dismiss, Apex Builders bypassed the Court of Appeals and filed a Petition for Certiorari under Rule 65 directly before the Supreme Court. Apex argued that the RTC committed grave abuse of discretion and that the Supreme Court has concurrent original jurisdiction over Rule 65 petitions, without citing any transcendental importance or special compelling reason for direct resort.",
    questionPrompt:
      "Should the Supreme Court give due course to Apex Builders' direct Petition for Certiorari? Explain.",
    suggestedAnswer:
      "No, the Supreme Court should dismiss the petition outright for violation of the doctrine of hierarchy of courts. Although the Supreme Court, the Court of Appeals, and the Regional Trial Courts share concurrent original jurisdiction to issue extraordinary writs such as certiorari under Rule 65, this concurrence does not grant litigants unbridled freedom to choose their forum. Under the doctrine of hierarchy of courts, a petition for certiorari assailing an interlocutory order of an RTC must be filed first with the Court of Appeals, and direct recourse to the Supreme Court is allowed only upon showing of special, compelling, and serious reasons (such as genuine issues of transcendental importance or pure questions of law affecting the public interest). Here, Apex Builders bypassed the Court of Appeals over an ordinary RTC interlocutory order without invoking any compelling exception. Hence, the Supreme Court should dismiss the petition.",
    controllingDoctrines: [
      {
        citation: "Rules of Court, Rule 65, Sec. 1 & Sec. 4",
        summary:
          "Certiorari against an RTC interlocutory order involving grave abuse of discretion is properly filed with the Court of Appeals.",
      },
      {
        citation: "Doctrine of Hierarchy of Courts (GIOS-Samar, Inc. v. DOTC, G.R. No. 217158, Mar. 12, 2019)",
        summary:
          "Direct recourse to the Supreme Court despite concurrent jurisdiction is allowed only to resolve pure questions of law, not factual issues, even when transcendental importance is invoked.",
      },
    ],
    materialFacts: [
      "RTC denied Apex Builders' Motion for Reconsideration of an interlocutory order",
      "Apex bypassed the Court of Appeals and filed Rule 65 directly with the Supreme Court",
      "Apex cited concurrent jurisdiction without showing transcendental importance or compelling reason",
    ],
  },
  {
    id: "taxation-002",
    spjiSubjectId: "commercial-tax",
    subject: "Taxation Law",
    topic: "National Taxation · Donor's Tax under TRAIN Law (NIRC Sec. 100)",
    yearLevel: "4L",
    mode: "SC_BAR",
    difficulty: "BAR_STANDARD",
    cutOffLabel: SC_BAR_CUTOFF_LABEL,
    sourceType: "PRACTICE_LAB",
    sourceLabel: "Original practice problem",
    barBasis: "NIRC Sec. 100 as amended by R.A. 10963 (TRAIN)",
    timeLimitSeconds: 720,
    factPattern:
      "To raise urgent working capital during a liquidity crunch, Solaris Trading Corp. sold 10,000 unlisted common shares it held in an unrelated company to an arm's-length buyer, Pacific Ventures Inc., for PHP 6,000,000.00. The fair market value of the shares on the date of sale was PHP 8,000,000.00. The BIR assessed Solaris Trading Corp. for Donor's Tax on the PHP 2,000,000.00 difference under Section 100 of the NIRC, insisting that any transfer for less than full and adequate consideration is automatically subject to Donor's Tax regardless of intent.",
    questionPrompt:
      "Is the BIR assessment for Donor's Tax valid? Explain.",
    suggestedAnswer:
      "No, the BIR assessment for Donor's Tax is invalid. Under Section 100 of the National Internal Revenue Code, as amended by R.A. No. 10963 (TRAIN Law), while a transfer of property (other than real property classified as capital asset) for less than an adequate and full consideration in money or money's worth is generally deemed a gift, a sale, exchange, or other transfer of property made in the ordinary course of business—defined as a transaction which is bona fide, at arm's length, and free from any donative intent—is expressly considered as made for an adequate and full consideration and is exempt from Donor's Tax. Here, Solaris Trading Corp. sold the unlisted shares to an unrelated buyer in a bona fide, arm's-length transaction to raise working capital, completely devoid of donative intent. Therefore, the PHP 2,000,000.00 difference is not subject to Donor's Tax and the BIR assessment must be cancelled.",
    controllingDoctrines: [
      {
        citation: "NIRC Sec. 100, as amended by R.A. No. 10963 (TRAIN Law)",
        summary:
          "Transfers for less than full consideration are exempt from donor's tax if made in the ordinary course of business (bona fide, at arm's length, and free from donative intent).",
      },
    ],
    materialFacts: [
      "Solaris sold unlisted shares for PHP 6M despite PHP 8M fair market value",
      "sale was made to an unrelated arm's-length buyer to raise urgent working capital",
      "BIR assessed Donor's Tax on the PHP 2M difference claiming automatic taxability",
    ],
  },
  {
    id: "commercial-002",
    spjiSubjectId: "commercial-tax",
    subject: "Commercial Law",
    topic: "Intellectual Property · Trademark Infringement (Dominancy Test)",
    yearLevel: "4L",
    mode: "SC_BAR",
    difficulty: "BAR_STANDARD",
    cutOffLabel: SC_BAR_CUTOFF_LABEL,
    sourceType: "PRACTICE_LAB",
    sourceLabel: "Original practice problem",
    barBasis: "R.A. 8293 (IP Code) Sec. 155 & Kolin Electronics",
    timeLimitSeconds: 720,
    factPattern:
      "BrewCraft Corp. is the registered owner of the trademark 'KAPE LUNA' for roasted coffee beans and ready-to-drink coffee beverages under Class 30. Two years later, a competitor, Luna Roasters Inc., began selling bottled cold-brew coffee bearing the bold mark 'KAPE LUNA EXPRESS' in a different bottle shape and color scheme. When sued for trademark infringement under the IP Code, Luna Roasters argued that under the Holistic Test, the different packaging colors and bottle design negate any likelihood of confusion.",
    questionPrompt:
      "Is Luna Roasters Inc. liable for trademark infringement? Explain.",
    suggestedAnswer:
      "Yes, Luna Roasters Inc. is liable for trademark infringement under Section 155 (specifically Section 155.1) of the Intellectual Property Code (R.A. No. 8293). As settled by the Supreme Court En Banc in Kolin Electronics Co., Inc. v. Kolin Philippines International, Inc. (G.R. No. 228165, February 9, 2021), the Holistic Test has been abandoned and the Dominancy Test is now the controlling test in determining likelihood of confusion in trademark infringement cases. Under the Dominancy Test, courts focus on the similarity of the prevalent or dominant features of the competing trademarks—sight, sound, and meaning—that might cause confusion, regardless of differences in packaging or other non-dominant details. Here, Luna Roasters appropriated the exact dominant words 'KAPE LUNA' for identical coffee products under Class 30, creating clear likelihood of confusion despite different bottle shapes and colors. Consequently, Luna Roasters is liable for trademark infringement.",
    controllingDoctrines: [
      {
        citation: "R.A. No. 8293 (IP Code), Sec. 155.1 & Kolin Electronics Co., Inc. v. Kolin Philippines International, Inc. (G.R. No. 228165, Feb. 9, 2021)",
        summary:
          "The Dominancy Test is the controlling test for trademark infringement; the Holistic Test has been abandoned.",
      },
    ],
    materialFacts: [
      "BrewCraft owns registered trademark 'KAPE LUNA' for coffee under Class 30",
      "Luna Roasters sold cold-brew coffee using 'KAPE LUNA EXPRESS'",
      "Luna Roasters invoked the Holistic Test citing different bottle shape and colors",
    ],
  },
  ...politicalExtraQuestions,
  ...commercialTaxExtraQuestions,
  ...civilExtraQuestions,
  ...laborExtraQuestions,
  ...criminalExtraQuestions,
  ...remedialEthicsExtraQuestions,
];

export const getAllBankQuestions = (
  extraQuestions: ExamQuestion[] = []
): ExamQuestion[] => [...extraQuestions, ...sampleQuestions];

export const getQuestion = (
  id: string,
  extraQuestions: ExamQuestion[] = []
): ExamQuestion => {
  const all = [...extraQuestions, ...sampleQuestions];
  return all.find((question) => question.id === id) ?? sampleQuestions[0];
};

export const getQuestionBySubject = (subject: string) =>
  sampleQuestions.find(
    (question) => question.subject.toLowerCase() === subject.toLowerCase()
  ) ?? sampleQuestions[0];

export const getQuestionsBySpjiSubject = (
  spjiSubjectId: SpjiSubjectId,
  extraQuestions: ExamQuestion[] = []
) =>
  [...extraQuestions, ...sampleQuestions].filter(
    (q) => q.spjiSubjectId === spjiSubjectId
  );

export const getSpjiMeta = (id: SpjiSubjectId) =>
  spjiBarSubjects.find((s) => s.id === id) ?? spjiBarSubjects[0];
