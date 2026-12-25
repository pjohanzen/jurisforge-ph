import { sampleQuestions } from "@/lib/syllabus/ph-subjects";
import type { AlacEvaluation, ExamAttempt } from "@/lib/types/domain";

function findSuggestedAnswer(questionId: string): string {
  return (
    sampleQuestions.find((q) => q.id === questionId)?.suggestedAnswer ?? ""
  );
}

/**
 * Demo-only sample attempts. Never loaded automatically; only loaded when a
 * user explicitly invokes `loadSampleData()` in demo mode.
 */
export function buildSampleAttempts(nowMs: number = Date.now()): ExamAttempt[] {
  const day = 86_400_000;

  const a1 =
    "No, Ben cannot compel physical delivery of the sedan from Ana because Cara bought and received the car in good faith. Under Article 1159 and Article 1475 of the Civil Code, a sale is perfected by consent even without notarization. However, since Ben paid in full and Ana failed to deliver on 10 January, Ben may pursue rescission and damages.";
  const eval1: AlacEvaluation = {
    total_score: 7.4,
    source: "local_check",
    categorical_answer: {
      score: 2,
      status: "PASS",
      feedback:
        "Strong categorical opening that directly answers the call of the question.",
    },
    legal_basis: {
      score: 2.2,
      status: "NEEDS_WORK",
      cited_correctly: ["Civil Code Art. 1159", "Civil Code Art. 1475"],
      missing_or_inaccurate: ["Civil Code Art. 1544 (Double Sale of Movables)"],
      feedback:
        "Good foundation on perfection of sale; anchor the priority rule explicitly on Article 1544.",
    },
    application: {
      score: 2.4,
      status: "NEEDS_WORK",
      spotted_facts: [
        "Ben paid in full",
        "Cara bought and received the same car in good faith",
      ],
      missed_material_facts: ["Ana claims notarization was required"],
      feedback:
        "Refute Ana's notarization defense explicitly before concluding on Ben's remedy.",
    },
    conclusion: {
      score: 0.8,
      status: "PASS",
      feedback: "Clear closing remedy, though citing Art. 1191 sharpens precision.",
    },
    bar_examiner_overall_note:
      "Solid Bar structure. Adding Article 1544 and directly disposing of Ana's notarization defense elevates this into a 9/10 answer.",
    improved_version_preserving_voice: findSuggestedAnswer("civil-001"),
  };

  const a2 =
    "No. Victor cannot invoke complete self-defense for the second shot. Under Article 11(1) of the Revised Penal Code, self-defense requires unlawful aggression, reasonable necessity of the means employed, and lack of sufficient provocation. Although Ramon entered with a knife and threatened Victor's daughter, Ramon dropped the knife and surrendered after the first shot hit Ramon's leg. Thus, unlawful aggression had already ceased when Victor fired the second shot that caused death.";
  const eval2: AlacEvaluation = {
    total_score: 8.6,
    source: "local_check",
    categorical_answer: {
      score: 2,
      status: "PASS",
      feedback: "Crisp, unmistakable negative ruling up front.",
    },
    legal_basis: {
      score: 2.7,
      status: "PASS",
      cited_correctly: ["Revised Penal Code Art. 11(1)"],
      missing_or_inaccurate: [],
      feedback: "Accurate statement of the three elements of self-defense.",
    },
    application: {
      score: 3.0,
      status: "PASS",
      spotted_facts: [
        "Ramon entered with a knife",
        "Ramon threatened Victor's daughter",
        "first shot hit Ramon's leg",
        "Ramon dropped the knife and surrendered",
        "second shot caused death",
      ],
      missed_material_facts: [],
      feedback:
        "All five material facts were cleanly integrated into the cessation-of-aggression analysis.",
    },
    conclusion: {
      score: 0.9,
      status: "PASS",
      feedback: "Coherent conclusion aligned with the opening.",
    },
    bar_examiner_overall_note:
      "High-scoring Bar answer. Briefly noting incomplete self-defense as a privileged mitigating circumstance (Art. 69) completes the analysis.",
    improved_version_preserving_voice: findSuggestedAnswer("criminal-001"),
  };

  const a3 =
    "No. The denial is unconstitutional because Article III, Section 4 of the 1987 Constitution protects freedom of speech and peaceful assembly. The Mayor denied Liza's peaceful rally solely because it criticized officials.";
  const eval3: AlacEvaluation = {
    total_score: 6.4,
    source: "local_check",
    categorical_answer: {
      score: 1.8,
      status: "PASS",
      feedback: "Clear opening stance on unconstitutionality.",
    },
    legal_basis: {
      score: 2.0,
      status: "NEEDS_WORK",
      cited_correctly: ["1987 Constitution Art. III, Sec. 4"],
      missing_or_inaccurate: [
        "Content-based prior restraint & strict scrutiny standard",
      ],
      feedback:
        "State the distinction between content-based prior restraint and content-neutral time, place, and manner rules.",
    },
    application: {
      score: 1.9,
      status: "NEEDS_WORK",
      spotted_facts: [
        "rally is peaceful",
        "denial was based only on criticism of officials",
      ],
      missed_material_facts: [
        "permit required 30 days in advance",
        "Mayor may deny messages embarrassing the city",
      ],
      feedback:
        "Address both the overbroad 30-day advance permit rule and the Mayor's unbridled discretion.",
    },
    conclusion: {
      score: 0.7,
      status: "NEEDS_WORK",
      feedback:
        "Add a crisp closing sentence tying back to both parts of the call.",
    },
    bar_examiner_overall_note:
      "Good constitutional instinct. Distinguish content-based vs. content-neutral regulations to unlock top marks.",
    improved_version_preserving_voice: findSuggestedAnswer("political-001"),
  };

  const a4 =
    "Yes, the second complaint should be dismissed on the ground of res judicata under Rule 39, Section 47(b) of the Rules of Court. The first RTC judgment over Lot 5 between Dante and Rico already resolved the issue of forgery on the merits and became final and executory. Filing a new suit for reconveyance and quieting of title alleging the same forgery is barred.";
  const eval4: AlacEvaluation = {
    total_score: 8.1,
    source: "local_check",
    categorical_answer: {
      score: 2,
      status: "PASS",
      feedback: "Direct affirmative answer right away.",
    },
    legal_basis: {
      score: 2.5,
      status: "PASS",
      cited_correctly: ["Rules of Court Rule 39, Sec. 47(b)"],
      missing_or_inaccurate: [],
      feedback: "Accurate codal citation for bar by prior judgment.",
    },
    application: {
      score: 2.8,
      status: "PASS",
      spotted_facts: [
        "first suit sought annulment of deed of sale over Lot 5 based on forgery",
        "RTC dismissed after full trial and judgment became final",
        "second suit again alleges forgery under reconveyance and quieting of title",
      ],
      missed_material_facts: [
        "second suit filed six months later between same parties over Lot 5",
      ],
      feedback:
        "Good application; explicitly enumerate all four requisites of res judicata for full marks.",
    },
    conclusion: {
      score: 0.8,
      status: "PASS",
      feedback: "Concise conclusion consistent with the opening.",
    },
    bar_examiner_overall_note:
      "Strong Remedial Law discipline, critical since Remedial and Ethics carries 25% of the Bar GWA.",
    improved_version_preserving_voice: findSuggestedAnswer("remedial-001"),
  };

  return [
    {
      id: "demo-remedial-001",
      questionId: "remedial-001",
      answer: a4,
      scratchpad:
        "Rule 39 Sec 47(b): bar by prior judgment; cannot vary form of action to evade res judicata.",
      highlights: [],
      timeSpentSeconds: 495,
      evaluation: eval4,
      bookmarked: true,
      mode: "SC_BAR",
      createdAt: new Date(nowMs - 6 * 3_600_000).toISOString(),
    },
    {
      id: "demo-civil-001",
      questionId: "civil-001",
      answer: a1,
      scratchpad:
        "Issues: Double sale of movable (Art 1544), notarization not required (Art 1475), rescission (Art 1191).",
      highlights: [],
      timeSpentSeconds: 518,
      evaluation: eval1,
      bookmarked: true,
      mode: "SC_BAR",
      createdAt: new Date(nowMs - day).toISOString(),
    },
    {
      id: "demo-criminal-001",
      questionId: "criminal-001",
      answer: a2,
      scratchpad:
        "RPC Art 11(1): unlawful aggression ceased when Ramon dropped knife and raised hands.",
      highlights: [],
      timeSpentSeconds: 465,
      evaluation: eval2,
      bookmarked: false,
      mode: "SC_BAR",
      createdAt: new Date(nowMs - 2 * day).toISOString(),
    },
    {
      id: "demo-political-001",
      questionId: "political-001",
      answer: a3,
      scratchpad:
        "Art III Sec 4: content-based prior restraint vs content-neutral TPM.",
      highlights: [],
      timeSpentSeconds: 590,
      evaluation: eval3,
      bookmarked: false,
      mode: "LAW_SCHOOL",
      createdAt: new Date(nowMs - 3 * day).toISOString(),
    },
  ];
}
