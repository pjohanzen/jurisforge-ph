import type { ExamQuestion } from "@/types/exam";

const CUTOFF_LABEL = "June 30, 2026 SC Bar Cut-Off";

export const laborExtraQuestions: ExamQuestion[] = [
  {
    id: "labor-003",
    spjiSubjectId: "labor",
    subject: "Labor Law",
    topic: "Employer-Employee Relationship · Four-Fold & Economic Reality Tests",
    yearLevel: "3L",
    mode: "LAW_SCHOOL",
    difficulty: "BAR_STANDARD",
    cutOffLabel: CUTOFF_LABEL,
    sourceType: "PRACTICE_LAB",
    sourceLabel: "Original practice problem",
    barBasis:
      "Four-Fold Test & Two-Tiered Test (Francisco v. NLRC; Ditiangkin v. Lazada E-Services)",
    timeLimitSeconds: 720,
    factPattern:
      "Marco was engaged by QuickBite Delivery Inc. as a 'partner rider' under a written Service Agreement stating that he was a self-employed provider paid per completed delivery. However, QuickBite required him to wear company-branded uniforms, follow fixed daily shift schedules assigned through its mobile application, and adhere to a proprietary route-tracking algorithm that automatically imposed account suspensions whenever he declined orders. QuickBite also prohibited him from accepting deliveries for competing platforms. After two years of working exclusively for QuickBite and relying on it as his sole source of income, his account was permanently deactivated without notice or explanation, prompting him to file a complaint for illegal dismissal before the Labor Arbiter. QuickBite moved to dismiss, insisting that the Labor Arbiter lacked jurisdiction because the Service Agreement expressly disclaimed any employment relationship.",
    questionPrompt:
      "Does the Labor Arbiter have jurisdiction over Marco's complaint? Explain.",
    suggestedAnswer:
      "Yes, the Labor Arbiter has jurisdiction because an employer-employee relationship exists between QuickBite Delivery Inc. and Marco. Under settled jurisprudence (Francisco v. NLRC; Ditiangkin v. Lazada E-Services Philippines, Inc.), the existence of an employment relationship is determined by law and not by the label attached by the parties in a contract, applying a two-tiered test: the four-fold test, with control as the most crucial element, and the economic dependence test. Here, QuickBite exercised pervasive control not only over the delivery results but also over the means and methods of Marco's work by mandating uniforms, fixed daily shifts, algorithmic route compliance, and disciplinary suspensions for declined orders, while Marco was economically dependent on QuickBite for two years under an exclusivity requirement. Consequently, Marco is an employee of QuickBite, and his illegal dismissal complaint falls squarely within the original and exclusive jurisdiction of the Labor Arbiter under Article 224 of the Labor Code.",
    controllingDoctrines: [
      {
        citation: "Francisco v. NLRC, G.R. No. 170087 & Ditiangkin v. Lazada E-Services Philippines, Inc., G.R. No. 246892",
        summary:
          "Employer-employee status is determined by the four-fold test (especially control over means and methods) and the economic reality test, regardless of contractual labels.",
      },
      {
        citation: "Labor Code Art. 224 (formerly 217)",
        summary:
          "Labor Arbiters have original and exclusive jurisdiction over termination disputes arising from an employer-employee relationship.",
      },
    ],
    materialFacts: [
      "Service Agreement labeled Marco a self-employed provider paid per delivery",
      "QuickBite mandated branded uniforms, fixed daily shifts, and route-tracking compliance",
      "declined orders triggered automatic account suspensions",
      "Marco was barred from working for competitors and relied solely on QuickBite for two years",
      "account was permanently deactivated without notice or explanation",
    ],
  },
  {
    id: "labor-004",
    spjiSubjectId: "labor",
    subject: "Labor Law",
    topic: "Contracting & Subcontracting · Labor-Only vs. Legitimate Job Contracting",
    yearLevel: "3L",
    mode: "LAW_SCHOOL",
    difficulty: "BAR_STANDARD",
    cutOffLabel: CUTOFF_LABEL,
    sourceType: "PRACTICE_LAB",
    sourceLabel: "Original practice problem",
    barBasis: "Labor Code Art. 106 & DOLE D.O. No. 174-17",
    timeLimitSeconds: 720,
    factPattern:
      "Pacifica Canning Corp. entered into a Manpower Supply Agreement with Zenith Services Co. to deploy 40 fish-cleaning and canning-line workers to Pacifica's tuna processing plant in General Santos City. Zenith had a paid-up capital of only ₱500,000, owned no canning machinery or processing tools, and its deployed personnel used Pacifica's conveyor belts and knives while receiving daily production instructions directly from Pacifica's floor supervisors. When Zenith failed to pay the workers' 13th-month pay and holiday differentials, the workers filed a complaint before the NLRC against both Zenith and Pacifica seeking regularization with Pacifica and solidary payment of their money claims. Pacifica countered that it had already paid Zenith the full contract price and presented a DOLE Certificate of Registration issued in Zenith's favor.",
    questionPrompt:
      "May Pacifica Canning Corp. be held solidarily liable for the workers' money claims and compelled to recognize them as its regular employees? Explain.",
    suggestedAnswer:
      "Yes, Pacifica Canning Corp. is solidarily liable for the workers' money claims and must recognize them as its regular employees. Under Article 106 of the Labor Code and DOLE Department Order No. 174, Series of 2017, labor-only contracting exists where the contractor lacks substantial capital (at least ₱5,000,000 paid-up capital for corporations) or investment in tools and equipment, and the workers perform activities directly related to the principal's main business, or where the contractor does not exercise the right of control over the workers' performance. Moreover, jurisprudence holds that a DOLE Certificate of Registration is not conclusive proof of legitimate job contracting when actual operations prove otherwise. Here, Zenith possessed only ₱500,000 in paid-up capital, supplied no tools or machinery, deployed workers performing core tuna canning functions, and relinquished direct supervision to Pacifica's floor supervisors. Therefore, Zenith is a mere labor-only contractor acting as Pacifica's agent, rendering Pacifica the direct employer of the 40 workers and solidarily liable for their unpaid monetary benefits.",
    controllingDoctrines: [
      {
        citation: "Labor Code Art. 106 & DOLE D.O. No. 174, Series of 2017",
        summary:
          "Lack of substantial capital (₱5M threshold) or equipment coupled with performance of core activities, or lack of control by the contractor, constitutes prohibited labor-only contracting.",
      },
      {
        citation: "Alilin v. Petron Corporation, G.R. No. 177592; Babas v. Lorenzo Shipping Corporation, G.R. No. 186091",
        summary:
          "A principal claiming that its contractor is legitimate bears the burden of proving it (Alilin). A DOLE certificate of registration is not conclusive evidence of that status (Babas). In labor-only contracting, the principal is deemed the employer of the workers supplied.",
      },
    ],
    materialFacts: [
      "Zenith had only ₱500,000 paid-up capital and owned no canning tools or machinery",
      "deployed workers performed fish-cleaning and canning-line duties at Pacifica's tuna plant",
      "Pacifica's floor supervisors gave daily production instructions directly to the workers",
      "Pacifica invoked full payment to Zenith and Zenith's DOLE Certificate of Registration",
    ],
  },
  {
    id: "labor-005",
    spjiSubjectId: "labor",
    subject: "Labor Law",
    topic: "Probationary Employment · Reasonable Standards Made Known at Engagement",
    yearLevel: "3L",
    mode: "LAW_SCHOOL",
    difficulty: "BAR_STANDARD",
    cutOffLabel: CUTOFF_LABEL,
    sourceType: "PRACTICE_LAB",
    sourceLabel: "Original practice problem",
    barBasis:
      "Labor Code Art. 296 & Abbott Laboratories, Philippines v. Alcaraz",
    timeLimitSeconds: 720,
    factPattern:
      "On January 15, 2024, Clara was hired by Meridian Pharma Inc. as a Medical Affairs Officer under a written six-month employment contract stating that her retention depended on 'satisfactory performance to be evaluated by management.' At the time of her hiring, Meridian's HR department did not furnish Clara with any job description, key performance indicators, or written criteria explaining what constituted satisfactory performance. On June 10, 2024, Meridian served Clara a notice of termination effective June 15, 2024, stating that she failed to meet company expectations based on an internal grading rubric shown to her for the very first time during her exit interview. Clara filed a complaint for illegal dismissal, while Meridian argued that it had every right to terminate her before the sixth month for failing to qualify.",
    questionPrompt: "Was Clara validly dismissed? Explain.",
    suggestedAnswer:
      "No, Clara was illegally dismissed because she is deemed a regular employee from the time of her engagement. Under Article 296 (formerly 281) of the Labor Code and Abbott Laboratories, Philippines v. Alcaraz, an employer hiring a probationary employee must make known to the employee the reasonable standards under which the employee will qualify as a regular employee at the time of engagement; failure to do so converts the employee into a regular employee from day one, except where the job's basic standards are self-evident. Here, Clara's specialized role as a Medical Affairs Officer was evaluated against a specific internal grading rubric that Meridian never disclosed at the time of hiring and revealed only during her exit interview, leaving the vague phrase 'satisfactory performance' insufficient to satisfy the statutory requirement. Consequently, Clara attained regular status from engagement and could only be dismissed for a just or authorized cause with due process, rendering her termination illegal.",
    controllingDoctrines: [
      {
        citation: "Labor Code Art. 296 (formerly 281)",
        summary:
          "A probationary employee may be terminated for failure to qualify under reasonable standards made known by the employer at the time of engagement.",
      },
      {
        citation: "Abbott Laboratories, Philippines v. Alcaraz, G.R. No. 192571",
        summary:
          "Failure to communicate reasonable regularization standards at the time of engagement renders the employee regular from the start, unless the standards are basic and self-evident.",
      },
    ],
    materialFacts: [
      "Clara was hired as Medical Affairs Officer under a six-month contract requiring 'satisfactory performance'",
      "no job description, KPIs, or written criteria were provided at engagement",
      "terminated five days before the sixth month based on an internal grading rubric",
      "internal grading rubric was shown to Clara for the first time during her exit interview",
    ],
  },
  {
    id: "labor-006",
    spjiSubjectId: "labor",
    subject: "Labor Law",
    topic: "Management Prerogative · Constructive Dismissal via Unreasonable Transfer",
    yearLevel: "3L",
    mode: "LAW_SCHOOL",
    difficulty: "BAR_STANDARD",
    cutOffLabel: CUTOFF_LABEL,
    sourceType: "PRACTICE_LAB",
    sourceLabel: "Original practice problem",
    barBasis:
      "Morales v. Harbour Centre Port Terminal, Inc. & Blue Dairy Corp. v. NLRC",
    timeLimitSeconds: 720,
    factPattern:
      "Tessa served for eight years as Branch Operations Manager of MetroVault Bank in Cebu City, supervising 18 employees and earning ₱95,000 monthly. Two weeks after Tessa reported anomalous loan approvals involving the Regional Vice President to the bank's Audit Committee, management issued a memorandum immediately reassigning her as a 'Special Projects Researcher' at a remote sub-branch in northern Samar with no subordinates, no defined duties, and a desk placed inside a storage room, although her monthly salary remained unchanged. When Tessa sought reconsideration citing her family responsibilities in Cebu and the absence of clear duties, the Regional Vice President told her to 'take the transfer or resign.' Feeling humiliated and stripped of meaningful work, Tessa stopped reporting and filed a complaint for illegal dismissal, which MetroVault opposed as a valid exercise of managerial authority since her salary was untouched.",
    questionPrompt:
      "Does Tessa's complaint for illegal dismissal have merit? Explain.",
    suggestedAnswer:
      "Yes, Tessa's complaint for illegal dismissal has merit because her retaliatory reassignment amounts to constructive dismissal. While the transfer of personnel is a recognized management prerogative, jurisprudence (Blue Dairy Corp. v. NLRC; Morales v. Harbour Centre Port Terminal, Inc.) holds that such prerogative cannot be exercised in bad faith or in a manner that is unreasonable, inconvenient, prejudicial to the employee, or involves a demotion in rank or diminution of salaries, benefits, and privileges. Even when an employee's salary is maintained, a sudden transfer that strips a managerial employee of supervisory authority, assigns vague or non-existent duties in humiliating conditions, and is motivated by retaliation renders continued employment impossible or unbearable. Here, MetroVault's abrupt transfer of Tessa to a remote storage-room desk with no subordinates two weeks after her audit report, coupled with the ultimatum to 'take the transfer or resign,' constitutes an oppressive demotion in rank and bad-faith constructive dismissal. Accordingly, Tessa is entitled to reinstatement or separation pay in lieu thereof, full backwages, and damages.",
    controllingDoctrines: [
      {
        citation: "Morales v. Harbour Centre Port Terminal, Inc., G.R. No. 174208 & Blue Dairy Corp. v. NLRC, G.R. No. 129843",
        summary:
          "A transfer is invalid and amounts to constructive dismissal when tainted with bad faith, unreasonable inconvenience, or a demotion in rank, even if the employee's salary is not reduced.",
      },
    ],
    materialFacts: [
      "Tessa was Branch Operations Manager in Cebu City supervising 18 employees for eight years",
      "reassigned two weeks after reporting anomalous loan approvals by the Regional Vice President",
      "transferred to a remote sub-branch in northern Samar with no subordinates, no defined duties, and a desk in a storage room",
      "monthly salary of ₱95,000 was retained, but she was told to 'take the transfer or resign'",
    ],
  },
  {
    id: "labor-007",
    spjiSubjectId: "labor",
    subject: "Labor Law",
    topic: "Authorized Causes · Retrenchment to Prevent Losses",
    yearLevel: "3L",
    mode: "SC_BAR",
    difficulty: "BAR_STANDARD",
    cutOffLabel: CUTOFF_LABEL,
    sourceType: "PRACTICE_LAB",
    sourceLabel: "Original practice problem",
    barBasis:
      "Labor Code Art. 298 & Lopez Sugar Corp. v. Federation of Free Workers",
    timeLimitSeconds: 720,
    factPattern:
      "Citing rising fuel costs and a projected 15% drop in quarterly revenues, Horizon Apparel Corp. decided to downsize its workforce by dismissing 25 factory sewers, including Lorna, who had worked for the company for ten years. On March 1, 2025, Horizon handed Lorna a written notice informing her that her employment would end on March 15, 2025, and mailed a copy of the notice to the DOLE Regional Office on the same date, offering separation pay equivalent to one-half month pay per year of service. During the proceedings before the Labor Arbiter, Horizon submitted only unaudited internal income statements prepared by its accounting clerk and failed to show that it had first adopted cost-cutting measures or applied objective selection criteria such as seniority or efficiency ratings. Lorna challenged the validity of her dismissal.",
    questionPrompt: "Was Lorna's termination valid? Explain.",
    suggestedAnswer:
      "No, Lorna's termination was invalid for failure to comply with both the substantive and procedural requirements of retrenchment to prevent losses. Under Article 298 (formerly 283) of the Labor Code, as applied in Lopez Sugar Corp. v. Federation of Free Workers and Asian Alcohol Corp. v. NLRC, valid retrenchment requires: (1) proof of substantial, serious, actual or reasonably imminent business losses, normally shown by financial statements audited by independent external auditors; (2) that retrenchment is reasonably necessary and resorted to only after less drastic cost-cutting measures fail; (3) the use of fair and reasonable selection criteria such as seniority, status, or efficiency; (4) payment of statutory separation pay; and (5) written notice served on both the employee and the DOLE at least 30 days prior to the intended date of termination. Here, Horizon relied merely on unaudited internal income statements, failed to prove prior cost-cutting measures or fair selection criteria, and gave only 14 days' notice instead of the mandatory 30-day advance notice to Lorna and the DOLE. Consequently, Lorna was illegally dismissed and is entitled to reinstatement with full backwages.",
    controllingDoctrines: [
      {
        citation: "Labor Code Art. 298 (formerly 283)",
        summary:
          "Retrenchment to prevent losses requires written notice to both the worker and the DOLE at least one month before the intended date and payment of separation pay.",
      },
      {
        citation: "Lopez Sugar Corp. v. Federation of Free Workers, G.R. Nos. 75700-01; Asian Alcohol Corp. v. NLRC, G.R. No. 131108",
        summary:
          "Losses must be substantial and reasonably imminent and be sufficiently proven, normally by independently audited financial statements, with less drastic measures tried first (Lopez Sugar); the employees to be retrenched must be chosen by fair and reasonable criteria (Asian Alcohol).",
      },
    ],
    materialFacts: [
      "Horizon cited rising fuel costs and a projected 15% revenue drop",
      "written notice to Lorna and DOLE was given on March 1 for a March 15 termination (14 days)",
      "Horizon submitted only unaudited internal income statements prepared by its accounting clerk",
      "no proof of prior cost-cutting measures or fair selection criteria like seniority or efficiency",
    ],
  },
  {
    id: "labor-008",
    spjiSubjectId: "labor",
    subject: "Labor Law",
    topic: "Bona Fide Suspension of Operations · Floating Status Exceeding Six Months",
    yearLevel: "BAR",
    mode: "SC_BAR",
    difficulty: "BAR_STANDARD",
    cutOffLabel: CUTOFF_LABEL,
    sourceType: "PRACTICE_LAB",
    sourceLabel: "Original practice problem",
    barBasis:
      "Labor Code Art. 301 & Exocet Security and Allied Services Corp. v. Serrano",
    timeLimitSeconds: 720,
    factPattern:
      "Mateo was a regular security guard employed by Sentinel Shield Security Agency and assigned to guard the warehouse of Apex Electronics in Laguna. On February 1, 2024, Apex Electronics terminated its security service contract with Sentinel Shield, prompting Sentinel Shield to relieve Mateo from his post and place him on off-detail status with instructions to wait for his next assignment. Mateo regularly reported to the agency's headquarters to inquire about new postings, yet Sentinel Shield neither deployed him to another client nor paid him any wages or separation pay. On September 10, 2024—more than seven months after he was pulled out—Mateo filed a complaint for illegal dismissal, to which Sentinel Shield replied that Mateo was never dismissed and remained on its active roster awaiting a suitable vacancy.",
    questionPrompt: "Is Sentinel Shield's defense tenable? Explain.",
    suggestedAnswer:
      "No, Sentinel Shield's defense is untenable because placing Mateo on off-detail or floating status beyond six months ripened into constructive and illegal dismissal. Under Article 301 (formerly 286) of the Labor Code, applied by analogy to security guards placed on temporary off-detail status (Exocet Security and Allied Services Corp. v. Serrano), a bona fide suspension of employment or floating status shall not exceed six (6) months. Before the lapse of six months, the security agency must either reinstate the guard to a new post or validly terminate employment for an authorized cause with payment of separation pay; otherwise, failure to reassign the guard after six months constitutes constructive dismissal. Here, Sentinel Shield left Mateo without any assignment or pay for more than seven months despite his diligent reporting to headquarters, and nothing shows that he refused an offered post, unlike the guard in Exocet, whose claim failed for that reason. Therefore, Sentinel Shield's defense fails, and Mateo is entitled to reinstatement or separation pay plus full backwages reckoned from the expiration of the six-month period.",
    controllingDoctrines: [
      {
        citation: "Labor Code Art. 301 (formerly 286)",
        summary:
          "Bona fide suspension of business operations for a period not exceeding six months does not terminate employment, after which the employer must reinstate the employee.",
      },
      {
        citation: "Exocet Security and Allied Services Corp. v. Serrano, G.R. No. 198538",
        summary:
          "Floating or off-detail status is allowed for at most six months, after which failure to reassign ordinarily amounts to constructive dismissal; Exocet itself found none because the guard had refused an offered reassignment.",
      },
    ],
    materialFacts: [
      "Mateo was a regular security guard relieved from his post on February 1, 2024 after client contract termination",
      "placed on off-detail status with instructions to wait for a new assignment",
      "regularly reported to headquarters but received no new post, wages, or separation pay",
      "filed illegal dismissal complaint on September 10, 2024, more than seven months later",
    ],
  },
  {
    id: "labor-009",
    spjiSubjectId: "labor",
    subject: "Labor Law",
    topic: "Wage Protection · Non-Diminution of Benefits & Company Practice",
    yearLevel: "BAR",
    mode: "SC_BAR",
    difficulty: "CURVEBALL",
    cutOffLabel: CUTOFF_LABEL,
    sourceType: "PRACTICE_LAB",
    sourceLabel: "Original practice problem",
    barBasis:
      "Labor Code Art. 100 & Vergara, Jr. v. Coca-Cola Bottlers Philippines, Inc.",
    timeLimitSeconds: 720,
    factPattern:
      "For nine consecutive years from 2015 to 2023, Solaris Manufacturing Corp. granted all its rank-and-file employees an annual 'Mid-Year Rice and Grocery Allowance' of ₱10,000 every June, regardless of whether the company posted profits or incurred losses, and without any written condition in the CBA or employee handbook. During the same period, Solaris also paid a year-end 'Productivity Incentive' strictly conditioned under its employee handbook on achieving at least 95% plant output efficiency. In 2024, citing tightening margins, management unilaterally discontinued both the ₱10,000 Mid-Year Rice and Grocery Allowance and the year-end Productivity Incentive, noting that plant output efficiency for 2024 fell to 82%. The union filed a complaint challenging the withdrawal of both benefits.",
    questionPrompt:
      "May Solaris Manufacturing Corp. validly discontinue both the Mid-Year Rice and Grocery Allowance and the year-end Productivity Incentive? Explain.",
    suggestedAnswer:
      "No, Solaris Manufacturing Corp. may not discontinue the Mid-Year Rice and Grocery Allowance, but it may validly withhold the year-end Productivity Incentive for 2024. Under Article 100 of the Labor Code and Vergara, Jr. v. Coca-Cola Bottlers Philippines, Inc., the principle of non-diminution of benefits prohibits an employer from unilaterally eliminating or reducing a benefit that has ripened into a company practice—meaning it was granted consistently and deliberately over a long period of time, not due to a doubtful or difficult question of law, and without conditions. Conversely, a conditional bonus or incentive does not become a demandable obligation when the pre-established condition for its grant is not met. Here, the ₱10,000 Mid-Year Rice and Grocery Allowance was granted unconditionally for nine straight years regardless of profitability, thus ripening into an enforceable company practice that cannot be withdrawn; however, the Productivity Incentive was expressly contingent on reaching 95% plant output efficiency, which was not achieved when output fell to 82%. Accordingly, Solaris must restore the Mid-Year Rice and Grocery Allowance, while its non-payment of the 2024 Productivity Incentive is valid.",
    controllingDoctrines: [
      {
        citation: "Labor Code Art. 100 & Vergara, Jr. v. Coca-Cola Bottlers Philippines, Inc., G.R. No. 176985",
        summary:
          "Benefits granted consistently and deliberately over a significant period without conditions ripen into a company practice protected against unilateral diminution or withdrawal.",
      },
      {
        citation: "Producers Bank of the Philippines v. NLRC, G.R. No. 100701",
        summary:
          "A bonus is a management prerogative and is not demandable unless it has become part of wage or compensation; an employer cannot be forced to distribute a bonus it can no longer afford.",
      },
    ],
    materialFacts: [
      "₱10,000 Mid-Year Rice and Grocery Allowance was granted unconditionally for nine consecutive years regardless of profit or loss",
      "year-end Productivity Incentive was expressly conditioned in the handbook on 95% plant output efficiency",
      "management unilaterally discontinued both benefits in 2024 citing tightening margins",
      "plant output efficiency in 2024 fell to 82%",
    ],
  },
  {
    id: "labor-010",
    spjiSubjectId: "labor",
    subject: "Labor Law",
    topic: "Labor Relations · Unfair Labor Practice & Duty to Bargain Collectively",
    yearLevel: "BAR",
    mode: "SC_BAR",
    difficulty: "BAR_STANDARD",
    cutOffLabel: CUTOFF_LABEL,
    sourceType: "PRACTICE_LAB",
    sourceLabel: "Original practice problem",
    barBasis:
      "Labor Code Arts. 259 & 263; Standard Chartered Bank Employees Union v. Confesor",
    timeLimitSeconds: 720,
    factPattern:
      "Shortly after Samahan ng mga Manggagawa sa Kalinga (SMK) was certified as the sole and exclusive bargaining agent of the rank-and-file workers of Kalinga Footwear Inc., SMK submitted its collective bargaining proposals to management. Over the next six months, Kalinga's negotiators repeatedly postponed scheduled meetings, sent representatives who had no authority to make commitments, rejected every economic proposal without offering any counter-proposal, and simultaneously circulated memos warning employees that union membership would jeopardize their year-end bonuses. When negotiations stalled completely, SMK filed a complaint before the Labor Arbiter charging Kalinga Footwear Inc. with violating the workers' labor relations rights. Kalinga argued that the law does not compel an employer to agree to a union's proposals.",
    questionPrompt:
      "Will SMK's complaint against Kalinga Footwear Inc. prosper? Explain.",
    suggestedAnswer:
      "Yes, SMK's complaint for unfair labor practice will prosper. Under Article 259(a) and (g) (formerly 248) in relation to Article 263 (formerly 252) of the Labor Code, it is an unfair labor practice for an employer to interfere with, restrain, or coerce employees in the exercise of their right to self-organization, or to violate the duty to bargain collectively in good faith. While the duty to bargain does not compel either party to agree to a proposal or make a concession, jurisprudence (Standard Chartered Bank Employees Union v. Confesor) holds that 'surface bargaining'—going through the motions of negotiating without any sincere intention of reaching an agreement—violates the duty to bargain in good faith. Here, Kalinga's repeated postponements, dispatch of unauthorized representatives, and blanket rejection of proposals without counter-offers demonstrate bad-faith surface bargaining, while its memos threatening year-end bonuses constitute unlawful interference and coercion against union membership. Hence, Kalinga Footwear Inc. is liable for unfair labor practice.",
    controllingDoctrines: [
      {
        citation: "Labor Code Art. 259(a) & (g) (formerly 248) and Art. 263 (formerly 252)",
        summary:
          "Coercing employees to discourage unionism and violating the duty to bargain collectively in good faith constitute Unfair Labor Practice.",
      },
      {
        citation: "Standard Chartered Bank Employees Union (NUBE) v. Confesor, G.R. No. 114974",
        summary:
          "Surface bargaining—merely going through the motions of negotiation without sincere intent to reach an agreement—breaches the duty to bargain in good faith, although the Court found that it was not proven in that case.",
      },
    ],
    materialFacts: [
      "SMK was certified as sole and exclusive bargaining agent and submitted CBA proposals",
      "Kalinga repeatedly postponed meetings and sent representatives lacking authority to commit",
      "management rejected every economic proposal without making any counter-proposal",
      "company circulated memos warning that union membership would jeopardize year-end bonuses",
    ],
  },
  {
    id: "labor-011",
    spjiSubjectId: "labor",
    subject: "Labor Law",
    topic: "Strikes & Lockouts · Liability of Union Officers vs. Ordinary Members",
    yearLevel: "BAR",
    mode: "SC_BAR",
    difficulty: "CURVEBALL",
    cutOffLabel: CUTOFF_LABEL,
    sourceType: "PRACTICE_LAB",
    sourceLabel: "Original practice problem",
    barBasis:
      "Labor Code Arts. 278 & 279; Gold City Integrated Port Service, Inc. v. NLRC",
    timeLimitSeconds: 720,
    factPattern:
      "Following a bargaining deadlock with Crown Steel Corp., the rank-and-file union staged a strike on April 10, 2025, without conducting a strike vote among its members and without filing a notice of strike with the NCMB. During the strike, union president Ramon and union secretary Liza led the picket line, while ordinary union member Dante merely marched peacefully holding a placard and never obstructed ingress or egress, whereas another ordinary member, Paolo, hurled rocks at delivery trucks and injured a company driver. Crown Steel filed a petition to declare the strike illegal and sought the dismissal of Ramon, Liza, Dante, and Paolo. All four argued that the right to strike is constitutionally protected and none of them may be terminated.",
    questionPrompt:
      "Who among Ramon, Liza, Dante, and Paolo may be validly dismissed by Crown Steel Corp.? Explain.",
    suggestedAnswer:
      "Only Ramon, Liza, and Paolo may be validly dismissed, whereas Dante cannot be dismissed. Under Article 278 (formerly 263) of the Labor Code, compliance with the mandatory procedural requirements—including filing a notice of strike with the NCMB, observing the cooling-off period, conducting a strike vote by secret ballot, and observing the seven-day strike ban—is indispensable, and failure to observe them renders the strike illegal. Under Article 279(a) (formerly 264) and Gold City Integrated Port Service, Inc. v. NLRC, the law draws a clear distinction in liability: any union officer who knowingly participates in an illegal strike may be declared to have lost employment status, whereas an ordinary union member cannot be dismissed merely for participating in an illegal strike unless proven to have knowingly participated in the commission of illegal acts during the strike. Here, the strike is illegal for lack of both a notice of strike and a strike vote, justifying the dismissal of union officers Ramon and Liza, as well as ordinary member Paolo who committed violent acts of hurling rocks and injuring a driver; however, Dante merely picketed peacefully without committing any illegal act. Therefore, Crown Steel may validly dismiss Ramon, Liza, and Paolo, but must retain Dante.",
    controllingDoctrines: [
      {
        citation: "Labor Code Art. 278 & Art. 279(a) (formerly 263 & 264)",
        summary:
          "A strike staged without mandatory notice and strike vote is illegal; union officers who knowingly participate lose employment status, while ordinary members are dismissed only for committing illegal acts.",
      },
      {
        citation: "Gold City Integrated Port Service, Inc. v. NLRC, G.R. No. 103560",
        summary:
          "Mere peaceful participation by an ordinary union member in an illegal strike is not a valid ground for dismissal absent proof of specific illegal acts.",
      },
    ],
    materialFacts: [
      "union staged a strike without filing an NCMB notice of strike or holding a strike vote",
      "union president Ramon and union secretary Liza led the picket line",
      "ordinary member Dante marched peacefully with a placard without blocking ingress or egress",
      "ordinary member Paolo hurled rocks at delivery trucks and injured a company driver",
    ],
  },
  {
    id: "labor-012",
    spjiSubjectId: "labor",
    subject: "Labor Law",
    topic: "Termination & Remedies · Validity of Quitclaims and Waivers",
    yearLevel: "BAR",
    mode: "SC_BAR",
    difficulty: "BAR_STANDARD",
    cutOffLabel: CUTOFF_LABEL,
    sourceType: "PRACTICE_LAB",
    sourceLabel: "Original practice problem",
    barBasis:
      "Periquet v. NLRC & Goodrich Manufacturing Corp. v. Ativo",
    timeLimitSeconds: 720,
    factPattern:
      "After 14 years of regular service as a machinist earning ₱28,000 a month at Atlas Metalworks Corp., Nestor was abruptly dismissed without just or authorized cause on May 2, 2025. Knowing that Nestor's wife was then hospitalized for emergency surgery and that he had no savings, the HR Manager offered him ₱45,000 in cash on the condition that he immediately sign a pre-printed 'Release, Waiver, and Quitclaim' relinquishing all claims for backwages, separation pay, and illegal dismissal, even though his statutory separation pay and accrued benefits alone exceeded ₱210,000. Desperate for hospital funds, Nestor signed the document before a notary public and received the ₱45,000, but two months later filed a complaint for illegal dismissal. Atlas Metalworks moved to dismiss, contending that the notarized document voluntarily executed by Nestor bars any further claim.",
    questionPrompt:
      "Does the signed document bar Nestor's complaint for illegal dismissal? Explain.",
    suggestedAnswer:
      "No, the notarized quitclaim does not bar Nestor's complaint for illegal dismissal because it is invalid for having been wangled from him by exploiting his desperate situation and for an unconscionably low consideration. Under settled jurisprudence (Periquet v. NLRC; Goodrich Manufacturing Corp. v. Ativo), while deeds of release and quitclaim are not per se void when voluntarily entered into for a reasonable settlement, they are strictly scrutinized and frowned upon in labor law because employers and employees do not stand on equal footing. A quitclaim is struck down where there is clear proof that the waiver was wangled from an unsuspecting or gullible person, or where its terms are unconscionable on their face; it binds only when made voluntarily, with full understanding, and for a credible and reasonable consideration. Here, Atlas Metalworks took advantage of Nestor's wife's emergency hospitalization to extract a pre-printed waiver for ₱45,000—less than a quarter of his over ₱210,000 in statutory entitlements following an unlawful dismissal. Consequently, the quitclaim is void and does not preclude Nestor's illegal dismissal suit, although the ₱45,000 already received shall be deducted from his final monetary award.",
    controllingDoctrines: [
      {
        citation: "Periquet v. NLRC, G.R. No. 91298 & Goodrich Manufacturing Corp. v. Ativo, G.R. No. 188002",
        summary:
          "A voluntary quitclaim for a reasonable settlement binds the parties, as both cases held; it is annulled only when wangled from an unsuspecting or gullible person or when its terms are unconscionable.",
      },
    ],
    materialFacts: [
      "Nestor served 14 years as a regular machinist earning ₱28,000 monthly before abrupt dismissal without cause",
      "HR knew his wife was hospitalized for emergency surgery and he had no savings",
      "offered ₱45,000 cash conditioned on signing a pre-printed Release, Waiver, and Quitclaim",
      "Nestor's statutory separation pay and accrued benefits alone exceeded ₱210,000",
    ],
  },
];
