import type { ExamQuestion } from "@/types/exam";

const SC_BAR_CUTOFF_LABEL = "June 30, 2026 SC Bar Cut-Off";

export const politicalExtraQuestions: ExamQuestion[] = [
  {
    id: "political-004",
    spjiSubjectId: "political",
    subject: "Political Law",
    topic: "Constitutional Law I · Equal Protection & Standards of Review",
    yearLevel: "1L",
    mode: "LAW_SCHOOL",
    difficulty: "BAR_STANDARD",
    cutOffLabel: SC_BAR_CUTOFF_LABEL,
    sourceType: "PRACTICE_LAB",
    sourceLabel: "Original practice problem",
    barBasis: "1987 Constitution, Art. III, Sec. 1; People v. Cayat; Serrano v. Gallant Maritime",
    timeLimitSeconds: 720,
    factPattern:
      "The Sangguniang Panlungsod of Iloilo enacted an ordinance requiring all app-based ride-hailing and parcel-courier drivers operating within city limits to be natural-born Filipino citizens who have resided in the city for at least five years. Traditional taxi and tricycle drivers plying the exact same city thoroughfares were completely exempted from both the citizenship and residency requirements. The city justified the measure as necessary to ease traffic congestion and promote local livelihood. Mateo, a naturalized Filipino citizen and licensed ride-hailing driver residing in neighboring Pavia, filed a petition before the Regional Trial Court to nullify the ordinance as arbitrary and discriminatory. In its comment, the city contended that local legislatures enjoy broad regulatory discretion and that the ordinance operates uniformly on all ride-hailing drivers.",
    questionPrompt:
      "Should the Regional Trial Court declare the ordinance unconstitutional? Explain.",
    suggestedAnswer:
      "Yes, the Regional Trial Court should declare the ordinance unconstitutional for violating the equal protection clause. Under Article III, Section 1 of the 1987 Constitution, a valid legislative classification must rest on substantial distinctions, be germane to the purpose of the law, not be limited to existing conditions only, and apply equally to all members of the same class; moreover, a classification that burdens a fundamental right or disadvantages a suspect class is subject to strict scrutiny, requiring the government to show a compelling state interest and narrowly tailored means. Here, singling out app-based drivers while exempting traditional taxi and tricycle drivers using the same roads bears no substantial or rational connection to easing traffic congestion. Worse, preferring natural-born over naturalized Filipino citizens has nothing to do with easing traffic congestion or promoting local livelihood, so that distinction fails even rational basis review. Therefore, the ordinance is unconstitutional and void.",
    controllingDoctrines: [
      {
        citation: "1987 Constitution, Art. III, Sec. 1; People v. Cayat (G.R. No. L-45987, May 5, 1939)",
        summary:
          "Equal protection requires that a classification rest on substantial distinctions, be germane to the statutory purpose, not be limited to existing conditions, and apply equally to all members of the same class.",
      },
      {
        citation: "Central Bank Employees Association, Inc. v. BSP (G.R. No. 148208); Serrano v. Gallant Maritime Services, Inc. (G.R. No. 167614)",
        summary:
          "Classifications involving suspect classes or fundamental rights are subjected to strict scrutiny, shifting the burden to the State to prove a compelling state interest and the least restrictive means.",
      },
    ],
    materialFacts: [
      "Ordinance requires app-based drivers to be natural-born Filipino citizens with five-year city residency",
      "Traditional taxi and tricycle drivers on the same roads are completely exempted",
      "City invokes traffic congestion and local livelihood as its justifications",
      "Mateo is a naturalized Filipino citizen and ride-hailing driver living in Pavia",
    ],
  },
  {
    id: "political-005",
    spjiSubjectId: "political",
    subject: "Political Law",
    topic: "Constitutional Law I · Non-Delegability of Legislative Power",
    yearLevel: "1L",
    mode: "LAW_SCHOOL",
    difficulty: "BAR_STANDARD",
    cutOffLabel: SC_BAR_CUTOFF_LABEL,
    sourceType: "PRACTICE_LAB",
    sourceLabel: "Original practice problem",
    barBasis: "1987 Constitution, Art. VI, Sec. 1; Abakada Guro v. Ermita; Ynot v. IAC",
    timeLimitSeconds: 720,
    factPattern:
      "Congress passed Republic Act No. 12999 creating the National Digital Commerce Board to oversee online marketplaces. Section 8 of the statute merely provides that the Board shall have full authority to define prohibited digital trade practices and impose administrative fines or order business closures as it may deem fit and expedient. The statute contains no declaration of policy, no criteria identifying what acts are prohibited, and no ceiling or range for the imposable fines. Relying on Section 8, the Board issued a circular outlawing flash-sale discounts exceeding 30 percent and imposing a ₱5,000,000 fine on violating platforms. Haribon Mart, Inc., an e-commerce operator fined under the circular, petitioned the Regional Trial Court to strike down Section 8 and the circular. The Office of the Solicitor General argued that Congress may validly entrust technical regulation to a specialized administrative agency.",
    questionPrompt:
      "Is Section 8 of Republic Act No. 12999 constitutional? Explain.",
    suggestedAnswer:
      "No, Section 8 of Republic Act No. 12999 is unconstitutional because it constitutes an undue delegation of legislative power. Under Article VI, Section 1 of the 1987 Constitution, legislative power is vested exclusively in Congress and cannot be delegated unless the delegating statute satisfies both the completeness test—meaning the law must be complete in all its terms and conditions when it leaves the legislature so that the delegate has nothing to do but enforce it—and the sufficient standard test, which requires adequate guidelines or limitations to map out the boundaries of the delegate's authority. Here, Section 8 fails the completeness test because it leaves to the Board the unbridled discretion to determine what acts are prohibited and what penalties to impose. It likewise fails the sufficient standard test because the statute contains no declaration of policy, criteria, or penalty ceiling, leaving the Board to act merely 'as it may deem fit and expedient.' Consequently, Section 8 and the implementing circular issued under it are void.",
    controllingDoctrines: [
      {
        citation: "1987 Constitution, Art. VI, Sec. 1; Abakada Guro Party List v. Ermita (G.R. No. 168056)",
        summary:
          "Subordinate legislation is valid only if the delegating statute passes both the completeness test and the sufficient standard test.",
      },
      {
        citation: "Eastern Shipping Lines, Inc. v. POEA (G.R. No. 76633); Ynot v. Intermediate Appellate Court (G.R. No. 74457)",
        summary:
          "Eastern Shipping states the completeness and sufficient standard tests and upheld the delegation to the POEA; Ynot struck down as an invalid delegation a measure that gave officials a roving, unguided discretion in disposing of confiscated property.",
      },
    ],
    materialFacts: [
      "Section 8 authorizes the Board to define prohibited practices and impose fines or closures as it may deem fit and expedient",
      "The statute contains no declaration of policy, no criteria for prohibited acts, and no ceiling on fines",
      "The Board banned flash-sale discounts over 30 percent and fined Haribon Mart, Inc. ₱5,000,000",
      "The OSG defends Section 8 as valid rule-making authority of a specialized agency",
    ],
  },
  {
    id: "political-006",
    spjiSubjectId: "political",
    subject: "Political Law",
    topic: "Constitutional Law I · Presidential Appointing Power & Midnight Appointments",
    yearLevel: "1L",
    mode: "SC_BAR",
    difficulty: "CURVEBALL",
    cutOffLabel: SC_BAR_CUTOFF_LABEL,
    sourceType: "PRACTICE_LAB",
    sourceLabel: "Original practice problem",
    barBasis: "1987 Constitution, Art. VII, Sec. 15; Velicaria-Garafil v. Office of the President",
    timeLimitSeconds: 720,
    factPattern:
      "Sixty-five days before the May 2028 presidential elections, the outgoing President signed an appointment paper designating Atty. Lorenzo as Chairperson of the Energy Regulatory Commission. Due to clerical delays in Malacañang, however, the appointment paper was transmitted to the Commission and received by Atty. Lorenzo only forty days before the elections, on which date he took his oath of office and assumed his duties. Upon taking office on 30 June 2028, the newly elected President issued an executive order revoking Atty. Lorenzo's appointment. Atty. Lorenzo filed a petition for certiorari before the Supreme Court, contending that his appointment was already perfected when the outgoing President affixed his signature prior to the two-month election ban.",
    questionPrompt:
      "Will Atty. Lorenzo's petition prosper? Explain.",
    suggestedAnswer:
      "No, Atty. Lorenzo's petition will not prosper because his appointment is a void midnight appointment. Under Article VII, Section 15 of the 1987 Constitution, a President or Acting President is prohibited from making appointments within two months immediately before the next presidential elections and up to the end of his term, except temporary appointments to executive positions when continued vacancies therein will prejudice public service or endanger public safety. In Velicaria-Garafil v. Office of the President, the Supreme Court held that an appointment is a process requiring the concurrence of four elements—authority to appoint and evidence of its exercise, transmittal of the appointment paper, a vacant position, and receipt and acceptance of the appointment by a qualified appointee—all of which must concur before the constitutional ban takes effect. Here, although the appointment paper was signed sixty-five days before the elections, its transmittal, receipt, oath-taking, and assumption of office occurred only forty days before the elections, squarely within the prohibited two-month period, and the permanent post does not fall under the temporary-appointment exception. Thus, the revocation was valid and the petition must be dismissed.",
    controllingDoctrines: [
      {
        citation: "1987 Constitution, Art. VII, Sec. 15",
        summary:
          "Prohibits the President from making appointments two months immediately before the next presidential elections and up to the end of his term, except temporary executive appointments to prevent prejudice to public service or safety.",
      },
      {
        citation: "Velicaria-Garafil v. Office of the President (G.R. No. 203372, June 16, 2015)",
        summary:
          "For an appointment to escape the midnight appointment ban, all the elements of a valid appointment—exercise of the authority to appoint, transmittal, a vacant position, and receipt and acceptance by a qualified appointee—must concur before the two-month prohibition begins.",
      },
    ],
    materialFacts: [
      "Outgoing President signed Atty. Lorenzo's appointment paper 65 days before the presidential elections",
      "Transmittal, receipt, oath-taking, and assumption of office happened only 40 days before the elections",
      "Position is a permanent appointment as Chairperson of the Energy Regulatory Commission",
      "Incoming President revoked the appointment upon assuming office",
    ],
  },
  {
    id: "political-007",
    spjiSubjectId: "political",
    subject: "Political Law",
    topic: "Constitutional Law I · Judicial Review, Standing & Justiciability",
    yearLevel: "1L",
    mode: "SC_BAR",
    difficulty: "BAR_STANDARD",
    cutOffLabel: SC_BAR_CUTOFF_LABEL,
    sourceType: "PRACTICE_LAB",
    sourceLabel: "Original practice problem",
    barBasis: "1987 Constitution, Art. VIII, Sec. 1; Belgica v. Ochoa; David v. Macapagal-Arroyo",
    timeLimitSeconds: 720,
    factPattern:
      "The Senate and the House of Representatives adopted a concurrent resolution endorsing a pending bill that would realign ₱10 billion from the Department of Health's unprogrammed appropriations to a new infrastructure fund, although the bill had not yet been passed on third reading or signed by the President. Alarmed by the proposed realignment, Concerned Citizens for Health, a non-stock civic organization whose members are income taxpayers, filed a direct petition for certiorari and prohibition before the Supreme Court to declare the proposed bill unconstitutional. The respondents moved to dismiss the petition on the grounds that the suit was premature, that the petitioners lacked a personal and substantial interest, and that budgetary allocations are beyond judicial scrutiny. The petitioners countered that the matter involves transcendental importance affecting public health.",
    questionPrompt:
      "Should the Supreme Court give due course to the petition? Explain.",
    suggestedAnswer:
      "No, the Supreme Court should dismiss the petition for lack of an actual case or controversy. Under Article VIII, Section 1 of the 1987 Constitution and settled jurisprudence, the exercise of judicial review requires four indispensable requisites: (1) an actual case or controversy calling for the exercise of judicial power, (2) legal standing (locus standi) of the party challenging the act, (3) raising the constitutional question at the earliest opportunity, and (4) that the constitutional question is the very lis mota of the case. While alleged constitutional violations in budgetary transfers are justiciable under the Court's expanded certiorari jurisdiction and locus standi may be relaxed for matters of transcendental importance, the absence of an actual, ripe controversy cannot be waived because courts do not render advisory opinions on un-enacted legislation. Here, the assailed measure is merely a pending bill endorsed by a concurrent resolution and has not yet been enacted into law, meaning no legally enforceable right has been breached or immediately threatened. Accordingly, the petition is premature and must be dismissed.",
    controllingDoctrines: [
      {
        citation: "1987 Constitution, Art. VIII, Sec. 1; Belgica v. Ochoa (G.R. No. 208566)",
        summary:
          "Judicial review requires an actual case or controversy involving a legally demandable and enforceable right; courts do not render advisory opinions, and a bill not yet enacted presents no such controversy.",
      },
      {
        citation: "David v. Macapagal-Arroyo (G.R. No. 171396); Falcis III v. Civil Registrar General (G.R. No. 217910)",
        summary:
          "While locus standi may be relaxed in cases of transcendental importance, the requirement of an actual, ripe case or controversy remains strictly mandatory.",
      },
    ],
    materialFacts: [
      "Congress only adopted a concurrent resolution endorsing a pending bill not yet passed on third reading or signed into law",
      "Concerned Citizens for Health filed a direct petition before the Supreme Court to nullify the proposed bill",
      "Petitioners invoke taxpayer status and transcendental importance",
      "Respondents move to dismiss for prematurity, lack of standing, and non-justiciability",
    ],
  },
  {
    id: "political-008",
    spjiSubjectId: "political",
    subject: "Political Law",
    topic: "Constitutional Law II · Freedom of Religion & Benevolent Neutrality",
    yearLevel: "2L",
    mode: "LAW_SCHOOL",
    difficulty: "BAR_STANDARD",
    cutOffLabel: SC_BAR_CUTOFF_LABEL,
    sourceType: "PRACTICE_LAB",
    sourceLabel: "Original practice problem",
    barBasis: "1987 Constitution, Art. III, Sec. 5; Estrada v. Escritor",
    timeLimitSeconds: 720,
    factPattern:
      "Corazon, a court stenographer assigned to a Regional Trial Court in Cebu, had been living together for fifteen years with Ramon, a man who had been separated in fact from his legal wife for over two decades. Both Corazon and Ramon were devoted members of a recognized Christian congregation that formally approved and solemnized their union through a written pledge of faithfulness after confirming that Ramon's prior marriage had irrevocably broken down. A disgruntled litigant filed an administrative complaint for disgraceful and immoral conduct against Corazon under the Civil Service Rules. During the administrative investigation, Corazon proved the sincerity of her religious beliefs and established that her domestic life never impaired her court duties or caused any scandal in the workplace. The Office of the Court Administrator recommended her dismissal solely by invoking general standards of public morality without presenting proof of concrete harm to the judiciary.",
    questionPrompt:
      "Should Corazon be held administratively liable for disgraceful and immoral conduct? Explain.",
    suggestedAnswer:
      "No, Corazon should not be held administratively liable because her religious practice is entitled to accommodation under the free exercise of religion clause. Under Article III, Section 5 of the 1987 Constitution, as interpreted in Estrada v. Escritor, Philippine jurisprudence adopts the benevolent neutrality-accommodation approach and applies the compelling state interest test whenever a neutral, generally applicable rule burdens a sincere religious belief. Under this test, the State must grant an exemption unless it proves that (1) a compelling state interest justifies the burden on religious exercise, and (2) it has used the least intrusive means to achieve that interest. Here, Corazon proved that her union was sincerely undertaken in accordance with her congregation's recognized religious tenets and caused no disruption to her public duties, whereas the Office of the Court Administrator failed to demonstrate any compelling state interest or show that dismissal was the least intrusive means. Hence, the administrative complaint must be dismissed.",
    controllingDoctrines: [
      {
        citation: "1987 Constitution, Art. III, Sec. 5; Estrada v. Escritor (A.M. No. P-02-1651, Aug. 4, 2003 & June 22, 2006)",
        summary:
          "The Constitution adopts benevolent neutrality-accommodation; a sincere religious practice burdened by a neutral rule must be exempted unless the State proves a compelling state interest and the least intrusive means.",
      },
    ],
    materialFacts: [
      "Corazon, a court stenographer, lived with a married man separated in fact for over 20 years",
      "Their recognized Christian congregation formally approved their union through a written pledge of faithfulness",
      "Corazon proved the sincerity of her religious beliefs and showed no impairment of court duties or workplace scandal",
      "The OCA invoked only general public morality without proving concrete harm or compelling state interest",
    ],
  },
  {
    id: "political-009",
    spjiSubjectId: "political",
    subject: "Political Law",
    topic: "Constitutional Law II · Eminent Domain & Reckoning of Just Compensation",
    yearLevel: "2L",
    mode: "LAW_SCHOOL",
    difficulty: "BAR_STANDARD",
    cutOffLabel: SC_BAR_CUTOFF_LABEL,
    sourceType: "PRACTICE_LAB",
    sourceLabel: "Original practice problem",
    barBasis: "1987 Constitution, Art. III, Sec. 9; Rule 67, Sec. 4; Secretary of DPWH v. Spouses Tecson",
    timeLimitSeconds: 720,
    factPattern:
      "In 2018, the Department of Public Works and Highways entered and built a four-lane national highway across a 2,000-square-meter agricultural lot in Pampanga owned by Spouses Villanueva without their consent and without instituting court proceedings. Because the completed highway spurred commercial growth in the area, the fair market value of surrounding properties rose from ₱1,500 per square meter in 2018 to ₱8,000 per square meter by 2024. In 2024, the DPWH finally filed a complaint in court to formalize its acquisition of the occupied strip and asked the Regional Trial Court to fix the valuation at ₱1,500 per square meter as of 2018. Spouses Villanueva opposed, insisting that they must be paid ₱8,000 per square meter based on the 2024 filing date of the complaint, plus legal interest.",
    questionPrompt:
      "Which valuation date governs the payment to Spouses Villanueva, and are they entitled to legal interest? Explain.",
    suggestedAnswer:
      "The 2018 date of actual taking governs the valuation at ₱1,500 per square meter, and Spouses Villanueva are entitled to legal interest on the unpaid amount from 2018 until full payment. Under Article III, Section 9 of the 1987 Constitution and Section 4, Rule 67 of the Rules of Court, private property shall not be taken for public use without just compensation, which is determined as of the date of the taking of the property or the filing of the complaint, whichever comes first. As held in Secretary of DPWH v. Spouses Tecson, when actual taking precedes the filing of expropriation proceedings, the fair market value at the time of taking controls because the landowner cannot claim the subsequent appreciation in value generated by the government's own infrastructure project. However, because just compensation requires not only the correct amount but also prompt payment, the government's six-year delay entitles Spouses Villanueva to legal interest at six percent (6%) per annum from the date of taking in 2018 until full satisfaction. Therefore, the valuation must be reckoned as of 2018 with 6% annual legal interest.",
    controllingDoctrines: [
      {
        citation: "1987 Constitution, Art. III, Sec. 9; Rule 67, Sec. 4, Rules of Court; Republic v. Castellvi (G.R. No. L-20620)",
        summary:
          "Just compensation is reckoned from the date of actual taking or the filing of the complaint, whichever comes first.",
      },
      {
        citation: "Secretary of DPWH v. Spouses Tecson (G.R. No. 179334, July 1, 2013; res. April 21, 2015); Evergreen Manufacturing Corp. v. Republic (G.R. No. 218628)",
        summary:
          "Where the government takes property before filing suit, valuation is pegged at the time of taking, with legal interest to compensate for the delay in payment; the legal rate was 12% per annum until June 30, 2013 and 6% per annum from July 1, 2013.",
      },
    ],
    materialFacts: [
      "DPWH entered and built a national highway on Spouses Villanueva's lot in 2018 without consent or prior court proceedings",
      "Fair market value was ₱1,500/sq.m. in 2018 and rose to ₱8,000/sq.m. by 2024 due to the highway",
      "DPWH filed the court complaint only in 2024",
      "Spouses Villanueva demand the 2024 valuation plus legal interest",
    ],
  },
  {
    id: "political-010",
    spjiSubjectId: "political",
    subject: "Political Law",
    topic: "Constitutional Law II · Custodial Investigation & Extrajudicial Confession",
    yearLevel: "2L",
    mode: "SC_BAR",
    difficulty: "BAR_STANDARD",
    cutOffLabel: SC_BAR_CUTOFF_LABEL,
    sourceType: "PRACTICE_LAB",
    sourceLabel: "Original practice problem",
    barBasis: "1987 Constitution, Art. III, Sec. 12; R.A. No. 7438; People v. Obrero",
    timeLimitSeconds: 720,
    factPattern:
      "Police officers arrested Dante as the prime suspect in a pawnshop robbery in Quezon City and brought him to the police station for interrogation. Before questioning began, the investigating officer verbally told Dante that he could remain silent and that any statement he gave could be used against him. When Dante said he could not afford a lawyer, the station chief summoned Atty. Robles, a legal officer employed by the Philippine National Police assigned to the same district. Atty. Robles arrived only after Dante had already finished narrating his participation to the investigator, briefly glanced at the typed statement, and signed the bottom alongside Dante. At trial, the prosecution offered Dante's signed confession in evidence, to which defense counsel objected.",
    questionPrompt:
      "Is Dante's signed confession admissible in evidence against him? Explain.",
    suggestedAnswer:
      "No, Dante's signed confession is inadmissible in evidence against him. Under Article III, Section 12(1) and (3) of the 1987 Constitution and Republic Act No. 7438, any person under investigation for the commission of an offense has the right to be informed of his right to remain silent and to have competent and independent counsel preferably of his own choice throughout the custodial interrogation, and any confession obtained in violation of these rights is inadmissible in evidence for any purpose. First, Atty. Robles, being a legal officer employed by the Philippine National Police, is not an independent counsel because his institutional ties to the arresting and investigating agency create a conflict of interest. Second, counsel must be physically present and actively assisting the suspect during the entire interrogation, not merely summoned afterward to sign a finished statement. Consequently, the confession violates Section 12 and must be excluded.",
    controllingDoctrines: [
      {
        citation: "1987 Constitution, Art. III, Sec. 12(1) & (3); R.A. No. 7438",
        summary:
          "A suspect under custodial investigation is entitled to competent and independent counsel throughout questioning; any confession obtained in violation thereof is inadmissible.",
      },
      {
        citation: "People v. Obrero (G.R. No. 122142, May 17, 2000); People v. Mahinay (G.R. No. 122485, Feb. 1, 1999)",
        summary:
          "A lawyer who is part of the police force is not independent counsel (Obrero); no custodial investigation may be conducted except in the presence of counsel or after a valid waiver (Mahinay).",
      },
    ],
    materialFacts: [
      "Dante was arrested and interrogated at the police station as the prime suspect",
      "The station chief summoned Atty. Robles, a PNP legal officer from the same district",
      "Atty. Robles arrived only after Dante had already finished narrating his participation",
      "Atty. Robles merely glanced at and signed the typed confession alongside Dante",
    ],
  },
  {
    id: "political-011",
    spjiSubjectId: "political",
    subject: "Political Law",
    topic: "Administrative Law · Abandonment of the Condonation Doctrine",
    yearLevel: "BAR",
    mode: "SC_BAR",
    difficulty: "CURVEBALL",
    cutOffLabel: SC_BAR_CUTOFF_LABEL,
    sourceType: "PRACTICE_LAB",
    sourceLabel: "Original practice problem",
    barBasis: "Carpio-Morales v. CA (2015); Crebello v. Ombudsman (2019); Madreño v. Bayron (2020)",
    timeLimitSeconds: 720,
    factPattern:
      "In February 2015, while serving his first term as Municipal Mayor of San Isidro, Mayor Rodrigo awarded a ₱12 million drainage contract to his brother-in-law's construction firm without conducting public bidding. In May 2016, Mayor Rodrigo ran for re-election and won a fresh three-year term. In August 2017, a local taxpayer filed an administrative complaint for grave misconduct against him before the Office of the Ombudsman over the February 2015 contract. Mayor Rodrigo moved to dismiss the administrative complaint, contending that his re-election in May 2016 extinguished his administrative liability because the questioned contract was executed in February 2015, before the Supreme Court abandoned that defense.",
    questionPrompt:
      "Should the Office of the Ombudsman dismiss the administrative complaint against Mayor Rodrigo? Explain.",
    suggestedAnswer:
      "No, the Office of the Ombudsman should not dismiss the administrative complaint against Mayor Rodrigo. In Carpio-Morales v. Court of Appeals (which attained finality on April 12, 2016), the Supreme Court abandoned the condonation doctrine for having no basis under the 1987 Constitution's principle of public accountability, holding that its abandonment applies prospectively from April 12, 2016. Crebello v. Office of the Ombudsman reckons the abandonment from April 12, 2016, and Madreño v. Bayron clarifies that condonation is no longer available if the official's re-election happens on or after that date, so what matters is the date of re-election, not the date the offense was committed. Because Mayor Rodrigo was re-elected in May 2016—after the April 12, 2016 finality of Carpio-Morales—he can no longer invoke condonation even though the anomalous contract was awarded in February 2015. Accordingly, the Ombudsman must deny his motion to dismiss and proceed with the administrative case.",
    controllingDoctrines: [
      {
        citation: "Carpio-Morales v. Court of Appeals (G.R. Nos. 217126-27, Nov. 10, 2015; final April 12, 2016)",
        summary:
          "Abandoned the condonation doctrine prospectively for being irreconcilable with the 1987 Constitution's mandate that public office is a public trust.",
      },
      {
        citation: "Crebello v. Office of the Ombudsman (G.R. No. 232325, April 10, 2019); Madreño v. Bayron (G.R. No. 237330, Nov. 3, 2020)",
        summary:
          "The abandonment of condonation is reckoned from April 12, 2016; officials re-elected on or after that date cannot invoke condonation, even for earlier misconduct.",
      },
    ],
    materialFacts: [
      "Mayor Rodrigo awarded a ₱12 million contract without public bidding in February 2015",
      "He won re-election in May 2016, after April 12, 2016",
      "An administrative complaint for grave misconduct was filed in August 2017",
      "Mayor Rodrigo argues his re-election extinguished administrative liability because the act occurred in 2015",
    ],
  },
  {
    id: "political-012",
    spjiSubjectId: "political",
    subject: "Political Law",
    topic: "Political Law · Foreign State Immunity (Jure Imperii vs. Jure Gestionis)",
    yearLevel: "BAR",
    mode: "SC_BAR",
    difficulty: "BAR_STANDARD",
    cutOffLabel: SC_BAR_CUTOFF_LABEL,
    sourceType: "PRACTICE_LAB",
    sourceLabel: "Original practice problem",
    barBasis: "1987 Constitution, Art. II, Sec. 2 & Art. XVI, Sec. 3; USA v. Ruiz; Holy See v. Rosario",
    timeLimitSeconds: 720,
    factPattern:
      "The Embassy of the Republic of Valdoria in Manila executed a five-year commercial lease with Ayala-Makati Realty Corp. for two floors of an office tower to operate a fee-charging trade and tourism hub selling Valdorian handicrafts and paid tour packages to the general public. Two years into the lease, the Embassy abruptly vacated the premises without settling six months of unpaid rent and utility charges totaling ₱4.8 million. When Ayala-Makati Realty Corp. filed a collection suit before the Regional Trial Court of Makati, the Embassy entered a special appearance to move for dismissal, presenting a certification from the Department of Foreign Affairs confirming its diplomatic accreditation and asserting that as a sovereign state it is immune from local suit.",
    questionPrompt:
      "Should the Regional Trial Court dismiss the collection suit against the Embassy of the Republic of Valdoria? Explain.",
    suggestedAnswer:
      "No, the Regional Trial Court should not dismiss the collection suit because the Embassy is not immune from suit with respect to a commercial transaction. Under the generally accepted principle of international law par in parem non habet imperium, adopted under Article II, Section 2 of the 1987 Constitution, Philippine jurisprudence adheres to the restrictive theory of state immunity: immunity extends only to sovereign or governmental acts (acta jure imperii), and not to commercial, proprietary, or private acts (acta jure gestionis). As explained in United States of America v. Ruiz and Holy See v. Rosario, the mere act of entering into a contract is not conclusive; the question is whether the foreign state is engaged in the activity in the regular course of business, and if not, whether the act by its nature is sovereign or private. Here, leasing office space to operate a fee-charging trade and tourism center selling handicrafts and tour packages to the public is a commercial undertaking (acta jure gestionis), and a mere DFA certification of diplomatic accreditation does not confer immunity over private commercial debts. Therefore, the RTC has jurisdiction and must deny the motion to dismiss.",
    controllingDoctrines: [
      {
        citation: "1987 Constitution, Art. II, Sec. 2; United States of America v. Ruiz (G.R. No. L-35645)",
        summary:
          "Under the restrictive doctrine of state immunity, foreign states are immune only for sovereign acts (jure imperii) and may be sued for commercial or proprietary acts (jure gestionis).",
      },
      {
        citation: "Holy See v. Rosario (G.R. No. 101949); Republic of Indonesia v. Vinzon (G.R. No. 154705)",
        summary:
          "Merely contracting with a private party does not waive immunity; the test is whether the foreign state is regularly engaged in a business, or else whether the act is sovereign by nature. Vinzon upheld immunity for a contract to maintain embassy premises.",
      },
    ],
    materialFacts: [
      "Embassy leased two floors of an office tower to operate a fee-charging trade and tourism hub",
      "The hub sold Valdorian handicrafts and paid tour packages to the general public",
      "Embassy vacated the premises leaving ₱4.8 million in unpaid rent and utilities",
      "Embassy moved to dismiss citing a DFA certification of its diplomatic accreditation",
    ],
  },
  {
    id: "political-013",
    spjiSubjectId: "political",
    subject: "Political Law",
    topic: "Public International Law · Archipelagic Baselines & EEZ Sovereign Rights",
    yearLevel: "BAR",
    mode: "SC_BAR",
    difficulty: "BAR_STANDARD",
    cutOffLabel: SC_BAR_CUTOFF_LABEL,
    sourceType: "PRACTICE_LAB",
    sourceLabel: "Original practice problem",
    barBasis: "1982 UNCLOS Arts. 56, 57 & 73(3); R.A. No. 9522; Magallona v. Ermita",
    timeLimitSeconds: 720,
    factPattern:
      "One hundred fifty nautical miles west of the archipelagic baselines of Palawan, a foreign-flagged commercial fishing vessel, MV Kestrel, conducted large-scale tuna fishing and deployed an unmanned marine research buoy without any permit from the Philippine government. A Philippine Coast Guard patrol ship intercepted MV Kestrel, arrested its foreign captain and crew, and initiated criminal prosecution before a Philippine Regional Trial Court seeking a penalty of six years' imprisonment for unauthorized fishing. The flag state of MV Kestrel lodged a diplomatic protest, asserting that the area forms part of the high seas open to all nations and that, in any event, the Philippines cannot impose imprisonment on the foreign crew.",
    questionPrompt:
      "May the Philippines exercise jurisdiction over MV Kestrel's activities and validly impose imprisonment on its crew? Explain.",
    suggestedAnswer:
      "Yes, the Philippines may exercise jurisdiction over MV Kestrel's unauthorized fishing and marine research, but no, it cannot validly impose imprisonment on the foreign crew. Under Articles 56 and 57 of the 1982 UNCLOS and R.A. No. 9522 (upheld in Magallona v. Ermita), the Exclusive Economic Zone (EEZ) extends up to 200 nautical miles from the archipelagic baselines, within which the Philippines enjoys sovereign rights to explore, exploit, conserve, and manage living and non-living natural resources, as well as jurisdiction over marine scientific research. Because MV Kestrel operated 150 nautical miles from Palawan's baselines, it was squarely within the Philippine EEZ, rendering the flag state's high-seas claim untenable and authorizing the Philippines to board, inspect, arrest, and prosecute the vessel. However, under Article 73(3) of the UNCLOS, coastal state penalties for violations of fisheries laws and regulations in the EEZ may not include imprisonment, absent an agreement to the contrary between the states concerned, nor any other form of corporal punishment. Thus, while the Philippines may impose fines or confiscation, it may not sentence the foreign crew to six years' imprisonment.",
    controllingDoctrines: [
      {
        citation: "1982 UNCLOS, Arts. 56 & 57; R.A. No. 9522; Magallona v. Ermita (G.R. No. 187167)",
        summary:
          "Within its 200-nautical-mile EEZ measured from archipelagic baselines, the coastal state holds sovereign rights over natural resources and jurisdiction over marine scientific research.",
      },
      {
        citation: "1982 UNCLOS, Art. 73(3)",
        summary:
          "Coastal state penalties for violations of fisheries laws and regulations in the EEZ may not include imprisonment or any other form of corporal punishment, absent a contrary agreement between the states concerned.",
      },
    ],
    materialFacts: [
      "MV Kestrel fished for tuna and deployed a marine research buoy 150 nautical miles west of Palawan's baselines",
      "The vessel had no permit from the Philippine government",
      "Philippine authorities arrested the foreign crew and sought six years' imprisonment",
      "The flag state claims the area is high seas and objects to imprisonment",
    ],
  },
];
