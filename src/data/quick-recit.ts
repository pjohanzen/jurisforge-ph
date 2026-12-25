export interface QuickRecitItem {
  id: string;
  subject:
    | "Civil Law"
    | "Political Law"
    | "Criminal Law"
    | "Commercial & Tax"
    | "Labor Law"
    | "Remedial & Ethics";
  topic: string;
  prompt: string;
  answer: "YES" | "NO";
  legalBasis: string;
  explanation: string;
}

export const QUICK_RECIT_POOL: QuickRecitItem[] = [
  {
    id: "recit-civil-double-sale",
    subject: "Civil Law",
    topic: "Double Sale of Immovables",
    prompt:
      "Buyer A bought a titled lot first but did not register the deed. Buyer B later bought the same lot knowing of A's prior purchase and registered first. Does Buyer B acquire ownership?",
    answer: "NO",
    legalBasis: "Art. 1544, Civil Code",
    explanation:
      "Under Art. 1544 of the Civil Code, priority by registration of an immovable strictly requires good faith. Buyer B's knowledge of the prior sale destroys good faith, so the registration gives B no preference; ownership then goes to the buyer who was first in possession in good faith or, if none, to the one with the oldest title in good faith.",
  },
  {
    id: "recit-civil-foreign-divorce",
    subject: "Civil Law",
    topic: "Foreign Divorce Recognition",
    prompt:
      "A Filipino spouse married a foreign national abroad and later validly obtained a divorce decree in the foreign spouse's country capacitating the alien spouse to remarry. May the Filipino spouse also remarry once the decree is judicially recognized?",
    answer: "YES",
    legalBasis: "Art. 26(2), Family Code; Republic v. Manalo",
    explanation:
      "Under Art. 26(2) of the Family Code, a valid foreign divorce that capacitates the foreign spouse to remarry also frees the Filipino spouse, regardless of who initiated the divorce (Republic v. Manalo, G.R. No. 221029, April 24, 2018). The divorce must still be judicially recognized here, with both the decree and the foreign law pleaded and proven as facts.",
  },
  {
    id: "recit-civil-preterition",
    subject: "Civil Law",
    topic: "Preterition",
    prompt:
      "A testator leaves his entire estate by will to his eldest child and completely omits his youngest legitimate child, who received nothing during the testator's lifetime. Does this annul the institution of the heir?",
    answer: "YES",
    legalBasis: "Art. 854, Civil Code",
    explanation:
      "Under Art. 854 of the Civil Code, the total omission of a compulsory heir in the direct line constitutes preterition and annuls the institution of heir. Only devises and legacies remain valid insofar as they are not inofficious.",
  },
  {
    id: "recit-political-non-impairment",
    subject: "Political Law",
    topic: "Non-Impairment vs. Police Power",
    prompt:
      "Congress enacts a valid public health statute that incidentally alters pricing clauses in existing private supply contracts. Does the Non-Impairment Clause invalidate the law?",
    answer: "NO",
    legalBasis: "Art. III, Sec. 10, 1987 Constitution; Ortigas v. FEATI Bank",
    explanation:
      "The Non-Impairment Clause under Art. III, Sec. 10 yields to a valid exercise of the State's police power. The reservation of essential attributes of sovereign power is read into every contract (Ortigas & Co. v. FEATI Bank, G.R. No. L-24670, December 14, 1979).",
  },
  {
    id: "recit-political-warrantless-arrest",
    subject: "Political Law",
    topic: "In Flagrante Delicto Arrest",
    prompt:
      "Police receive an unverified text tip that X is carrying contraband at a bus terminal and arrest X on sight while he is standing peacefully without committing any overt act. Is the warrantless arrest valid?",
    answer: "NO",
    legalBasis: "Rule 113, Sec. 5(a); Art. III, Sec. 2; People v. Racho",
    explanation:
      "An in flagrante delicto arrest requires an overt act showing the person has committed, is actually committing, or is attempting to commit an offense in the officer's presence. \"Reliable information\" or a bare tip alone is not sufficient without an overt act (People v. Racho, G.R. No. 186529, August 3, 2010).",
  },
  {
    id: "recit-political-legislative-inquiry",
    subject: "Political Law",
    topic: "Legislative Inquiries",
    prompt:
      "A Senate committee cites a resource person in contempt during an inquiry in aid of legislation, even though the committee's rules of procedure were never published. Is the contempt order valid?",
    answer: "NO",
    legalBasis: "Art. VI, Sec. 21, 1987 Constitution; Garcillano v. House",
    explanation:
      "Art. VI, Sec. 21 of the 1987 Constitution explicitly mandates that legislative inquiries be conducted in accordance with duly published rules of procedure. Without prior publication of those rules, the inquiry cannot proceed (Garcillano v. House of Representatives, G.R. No. 170338, December 23, 2008), and a contempt order issued in it is invalid (Neri v. Senate Committee, G.R. No. 180643, September 4, 2008).",
  },
  {
    id: "recit-criminal-impossible-crime",
    subject: "Criminal Law",
    topic: "Impossible Crime",
    prompt:
      "X shoots a man lying in bed with intent to kill, unaware that the victim had already died of a heart attack an hour earlier. Is X criminally liable for an impossible crime?",
    answer: "YES",
    legalBasis: "Art. 4(2), Revised Penal Code; Intod v. CA",
    explanation:
      "Under Art. 4(2) of the Revised Penal Code, performing an act that would be an offense against persons or property were it not for inherent impossibility of accomplishment constitutes an impossible crime. Intod v. Court of Appeals (G.R. No. 103119, October 21, 1992) gives killing a person already dead as an example of legal impossibility; the act is still punished because of the actor's criminal intent.",
  },
  {
    id: "recit-criminal-self-defense",
    subject: "Criminal Law",
    topic: "Unlawful Aggression",
    prompt:
      "After Y slapped X and immediately walked away across the street, X ran after Y and stabbed him in the back. Can X validly invoke complete or incomplete self-defense?",
    answer: "NO",
    legalBasis: "Art. 11(1), Revised Penal Code; People v. Dulin",
    explanation:
      "Unlawful aggression is the indispensable condition sine qua non of both complete and incomplete self-defense under Art. 11(1) of the Revised Penal Code. Once the aggression ceases, any subsequent attack is retaliation rather than defense (People v. Dulin, G.R. No. 171284, June 29, 2015).",
  },
  {
    id: "recit-criminal-pro-reo",
    subject: "Criminal Law",
    topic: "Doctrine of Pro Reo",
    prompt:
      "A penal statute is genuinely susceptible of two reasonable interpretations—one lenient to the accused and one harsher. Must the court adopt the interpretation favorable to the accused?",
    answer: "YES",
    legalBasis: "In dubio pro reo & rule of lenity; Art. III, Sec. 14(2)",
    explanation:
      "Penal laws are strictly construed against the State and liberally in favor of the accused. Under the rule of lenity, a court faced with two possible interpretations of a penal statute adopts the one more lenient to the accused, consistent with the presumption of innocence under Art. III, Sec. 14(2) of the 1987 Constitution (Intestate Estate of Vda. de Carungcong v. People, G.R. No. 181409, February 11, 2010).",
  },
  {
    id: "recit-commercial-veil-piercing",
    subject: "Commercial & Tax",
    topic: "Piercing the Corporate Veil",
    prompt:
      "A creditor sues a corporation's majority stockholder personally solely because he owns 90% of the stock and acts as president, without alleging fraud or bad faith. May the court pierce the corporate veil?",
    answer: "NO",
    legalBasis: "Separate juridical personality; Concept Builders v. NLRC",
    explanation:
      "A corporation has a juridical personality separate and distinct from its stockholders and officers. Mere majority or even complete stock control is not enough; there must be complete domination of the corporation, used to commit a fraud or wrong, that proximately caused the injury (Concept Builders, Inc. v. NLRC, G.R. No. 108734, May 29, 1996).",
  },
  {
    id: "recit-tax-loa",
    subject: "Commercial & Tax",
    topic: "BIR Letter of Authority",
    prompt:
      "A revenue officer audits a taxpayer and issues a deficiency income tax assessment without a valid Letter of Authority (LOA) covering that taxable year. Is the assessment valid?",
    answer: "NO",
    legalBasis: "Secs. 6(A) & 13, NIRC; Medicard v. CIR",
    explanation:
      "Under Sec. 6(A) and Sec. 13 of the NIRC, a revenue officer must be armed with a valid Letter of Authority before examining a taxpayer's books. An audit conducted without an LOA violates due process and renders the resulting assessment void (Medicard Philippines, Inc. v. CIR, G.R. No. 222743, April 5, 2017).",
  },
  {
    id: "recit-labor-twin-notice",
    subject: "Labor Law",
    topic: "Twin-Notice Due Process",
    prompt:
      "An employer proves a valid just cause (serious misconduct) for firing an employee, but serves only a single dismissal notice without giving the worker a chance to explain. Is the dismissal illegal so as to require reinstatement?",
    answer: "NO",
    legalBasis: "Art. 297, Labor Code; Agabon v. NLRC",
    explanation:
      "When a dismissal is supported by a valid just cause under Art. 297 of the Labor Code, failure to observe the twin-notice and hearing rule does not make the dismissal illegal or warrant reinstatement. The dismissal stands, but the employer must pay nominal damages for violating statutory due process (Agabon v. NLRC, G.R. No. 158693, November 17, 2004, which fixed them at ₱30,000).",
  },
  {
    id: "recit-labor-probationary",
    subject: "Labor Law",
    topic: "Probationary Standards",
    prompt:
      "An employer hires a probationary employee without informing her at the time of engagement of the reasonable standards for regularization, then terminates her on month five for 'poor fit.' Is the dismissal valid?",
    answer: "NO",
    legalBasis: "Art. 296, Labor Code; Implementing Rules, Book VI, Rule I, Sec. 6(d)",
    explanation:
      "Under Art. 296 of the Labor Code, reasonable standards for regularization must be made known to the probationary employee at the time of engagement. If no standards are made known at that time, the employee is deemed a regular employee (Implementing Rules, Book VI, Rule I, Sec. 6(d), applied in Abbott Laboratories v. Alcaraz, G.R. No. 192571, July 23, 2013), dismissible only for just or authorized cause.",
  },
  {
    id: "recit-remedial-double-jeopardy",
    subject: "Remedial & Ethics",
    topic: "Double Jeopardy",
    prompt:
      "After arraignment, a criminal case is dismissed by the trial court with the express consent of the accused, without a demurrer to evidence or a speedy-trial violation. Does double jeopardy bar re-filing the charge?",
    answer: "NO",
    legalBasis: "Rule 117, Sec. 7, Rules of Court; Condrada v. People",
    explanation:
      "Under Rule 117, Sec. 7 of the Rules of Court, a dismissal bars a second prosecution only if it was made without the express consent of the accused. There are two exceptions where double jeopardy attaches despite consent: insufficiency of the prosecution's evidence and violation of the right to speedy trial (Condrada v. People, G.R. No. 141646, February 28, 2003).",
  },
  {
    id: "recit-remedial-hierarchy",
    subject: "Remedial & Ethics",
    topic: "Hierarchy of Courts",
    prompt:
      "A litigant files a Rule 65 petition for certiorari directly with the Supreme Court to challenge an RTC interlocutory order on an ordinary factual issue, citing no special or compelling reason. Should the petition be dismissed?",
    answer: "YES",
    legalBasis: "Rule 65; GIOS-Samar v. DOTC (Hierarchy of Courts)",
    explanation:
      "Although the Supreme Court shares concurrent certiorari jurisdiction with the Court of Appeals, the doctrine of hierarchy of courts allows direct recourse to the Supreme Court only to resolve questions of law (GIOS-Samar, Inc. v. DOTC, G.R. No. 217158, March 12, 2019). A petition that raises factual issues must be filed first with the Court of Appeals, and failure to do so is sufficient cause for dismissal.",
  },
];
