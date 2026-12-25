import type { SpjiSubjectId } from "@/lib/types/domain";

export const GENERATING_STATUS_LINES = [
  "Drafting doctrines and codal citations from your coverage...",
  "Building active-recall flashcards...",
  "Writing practice essay problems...",
];

export const LAW_SUBJECT_GROUPS: { label: string; subjects: string[] }[] = [
  {
    label: "Civil and Family Law",
    subjects: [
      "Persons and Family Relations",
      "Obligations and Contracts",
      "Property",
      "Sales",
      "Succession",
      "Torts and Damages",
      "Credit Transactions",
      "Land Titles and Deeds",
      "Conflict of Laws",
    ],
  },
  {
    label: "Political and Constitutional Law",
    subjects: [
      "Constitutional Law I",
      "Constitutional Law II",
      "Administrative Law",
      "Election Law",
      "Public International Law",
      "Statutory Construction",
    ],
  },
  {
    label: "Criminal Law",
    subjects: ["Criminal Law I", "Criminal Law II", "Special Penal Laws"],
  },
  {
    label: "Commercial and Taxation Law",
    subjects: [
      "Corporation Law (RCC)",
      "Negotiable Instruments",
      "Insurance Law",
      "Intellectual Property Law",
      "Transportation Law",
      "Taxation I (Income and Transfer)",
      "Taxation II (Remedies and Local Tax)",
    ],
  },
  {
    label: "Labor and Social Legislation",
    subjects: ["Labor Standards", "Labor Relations"],
  },
  {
    label: "Remedial Law and Legal Ethics",
    subjects: [
      "Civil Procedure",
      "Criminal Procedure",
      "Evidence",
      "Special Proceedings",
      "Legal and Judicial Ethics (CPRA)",
    ],
  },
];

export const ALL_LAW_SUBJECTS = LAW_SUBJECT_GROUPS.flatMap((g) => g.subjects);

const GROUP_BUCKETS: Record<string, SpjiSubjectId> = {
  "Civil and Family Law": "civil",
  "Political and Constitutional Law": "political",
  "Criminal Law": "criminal",
  "Commercial and Taxation Law": "commercial-tax",
  "Labor and Social Legislation": "labor",
  "Remedial Law and Legal Ethics": "remedial-ethics",
};

export function inferSubjectBucket(subject: string): SpjiSubjectId {
  const lower = subject.trim().toLowerCase();
  for (const group of LAW_SUBJECT_GROUPS) {
    if (group.subjects.some((entry) => entry.toLowerCase() === lower)) {
      return GROUP_BUCKETS[group.label] ?? "civil";
    }
  }
  // Criminal Procedure belongs to Remedial Law, not Criminal Law.
  if (/crim.*proc/.test(lower)) {
    return "remedial-ethics";
  }
  if (
    /consti|polit|admin|election|international|\bpil\b|statutory|public/.test(lower)
  ) {
    return "political";
  }
  if (
    /corp|comm|negot|insur|\bip\b|intellect|transport|tax|nirc|\bsec\b/.test(lower)
  ) {
    return "commercial-tax";
  }
  if (/labor|employ|social|agrarian/.test(lower)) {
    return "labor";
  }
  if (/crim|penal|rpc|drugs|vawc/.test(lower)) {
    return "criminal";
  }
  if (/remed|proc|evid|special proc|ethic|cpra|notar/.test(lower)) {
    return "remedial-ethics";
  }
  return "civil";
}

export const QUICK_FILL_CHIPS: Record<SpjiSubjectId, string[]> = {
  political: [
    "Bill of Rights: Prior Restraint, Warrantless Searches, and Custodial Rights",
    "Separation of Powers: Legislative Inquiries and Contempt Power",
    "Judicial Review, Standing, and Condonation Doctrine",
    "State Immunity and Archipelagic / EEZ Sovereign Rights",
  ],
  "commercial-tax": [
    "Revised Corporation Code: Piercing the Veil and One Person Corporations",
    "IP Code Trademark Infringement (Dominancy Test) and Insurance Incontestability",
    "NIRC Donor's Tax (Sec. 100 TRAIN) and BIR Assessment Due Process (LOA/PAN)",
    "CTA Jurisdiction, Prescription of Assessments, and Local RPT Exemptions",
  ],
  civil: [
    "Persons and Family: Foreign Divorce (Art. 26[2]) and Psychological Incapacity (Art. 36)",
    "Obligations and Sales: Fortuitous Event, Statute of Frauds, and Double Sale (Art. 1544)",
    "Property and Succession: Builder in Good Faith (Art. 448) and Preterition (Art. 854)",
    "Torts and Land Titles: Vicarious Liability, Res Ipsa Loquitur, and Torrens IPV",
  ],
  labor: [
    "Employer-Employee Relationship (Four-Fold Test) and Labor-Only Contracting",
    "Illegal Dismissal, Twin-Notice Due Process, and Constructive Dismissal",
    "Probationary Standards, Project Employment, and Floating Status (>6 Months)",
    "Authorized Causes (Retrenchment), Non-Diminution, and Quitclaims",
  ],
  criminal: [
    "Book I: Self-Defense, Mistake of Fact, Impossible Crime, and Aberratio Ictus",
    "Stages of Execution, Implied Conspiracy, and Minority (R.A. 9344)",
    "Book II: Treachery in Murder, Robbery with Homicide, and Qualified Theft vs. Estafa",
    "Special Penal Laws: R.A. 9165 Chain of Custody and R.A. 9262 Anti-VAWC",
  ],
  "remedial-ethics": [
    "Civil Procedure: Jurisdiction, Substituted Service (2019 Rules), and Forum Shopping",
    "Rule 65 Certiorari, Hierarchy of Courts, and Civil vs. Criminal Demurrer",
    "Criminal Procedure and Evidence: Warrantless Arrests, Dying Declaration, and Amparo",
    "CPRA Legal Ethics: Conflict of Interest, Client Funds, Social Media, and Notarial Rules",
  ],
};
