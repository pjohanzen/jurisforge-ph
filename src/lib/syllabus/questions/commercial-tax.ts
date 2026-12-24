import type { ExamQuestion } from "@/types/exam";

const CUTOFF_LABEL = "June 30, 2026 SC Bar Cut-Off";

export const commercialTaxExtraQuestions: ExamQuestion[] = [
  {
    id: "commercial-003",
    spjiSubjectId: "commercial-tax",
    subject: "Commercial Law",
    topic: "Revised Corporation Code · One Person Corporation & Limited Liability",
    yearLevel: "2L",
    mode: "LAW_SCHOOL",
    difficulty: "BAR_STANDARD",
    cutOffLabel: CUTOFF_LABEL,
    sourceType: "PRACTICE_LAB",
    sourceLabel: "Original practice problem",
    barBasis: "R.A. 11232 (RCC) Sec. 130",
    timeLimitSeconds: 720,
    factPattern:
      "Marco incorporated Solis Logistics, OPC, a single-stockholder trucking corporation in Cebu City, with an initial paid-up capital of ₱100,000. Over two years, Marco deposited all freight payments from clients directly into his personal savings account, mortgaged company trucks to secure his personal housing loan, and failed to maintain separate corporate books of account. When Solis Logistics defaulted on ₱3,200,000 worth of diesel fuel delivered on credit by Visayas Petroleum Corp., the supplier sued both the corporation and Marco personally. Marco argued in his answer that the corporation enjoys a separate juridical personality and that the supplier failed to prove fraud on his part. At trial, Marco presented no evidence that the corporation was adequately financed or that his personal assets were kept independent of the corporation's property.",
    questionPrompt:
      "May Marco be held solidarily liable with Solis Logistics, OPC for the unpaid fuel deliveries? Explain.",
    suggestedAnswer:
      "Yes, Marco may be held jointly and severally liable with Solis Logistics, OPC for the ₱3,200,000 debt. Under Section 130 of the Revised Corporation Code (R.A. 11232), a sole shareholder claiming limited liability has the affirmative burden of proving that the One Person Corporation (OPC) was adequately financed. Furthermore, where the single stockholder cannot prove that the property of the OPC is independent of the stockholder's personal property, the stockholder shall be jointly and severally liable for the debts and other liabilities of the OPC, with the principles of piercing the corporate veil applying with equal force. Here, Marco commingled corporate freight receipts into his personal account, used company trucks for a personal loan, kept no separate corporate books, and failed to discharge his statutory burden of proving adequate financing and asset separation. Consequently, Marco cannot hide behind the corporate fiction and is solidarily liable to Visayas Petroleum Corp.",
    controllingDoctrines: [
      {
        citation: "R.A. 11232 (Revised Corporation Code) Sec. 130",
        summary:
          "A single stockholder claiming limited liability in an OPC bears the affirmative burden of proving adequate financing and that corporate property is independent of personal property; failure renders the stockholder solidarily liable.",
      },
    ],
    materialFacts: [
      "Marco is the sole stockholder of Solis Logistics, OPC",
      "Marco deposited corporate receipts into his personal savings account and mortgaged company trucks for a personal loan",
      "No separate corporate books of account were maintained",
      "Marco presented no evidence of adequate financing or independence of corporate property from his personal assets",
    ],
  },
  {
    id: "commercial-004",
    spjiSubjectId: "commercial-tax",
    subject: "Commercial Law",
    topic: "Revised Corporation Code · Ultra Vires Acts, Apparent Authority & Business Judgment Rule",
    yearLevel: "2L",
    mode: "LAW_SCHOOL",
    difficulty: "BAR_STANDARD",
    cutOffLabel: CUTOFF_LABEL,
    sourceType: "PRACTICE_LAB",
    sourceLabel: "Original practice problem",
    barBasis: "R.A. 11232 Secs. 22, 35(k) & 44; Apparent Authority",
    timeLimitSeconds: 720,
    factPattern:
      "The Articles of Incorporation of Bukidnon Fresh Foods Corp. state that its primary purpose is the processing and sale of canned fruits. To curb recurring third-party shipping delays, its Board of Directors unanimously approved in good faith the purchase of three refrigerated delivery trucks after reviewing financial projections, although a subsequent fuel-price surge caused the trucking unit to incur losses. Separately, the company's Operations Manager—whom the Board had knowingly allowed for four years to sign recurring packaging-supply contracts on behalf of the company without prior board resolutions—executed a ₱2,000,000 carton-supply contract with Mindanao Box Co. Aggrieved by the losses, minority stockholder Elena sued the directors personally to annul the truck purchase as outside the company's stated purpose and to recover the losses, while Bukidnon Fresh Foods refused to pay Mindanao Box Co. because the Operations Manager had no board resolution.",
    questionPrompt:
      "Will Elena's suit against the directors prosper, and may Bukidnon Fresh Foods Corp. validly repudiate the carton-supply contract? Explain.",
    suggestedAnswer:
      "No, Elena's suit against the directors will not prosper, and Bukidnon Fresh Foods Corp. cannot validly repudiate the carton-supply contract. Under Sections 35(k) and 44 of the Revised Corporation Code, a corporation possesses implied and incidental powers reasonably necessary to carry out its primary purpose; acquiring delivery trucks to transport canned fruits is incidental to processing and selling them and is therefore not an ultra vires act. Moreover, under the Business Judgment Rule, courts will not interfere with or hold directors personally liable for honest, good-faith business decisions that later result in losses absent bad faith, gross negligence, or conflict of interest. As to the carton-supply contract, under the doctrine of apparent authority (Advance Paper Corp. v. Arma Traders Corp.; People's Aircargo v. CA), a corporation is estopped from denying an officer's authority when it knowingly permits the officer over a period of time to act as if clothed with authority to bind the company. Because the Board allowed the Operations Manager to sign packaging contracts for four years without board resolutions, Mindanao Box Co. rightfully relied on his apparent authority, rendering the ₱2,000,000 contract binding on Bukidnon Fresh Foods Corp.",
    controllingDoctrines: [
      {
        citation: "R.A. 11232 (RCC) Secs. 35(k) & 44; Montelibano v. Bacolod-Murcia Milling Co.",
        summary:
          "Acts reasonably necessary or incidental to the primary purpose are not ultra vires, and good-faith corporate decisions of the Board are protected by the Business Judgment Rule.",
      },
      {
        citation: "Advance Paper Corp. v. Arma Traders Corp. (G.R. No. 176897)",
        summary:
          "Under the doctrine of apparent authority, a corporation that knowingly permits an officer to repeatedly execute contracts without board resolutions is bound by estoppel against third parties acting in good faith.",
      },
    ],
    materialFacts: [
      "Primary purpose is processing and sale of canned fruits",
      "Board unanimously approved purchasing refrigerated delivery trucks in good faith after reviewing projections",
      "Board knowingly permitted the Operations Manager for four years to sign packaging contracts without board resolutions",
      "Corporation refused to pay Mindanao Box Co. for lack of a board resolution",
    ],
  },
  {
    id: "commercial-005",
    spjiSubjectId: "commercial-tax",
    subject: "Commercial Law",
    topic: "Insurance Law · Concealment & Incontestability Clause",
    yearLevel: "4L",
    mode: "SC_BAR",
    difficulty: "BAR_STANDARD",
    cutOffLabel: CUTOFF_LABEL,
    sourceType: "PRACTICE_LAB",
    sourceLabel: "Original practice problem",
    barBasis: "R.A. 10607 (Amended Insurance Code) Secs. 26, 27 & 48",
    timeLimitSeconds: 720,
    factPattern:
      "On March 1, 2022, Roberto applied for a ₱5,000,000 life insurance policy with Pacific Life Assurance Corp., designating his wife, Clara, as beneficiary. In his application, Roberto answered 'No' to whether he had ever been diagnosed with a heart condition, deliberately omitting that a cardiologist had diagnosed him with severe coronary artery disease six months earlier. Pacific Life issued the policy on March 15, 2022, and Roberto religiously paid all premiums as they fell due. On May 10, 2024, Roberto suffered a fatal heart attack. When Clara filed a death claim, Pacific Life denied payment and sought to rescind the policy, presenting hospital records of Roberto's prior diagnosis and asserting that deliberate fraud vitiates consent regardless of the passage of time.",
    questionPrompt:
      "Is Pacific Life Assurance Corp.'s denial of Clara's death claim valid? Explain.",
    suggestedAnswer:
      "No, Pacific Life Assurance Corp.'s denial of Clara's claim is invalid because the policy had already become incontestable. Under Section 48 of the Amended Insurance Code (R.A. 10607), after a policy of life insurance made payable on the death of the insured has been in force during the lifetime of the insured for a period of two (2) years from the date of its issue or of its last reinstatement, the insurer cannot prove that the policy is void ab initio or is rescindable by reason of the fraudulent concealment or misrepresentation of the insured or his agent. As held in Manila Bankers Life Insurance Corp. v. Aban and Sun Life of Canada (Philippines), Inc. v. Sibya, the insurer has a fixed two-year window during the insured's lifetime to investigate and rescind for fraud or concealment; once the two-year period lapses, all defenses of fraudulent concealment are barred. Here, the policy was issued on March 15, 2022, and Roberto remained alive until May 10, 2024—more than two years later—with premiums duly paid. Hence, Pacific Life can no longer rescind the policy for Roberto's concealment and must pay Clara the ₱5,000,000 proceeds.",
    controllingDoctrines: [
      {
        citation: "R.A. 10607 (Amended Insurance Code) Sec. 48",
        summary:
          "After a life insurance policy has been in force during the insured's lifetime for two years from issue or last reinstatement, the insurer is barred from proving it void or rescindable due to fraudulent concealment or misrepresentation.",
      },
      {
        citation: "Manila Bankers Life Insurance Corp. v. Aban (G.R. No. 175666)",
        summary:
          "The incontestability clause precludes the insurer from raising fraudulent concealment after the two-year period has elapsed during the lifetime of the insured.",
      },
    ],
    materialFacts: [
      "Roberto deliberately omitted his prior coronary artery disease diagnosis in his March 1, 2022 application",
      "Pacific Life issued the life insurance policy on March 15, 2022, and premiums were religiously paid",
      "Roberto died on May 10, 2024, more than two years after issuance",
      "Pacific Life denied Clara's claim and sought rescission after Roberto's death",
    ],
  },
  {
    id: "commercial-006",
    spjiSubjectId: "commercial-tax",
    subject: "Commercial Law",
    topic: "Negotiable Instruments & Banking · Forged Drawer's Signature",
    yearLevel: "4L",
    mode: "SC_BAR",
    difficulty: "CURVEBALL",
    cutOffLabel: CUTOFF_LABEL,
    sourceType: "PRACTICE_LAB",
    sourceLabel: "Original practice problem",
    barBasis: "NIL Sec. 23; Samsung Construction Co. v. FEBTC",
    timeLimitSeconds: 720,
    factPattern:
      "Davao Timber Corp. maintained a current checking account with Southern Trust Bank, with its president, Arturo, as sole authorized signatory. Without Arturo's knowledge, his longtime accounting clerk, Noel, took a blank check from the unlocked drawer of Arturo's office desk, skillfully forged Arturo's signature as drawer, made the check payable to a fictitious supplier for ₱850,000, and encashed it over the counter at Southern Trust Bank. The bank teller paid the check after only a brief glance at the signature without comparing it against Arturo's specimen signature card on file. Upon receiving its monthly bank statement five days later, Davao Timber Corp. promptly notified Southern Trust Bank and demanded the recrediting of ₱850,000. Southern Trust Bank refused, contending that Davao Timber Corp.'s negligence in keeping its checkbook in an unlocked desk caused the loss.",
    questionPrompt:
      "Is Southern Trust Bank liable to recredit ₱850,000 to Davao Timber Corp.'s account? Explain.",
    suggestedAnswer:
      "Yes, Southern Trust Bank is liable to recredit ₱850,000 to Davao Timber Corp.'s account. Under Section 23 of the Negotiable Instruments Law, a forged signature is wholly inoperative, and no right to retain the instrument, give a discharge therefor, or enforce payment can be acquired through or under such signature, unless the party against whom it is sought to enforce such right is precluded from setting up the forgery. As settled in Samsung Construction Co. Philippines, Inc. v. Far East Bank and Trust Co. and BPI v. Casa Montessori Internationale, a drawee bank is bound to know the genuine signature of its depositor, and because the banking business is imbued with public interest, banks are required to exercise the highest degree of diligence in verifying signatures before honoring checks. Here, the teller failed to compare the forged signature against Arturo's specimen signature card, which was the proximate cause of the erroneous payment; leaving a checkbook in an unlocked office desk does not amount to such negligence as would preclude Davao Timber Corp. from setting up the forgery, especially since it promptly reported the unauthorized debit. Therefore, Southern Trust Bank must bear the loss and recredit ₱850,000.",
    controllingDoctrines: [
      {
        citation: "Negotiable Instruments Law (Act No. 2031) Sec. 23",
        summary:
          "A forged signature is wholly inoperative, and a drawee bank that pays on a forged drawer's signature generally bears the loss unless the drawer is precluded by negligence that is the proximate cause.",
      },
      {
        citation: "Samsung Construction Co. Phils., Inc. v. Far East Bank & Trust Co. (G.R. No. 129015)",
        summary:
          "Banks owe the highest degree of care and diligence in honoring checks; that the forger was the drawer's own employee with unusual access does not shift the loss to the drawer absent negligence or circumstances raising estoppel.",
      },
    ],
    materialFacts: [
      "Accounting clerk Noel stole a blank check from Arturo's unlocked desk and forged Arturo's signature as drawer",
      "Bank teller encashed the ₱850,000 check without comparing the signature against the specimen signature card",
      "Davao Timber Corp. promptly notified the bank five days after receiving its monthly statement",
      "Southern Trust Bank refused to recredit the account, blaming the unlocked desk",
    ],
  },
  {
    id: "commercial-007",
    spjiSubjectId: "commercial-tax",
    subject: "Commercial Law",
    topic: "FRIA (R.A. 10142) · Stay Order & Suspension of Claims",
    yearLevel: "4L",
    mode: "SC_BAR",
    difficulty: "BAR_STANDARD",
    cutOffLabel: CUTOFF_LABEL,
    sourceType: "PRACTICE_LAB",
    sourceLabel: "Original practice problem",
    barBasis: "R.A. 10142 (FRIA) Secs. 16, 17(b) & 18(c)",
    timeLimitSeconds: 720,
    factPattern:
      "Facing severe liquidity problems, Luzon Steelworks, Inc. filed a verified petition for voluntary corporate rehabilitation before the Regional Trial Court of Makati City. On February 5, 2025, the rehabilitation court issued a Commencement Order suspending all actions or proceedings, in court or otherwise, for the enforcement of claims against Luzon Steelworks, Inc. Despite receiving notice of the Commencement Order, Metrobank proceeded with the extrajudicial foreclosure of a real estate mortgage over Luzon Steelworks' factory lot to satisfy an overdue ₱20,000,000 loan, maintaining that as a secured creditor its mortgage lien is superior and unaffected by the rehabilitation proceedings. Meanwhile, Luzon Steelworks' surety, Danilo, moved to suspend a separate collection suit filed solely against him by another unpaid creditor, arguing that he is likewise protected by the court's order.",
    questionPrompt:
      "Are Metrobank's extrajudicial foreclosure and Danilo's motion to suspend valid? Explain.",
    suggestedAnswer:
      "No, neither Metrobank's extrajudicial foreclosure nor Danilo's motion to suspend is valid. Under Section 16 of the Financial Rehabilitation and Insolvency Act of 2010 (R.A. 10142), the Commencement Order includes a Stay or Suspension Order that suspends all actions or proceedings, in court or otherwise, for the enforcement of all claims against the debtor, and prohibits the debtor from selling, encumbering, or disposing of its properties except in the ordinary course of business; this covers both unsecured and secured creditors, including extrajudicial foreclosure proceedings, to give the distressed corporation breathing room to rehabilitate; under Section 17(b), extrajudicial activity to enforce a claim after the commencement date is null and void unless the Act allows it. Conversely, under Section 18(c) of R.A. 10142, the Stay Order expressly does not apply to the enforcement of claims against sureties and other persons solidarily liable with the debtor. Here, Metrobank violated the Stay Order by proceeding with extrajudicial foreclosure over Luzon Steelworks' factory lot, rendering the foreclosure void, whereas Danilo, as a surety solidarily liable with the debtor, cannot invoke the Stay Order to halt the collection suit filed against him.",
    controllingDoctrines: [
      {
        citation: "R.A. 10142 (FRIA of 2010) Sec. 16",
        summary:
          "A Commencement Order includes a Stay Order suspending all judicial and extrajudicial actions to enforce claims against the distressed debtor, including foreclosure by secured creditors.",
      },
      {
        citation: "R.A. 10142 (FRIA of 2010) Sec. 18(c)",
        summary:
          "The Stay or Suspension Order does not apply to the enforcement of claims against sureties and other persons solidarily liable with the debtor.",
      },
    ],
    materialFacts: [
      "Rehabilitation court issued a Commencement Order suspending all actions to enforce claims against Luzon Steelworks, Inc.",
      "Metrobank received notice yet proceeded with extrajudicial foreclosure of the factory lot as a secured creditor",
      "Danilo, as surety of Luzon Steelworks, moved to suspend a separate collection suit filed solely against him",
    ],
  },
  {
    id: "taxation-003",
    spjiSubjectId: "commercial-tax",
    subject: "Taxation Law",
    topic: "General Principles · Lifeblood Doctrine & No Injunction Against Tax Collection",
    yearLevel: "3L",
    mode: "LAW_SCHOOL",
    difficulty: "BAR_STANDARD",
    cutOffLabel: CUTOFF_LABEL,
    sourceType: "PRACTICE_LAB",
    sourceLabel: "Original practice problem",
    barBasis: "NIRC Sec. 218; R.A. 1125 (as amended) Sec. 11; Sps. Pacquiao v. CTA",
    timeLimitSeconds: 720,
    factPattern:
      "After receiving a Final Decision on Disputed Assessment from the Commissioner of Internal Revenue for ₱18,000,000 in deficiency income and value-added taxes, Visayas Maritime Corp. timely filed a Petition for Review before the Court of Tax Appeals. While the appeal was pending, the Bureau of Internal Revenue issued a Warrant of Distraint and Levy against the company's sole cargo vessel, which generated 90% of its operating revenues. Visayas Maritime Corp. immediately filed an urgent application before the Regional Trial Court of Iloilo City for a writ of preliminary injunction to stop the BIR from seizing the vessel, alleging irreparable injury and imminent bankruptcy. The BIR opposed the application, contending that no court has any authority whatsoever to restrain the collection of national internal revenue taxes.",
    questionPrompt:
      "May the Regional Trial Court issue the writ of preliminary injunction, and is the BIR's contention that no court can ever restrain tax collection correct? Explain.",
    suggestedAnswer:
      "No, the Regional Trial Court cannot issue the writ of preliminary injunction, but the BIR's sweeping contention that no court can ever restrain tax collection is likewise incorrect. Anchored on the lifeblood doctrine, Section 218 of the National Internal Revenue Code (NIRC) strictly prohibits any court—including Regional Trial Courts—from granting an injunction to restrain the collection of any national internal revenue tax, fee, or charge. However, as an express statutory exception under Section 11 of R.A. 1125, as amended by R.A. 9282, the Court of Tax Appeals (CTA) may suspend the collection of taxes when, in its opinion, collection may jeopardize the interest of the Government and/or the taxpayer, provided the taxpayer deposits the amount claimed or files a surety bond for not more than double the amount (which bond requirement may even be dispensed with under Sps. Pacquiao v. CTA if the BIR's collection method is patently illegal). Here, the RTC of Iloilo City lacks jurisdiction to enjoin the Warrant of Distraint and Levy, and Visayas Maritime Corp.'s proper remedy is to file a Motion to Suspend Collection of Taxes before the CTA where its appeal is already pending.",
    controllingDoctrines: [
      {
        citation: "NIRC of 1997 Sec. 218",
        summary:
          "Under the lifeblood doctrine, no court shall have authority to grant an injunction to restrain the collection of any national internal revenue tax, fee, or charge.",
      },
      {
        citation: "R.A. 1125 (as amended by R.A. 9282) Sec. 11; Sps. Pacquiao v. CTA (G.R. No. 213394)",
        summary:
          "As the sole statutory exception, the CTA may suspend tax collection when it may jeopardize the interest of the Government and/or the taxpayer, upon posting the required deposit or surety bond unless the collection method is patently illegal.",
      },
    ],
    materialFacts: [
      "Visayas Maritime Corp. timely appealed the FDDA to the Court of Tax Appeals",
      "BIR issued a Warrant of Distraint and Levy against the company's sole cargo vessel generating 90% of revenues",
      "Taxpayer sought a writ of preliminary injunction from the RTC of Iloilo City",
      "BIR claimed no court has any authority whatsoever to restrain tax collection",
    ],
  },
  {
    id: "taxation-004",
    spjiSubjectId: "commercial-tax",
    subject: "Taxation Law",
    topic: "Local Taxation · Real Property Tax Exemption of Charitable Institutions",
    yearLevel: "3L",
    mode: "LAW_SCHOOL",
    difficulty: "BAR_STANDARD",
    cutOffLabel: CUTOFF_LABEL,
    sourceType: "PRACTICE_LAB",
    sourceLabel: "Original practice problem",
    barBasis: "1987 Const. Art. VI, Sec. 28(3); LGC Sec. 234(b); Lung Center v. Quezon City",
    timeLimitSeconds: 720,
    factPattern:
      "St. Jude Medical Foundation, a non-stock, non-profit charitable hospital in Quezon City, owns a five-story building situated on a one-hectare lot. The first three floors house charity wards, emergency rooms, and operating suites where indigent patients are treated free of charge, although paying patients are also admitted to help subsidize hospital operations. The fourth and fifth floors are leased to private physicians as commercial clinics and to a retail pharmacy chain, generating ₱4,500,000 in annual rentals that the foundation uses entirely to purchase medicines for indigent patients. The City Assessor assessed real property taxes on the entire building and lot. St. Jude protested, contending that the entire property is exempt because all revenues derived from it are devoted exclusively to charity.",
    questionPrompt:
      "Is St. Jude Medical Foundation's entire building exempt from real property tax? Explain.",
    suggestedAnswer:
      "No, only the portions of the building actually, directly, and exclusively used for charitable hospital purposes are exempt, while the leased fourth and fifth floors are taxable. Under Article VI, Section 28(3) of the 1987 Constitution and Section 234(b) of the Local Government Code (R.A. 7160), charitable institutions and all lands, buildings, and improvements actually, directly, and exclusively used for charitable purposes are exempt from real property taxation. As held in Lung Center of the Philippines v. Quezon City, what is exempted is not the institution itself nor the income it earns, but the property actually, directly, and exclusively used for charitable purposes; accepting paying patients to subsidize charity does not destroy a hospital's charitable character, but leasing portions of the property to private entities for commercial purposes removes those portions from the exemption even if the rental income is spent on charity. Here, the first three floors used as charity wards, emergency rooms, and operating suites (along with the proportionate land area) are exempt, whereas the fourth and fifth floors leased to private doctors and a commercial pharmacy chain are subject to real property tax.",
    controllingDoctrines: [
      {
        citation: "1987 Constitution Art. VI, Sec. 28(3) & LGC (R.A. 7160) Sec. 234(b)",
        summary:
          "Real property tax exemption for charitable institutions depends strictly on actual, direct, and exclusive use of the property for charitable purposes.",
      },
      {
        citation: "Lung Center of the Philippines v. Quezon City (G.R. No. 144104)",
        summary:
          "Portions of a charitable hospital leased to private doctors and commercial establishments are subject to real property tax even if all rental proceeds are used for charity, while portions directly used for hospital care remain exempt.",
      },
    ],
    materialFacts: [
      "St. Jude Medical Foundation is a non-stock, non-profit charitable hospital",
      "First three floors house charity wards, emergency rooms, and operating suites admitting both indigent and paying patients",
      "Fourth and fifth floors are leased to private physicians as commercial clinics and to a retail pharmacy chain",
      "All ₱4,500,000 in annual rentals are used to buy medicines for indigent patients",
    ],
  },
  {
    id: "taxation-005",
    spjiSubjectId: "commercial-tax",
    subject: "Taxation Law",
    topic: "Tax Remedies · BIR Assessment Due Process (LOA & PAN Requirements)",
    yearLevel: "4L",
    mode: "SC_BAR",
    difficulty: "BAR_STANDARD",
    cutOffLabel: CUTOFF_LABEL,
    sourceType: "PRACTICE_LAB",
    sourceLabel: "Original practice problem",
    barBasis: "NIRC Secs. 6(A), 13 & 228; Medicard v. CIR; CIR v. McDonald's",
    timeLimitSeconds: 720,
    factPattern:
      "On January 10, 2024, the Regional Director of BIR Revenue Region No. 8 issued a written authority naming Revenue Officer Cruz to examine the 2022 books of account of Taguig Electronics Corp. Two months later, Revenue Officer Cruz was reassigned to another district, and the Revenue District Officer issued a Memorandum of Assignment transferring the audit to Revenue Officer Santos without obtaining any new written authority from the Commissioner of Internal Revenue or the Regional Director. After completing the examination, Revenue Officer Santos recommended a ₱12,000,000 deficiency income tax assessment. Without first sending any preliminary notice informing the taxpayer of the factual and legal bases of the proposed deficiency, the BIR immediately served a Formal Letter of Demand and Final Assessment Notice on Taguig Electronics Corp.",
    questionPrompt:
      "Is the deficiency income tax assessment against Taguig Electronics Corp. valid? Explain.",
    suggestedAnswer:
      "No, the deficiency income tax assessment is void on two independent due process grounds. First, under Sections 6(A) and 13 of the NIRC, as applied in Medicard Philippines, Inc. v. CIR and CIR v. McDonald's Philippines Realty Corp., a Revenue Officer must be clothed with a valid Letter of Authority (LOA) issued by the Commissioner of Internal Revenue or the Regional Director to conduct an audit; a mere Memorandum of Assignment issued by a Revenue District Officer reassigning the audit to another Revenue Officer without a new or amended LOA confers no authority and renders the resulting assessment void. Second, under Section 228 of the NIRC and RR No. 12-99, as held in CIR v. Metro Star Superama, Inc., the issuance of a Preliminary Assessment Notice (PAN) informing the taxpayer of the facts and law on which the proposed assessment is based is a mandatory substantive due process requirement, unless the case falls under the specific statutory exceptions (such as mathematical error or discrepancy between tax withheld and remitted). Here, Revenue Officer Santos lacked a valid LOA and the BIR skipped the mandatory PAN without any statutory exception; hence, the Formal Letter of Demand and Final Assessment Notice are null and void.",
    controllingDoctrines: [
      {
        citation: "NIRC Secs. 6(A) & 13; CIR v. McDonald's Philippines Realty Corp. (G.R. No. 242670)",
        summary:
          "A reassigned Revenue Officer must be authorized by a new or amended LOA issued by the CIR or Regional Director; a mere Memorandum of Assignment from an RDO renders the audit and assessment void.",
      },
      {
        citation: "NIRC Sec. 228; CIR v. Metro Star Superama, Inc. (G.R. No. 185371)",
        summary:
          "Sending a Preliminary Assessment Notice (PAN) is a mandatory requirement of substantive due process; failure to issue a PAN when no statutory exception applies voids the FAN.",
      },
    ],
    materialFacts: [
      "Original written authority named only Revenue Officer Cruz",
      "RDO issued a Memorandum of Assignment transferring the audit to Revenue Officer Santos without a new authority from the CIR or Regional Director",
      "BIR immediately served a Formal Letter of Demand and Final Assessment Notice without sending any prior preliminary notice",
    ],
  },
  {
    id: "taxation-006",
    spjiSubjectId: "commercial-tax",
    subject: "Taxation Law",
    topic: "Tax Remedies · Prescription of Assessment (3-Year vs. 10-Year Period)",
    yearLevel: "4L",
    mode: "SC_BAR",
    difficulty: "CURVEBALL",
    cutOffLabel: CUTOFF_LABEL,
    sourceType: "PRACTICE_LAB",
    sourceLabel: "Original practice problem",
    barBasis: "NIRC Secs. 203 & 222(a); McDonald's Phils. Realty Corp. v. CIR (2023 En Banc)",
    timeLimitSeconds: 720,
    factPattern:
      "On April 10, 2019, Laguna Agro-Industrial Corp. filed its 2018 Annual Income Tax Return, which was due on April 15, 2019, and paid the corresponding tax. On June 20, 2023, the BIR issued a Formal Letter of Demand and Final Assessment Notice assessing deficiency income tax for taxable year 2018 based on a 12% understatement of gross sales caused by an inadvertent clerical error in recording year-end credit memos. No written waiver of the prescriptive period was ever executed by the taxpayer. When Laguna Agro-Industrial Corp. protested that the BIR's right to assess had already lapsed, the BIR countered that any misstatement in a tax return automatically extends its period to assess to ten years from discovery.",
    questionPrompt:
      "Has the BIR's right to assess Laguna Agro-Industrial Corp.'s 2018 deficiency income tax prescribed? Explain.",
    suggestedAnswer:
      "Yes, the BIR's right to assess the 2018 deficiency income tax has already prescribed. Under Section 203 of the NIRC, internal revenue taxes must be assessed within three (3) years after the last day prescribed by law for the filing of the return, or from the day the return was actually filed if filed beyond the deadline; a return filed earlier than the statutory deadline is deemed filed on the last day prescribed by law. While Section 222(a) provides an extraordinary ten-year assessment period from discovery in the case of a false or fraudulent return with intent to evade tax, the Supreme Court En Banc clarified in McDonald's Philippines Realty Corp. v. CIR (G.R. No. 247737, 2023) that a mere misstatement or inadvertent error does not automatically trigger the 10-year period—the BIR must prove intentional or willful falsity (or establish prima facie fraud through underdeclaration exceeding 30% under Section 248[B]) and explicitly inform the taxpayer in the assessment notice of the facts supporting the 10-year period. Here, the 3-year period began on April 15, 2019 and expired on April 15, 2022, and the 12% understatement resulted from a mere inadvertent clerical error with no waiver executed. Because the FAN was issued only on June 20, 2023, the assessment is barred by prescription and void.",
    controllingDoctrines: [
      {
        citation: "NIRC of 1997 Secs. 203 & 222(a)",
        summary:
          "The ordinary assessment period is 3 years from the last day prescribed for filing (or actual filing if late); the 10-year period applies only to false or fraudulent returns with intent to evade tax or failure to file a return.",
      },
      {
        citation: "McDonald's Philippines Realty Corp. v. CIR (G.R. No. 247737, En Banc, 2023)",
        summary:
          "A mere inadvertent error or misstatement (below the 30% prima facie threshold and without proof of willful intent to evade) does not trigger the extraordinary 10-year prescriptive period under Sec. 222(a).",
      },
    ],
    materialFacts: [
      "2018 Annual Income Tax Return was filed on April 10, 2019 (due April 15, 2019)",
      "FAN was issued on June 20, 2023, beyond three years from April 15, 2019",
      "12% understatement of gross sales resulted from an inadvertent clerical error in recording credit memos",
      "No written waiver of the prescriptive period was executed",
    ],
  },
  {
    id: "taxation-007",
    spjiSubjectId: "commercial-tax",
    subject: "Taxation Law",
    topic: "CTA Jurisdiction · Disputed Assessments & 30-Day Appeal Period",
    yearLevel: "4L",
    mode: "SC_BAR",
    difficulty: "BAR_STANDARD",
    cutOffLabel: CUTOFF_LABEL,
    sourceType: "PRACTICE_LAB",
    sourceLabel: "Original practice problem",
    barBasis: "NIRC Sec. 228; R.A. 1125 Secs. 7 & 11; Lascona Land Co. v. CIR",
    timeLimitSeconds: 720,
    factPattern:
      "On March 1, 2024, Batangas Port Services, Inc. timely filed a written administrative protest requesting reinvestigation of a Final Assessment Notice issued by the BIR, and submitted all relevant supporting documents on April 15, 2024. The Commissioner of Internal Revenue failed to act on the protest within 180 days from April 15, 2024, which lapsed on October 12, 2024. Rather than immediately elevating the case to court, Batangas Port Services elected to await the Commissioner's formal resolution. On January 10, 2025, the company received the Commissioner's Final Decision on Disputed Assessment denying its protest, and on February 3, 2025, it filed a Petition for Review with the Court of Tax Appeals. The BIR moved to dismiss the petition, arguing that the taxpayer forfeited its right to appeal by failing to file with the CTA within 30 days from October 12, 2024.",
    questionPrompt:
      "Should the Court of Tax Appeals grant the BIR's motion to dismiss? Explain.",
    suggestedAnswer:
      "No, the Court of Tax Appeals should deny the BIR's motion to dismiss because the Petition for Review was timely filed. Under Section 228 of the NIRC in relation to Sections 7(a)(1)-(2) and 11 of R.A. 1125, as amended by R.A. 9282, the CTA exercises exclusive appellate jurisdiction over decisions and inaction of the Commissioner of Internal Revenue in cases involving disputed assessments. As settled in Lascona Land Co., Inc. v. CIR, when the CIR fails to act on a protest within 180 days from the submission of supporting documents, the taxpayer has two mutually exclusive options: (1) file a Petition for Review with the CTA within 30 days after the expiration of the 180-day period, OR (2) await the final decision of the CIR on the disputed assessment and appeal to the CTA within 30 days from receipt of such decision. Here, Batangas Port Services validly opted to await the CIR's Final Decision on Disputed Assessment, which it received on January 10, 2025, and filed its Petition for Review on February 3, 2025—just 24 days later, well within the 30-day reglementary period. Hence, the CTA validly acquired jurisdiction and must deny the motion to dismiss.",
    controllingDoctrines: [
      {
        citation: "NIRC Sec. 228; R.A. 1125 (as amended by R.A. 9282) Secs. 7 & 11",
        summary:
          "The CTA has exclusive appellate jurisdiction over decisions and inaction of the CIR on disputed assessments, appealable within 30 days.",
      },
      {
        citation: "Lascona Land Co., Inc. v. CIR (G.R. No. 171251)",
        summary:
          "In case of CIR inaction after 180 days, the taxpayer's options—appealing within 30 days from lapse of 180 days or awaiting the CIR's final decision and appealing within 30 days from receipt—are mutually exclusive, and choosing the latter does not forfeit the right to appeal.",
      },
    ],
    materialFacts: [
      "Batangas Port Services timely filed a protest for reinvestigation and submitted supporting documents on April 15, 2024",
      "180-day period lapsed on October 12, 2024 without CIR action",
      "Taxpayer elected to await the CIR's formal decision, receiving the FDDA on January 10, 2025",
      "Petition for Review was filed with the CTA on February 3, 2025 (24 days from receipt of FDDA)",
    ],
  },
];
