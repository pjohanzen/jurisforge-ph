"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { getFallbackEvaluation } from "@/lib/exam-utils";
import {
  getQuestion,
  sampleQuestions,
  spjiBarSubjects,
} from "@/lib/syllabus/ph-subjects";
import type {
  AlacEvaluation,
  ExamAttempt,
  ExamMode,
  ExamQuestion,
  ExamSprintSession,
  SpjiSubjectId,
  StudyProfile,
} from "@/types/exam";

const DEFAULT_PROFILE: StudyProfile = {
  name: "Patrick",
  defaultMode: "SC_BAR",
  timerMinutes: 12,
  targetScore: 8.5,
  dailyGoal: 3,
  streakDays: 7,
};

function buildSeedAttempts(): ExamAttempt[] {
  const now = Date.now();
  const day = 86_400_000;

  const q1 = getQuestion("civil-001");
  const a1 =
    "No, Ben cannot compel physical delivery of the sedan from Ana because Cara bought and received the car in good faith. Under Article 1159 and Article 1475 of the Civil Code, a sale is perfected by consent even without notarization. However, since Ben paid in full and Ana failed to deliver on 10 January, Ben may pursue rescission and damages.";
  const eval1: AlacEvaluation = {
    total_score: 7.4,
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
    improved_version_preserving_voice: q1.suggestedAnswer,
  };

  const q2 = getQuestion("criminal-001");
  const a2 =
    "No. Victor cannot invoke complete self-defense for the second shot. Under Article 11(1) of the Revised Penal Code, self-defense requires unlawful aggression, reasonable necessity of the means employed, and lack of sufficient provocation. Although Ramon entered with a knife and threatened Victor's daughter, Ramon dropped the knife and surrendered after the first shot hit Ramon's leg. Thus, unlawful aggression had already ceased when Victor fired the second shot that caused death.";
  const eval2: AlacEvaluation = {
    total_score: 8.6,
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
    improved_version_preserving_voice: q2.suggestedAnswer,
  };

  const q3 = getQuestion("political-001");
  const a3 =
    "No. The denial is unconstitutional because Article III, Section 4 of the 1987 Constitution protects freedom of speech and peaceful assembly. The Mayor denied Liza's peaceful rally solely because it criticized officials.";
  const eval3: AlacEvaluation = {
    total_score: 6.4,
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
    improved_version_preserving_voice: q3.suggestedAnswer,
  };

  const q4 = getQuestion("remedial-001");
  const a4 =
    "Yes, the second complaint should be dismissed on the ground of res judicata under Rule 39, Section 47(b) of the Rules of Court. The first RTC judgment over Lot 5 between Dante and Rico already resolved the issue of forgery on the merits and became final and executory. Filing a new suit for reconveyance and quieting of title alleging the same forgery is barred.";
  const eval4: AlacEvaluation = {
    total_score: 8.1,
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
      "Strong Remedial Law discipline—and critical since Remedial & Ethics carries 25% of the Bar GWA.",
    improved_version_preserving_voice: q4.suggestedAnswer,
  };

  return [
    {
      id: "demo-remedial-001",
      questionId: "remedial-001",
      answer: a4,
      scratchpad:
        "Rule 39 Sec 47(b) — bar by prior judgment; cannot vary form of action to evade res judicata.",
      highlights: [],
      timeSpentSeconds: 495,
      evaluation: eval4,
      bookmarked: true,
      mode: "SC_BAR",
      createdAt: new Date(now - 6 * 3_600_000).toISOString(),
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
      createdAt: new Date(now - day).toISOString(),
    },
    {
      id: "demo-criminal-001",
      questionId: "criminal-001",
      answer: a2,
      scratchpad:
        "RPC Art 11(1) — unlawful aggression ceased when Ramon dropped knife and raised hands.",
      highlights: [],
      timeSpentSeconds: 465,
      evaluation: eval2,
      bookmarked: false,
      mode: "SC_BAR",
      createdAt: new Date(now - 2 * day).toISOString(),
    },
    {
      id: "demo-political-001",
      questionId: "political-001",
      answer: a3,
      scratchpad:
        "Art III Sec 4 — content-based prior restraint vs content-neutral TPM.",
      highlights: [],
      timeSpentSeconds: 590,
      evaluation: eval3,
      bookmarked: false,
      mode: "LAW_SCHOOL",
      createdAt: new Date(now - 3 * day).toISOString(),
    },
  ];
}

export interface AlacSummary {
  averageTotal: number;
  essaysCount: number;
  pillars: {
    key: "categorical_answer" | "legal_basis" | "application" | "conclusion";
    label: string;
    shortLabel: string;
    score: number;
    max: number;
    pct: number;
    color: string;
    advice: string;
    recommendedQuestionId: string;
  }[];
  weakestPillar: {
    label: string;
    advice: string;
    recommendedQuestionId: string;
  };
}

export interface SpjiGwaSubjectBreakdown {
  id: SpjiSubjectId;
  title: string;
  shortTitle: string;
  daySchedule: string;
  weight: number;
  dot: string;
  defaultQuestionId: string;
  attemptsCount: number;
  averagePct: number | null; // 0 - 100
  weightedContribution: number; // out of weight
}

export interface SpjiGwaReport {
  projectedGwa: number; // 0 - 100 weighted across attempted subjects
  coveredWeight: number; // sum of weights with >= 1 graded essay
  passingLine: number; // 75.0
  isPassing: boolean;
  subjects: SpjiGwaSubjectBreakdown[];
  prioritySubject: SpjiGwaSubjectBreakdown;
}

export function computeSpjiGwa(
  attempts: ExamAttempt[],
  extraQuestions: ExamQuestion[] = []
): SpjiGwaReport {
  const graded = attempts.filter((a) => a.evaluation);

  const subjects: SpjiGwaSubjectBreakdown[] = spjiBarSubjects.map((meta) => {
    const matching = graded.filter((a) => {
      const q = getQuestion(a.questionId, extraQuestions);
      return q.spjiSubjectId === meta.id;
    });
    const avgOutOfTen = matching.length
      ? matching.reduce((sum, a) => sum + a.evaluation!.total_score, 0) /
        matching.length
      : null;
    const averagePct =
      avgOutOfTen !== null ? Number((avgOutOfTen * 10).toFixed(1)) : null;
    const weightedContribution =
      averagePct !== null
        ? Number(((averagePct * meta.weight) / 100).toFixed(2))
        : 0;

    return {
      id: meta.id,
      title: meta.title,
      shortTitle: meta.shortTitle,
      daySchedule: meta.daySchedule,
      weight: meta.weight,
      dot: meta.dot,
      defaultQuestionId: meta.defaultQuestionId,
      attemptsCount: matching.length,
      averagePct,
      weightedContribution,
    };
  });

  const coveredWeight = subjects.reduce(
    (sum, s) => sum + (s.averagePct !== null ? s.weight : 0),
    0
  );
  const rawWeightedSum = subjects.reduce(
    (sum, s) => sum + s.weightedContribution,
    0
  );

  // Normalize across covered weights so students immediately see realistic projected GWA
  const projectedGwa =
    coveredWeight > 0
      ? Number(((rawWeightedSum / coveredWeight) * 100).toFixed(1))
      : 0;

  // Priority subject: highest weight unattempted, or lowest weighted performance
  const unattempted = subjects
    .filter((s) => s.averagePct === null)
    .sort((a, b) => b.weight - a.weight);
  const weakestAttempted = subjects
    .filter((s) => s.averagePct !== null)
    .sort((a, b) => (a.averagePct ?? 100) - (b.averagePct ?? 100));

  const prioritySubject = unattempted[0] ?? weakestAttempted[0] ?? subjects[5];

  return {
    projectedGwa,
    coveredWeight,
    passingLine: 75,
    isPassing: projectedGwa >= 75,
    subjects,
    prioritySubject,
  };
}

export function computeAlacSummary(attempts: ExamAttempt[]): AlacSummary {
  const graded = attempts.filter((a) => a.evaluation);
  const count = graded.length;

  const avg = (fn: (e: AlacEvaluation) => number) =>
    count
      ? Number(
          (
            graded.reduce((sum, item) => sum + fn(item.evaluation!), 0) / count
          ).toFixed(1)
        )
      : 0;

  const cat = avg((e) => e.categorical_answer.score);
  const leg = avg((e) => e.legal_basis.score);
  const app = avg((e) => e.application.score);
  const con = avg((e) => e.conclusion.score);
  const averageTotal = avg((e) => e.total_score);

  const pillars = [
    {
      key: "categorical_answer" as const,
      label: "Categorical Answer",
      shortLabel: "Answer",
      score: cat,
      max: 2,
      pct: Math.min(100, Math.round((cat / 2) * 100)),
      color: "from-[#675ff0] to-[#877df7]",
      advice:
        "Lead every essay with an unmistakable 'Yes.' or 'No.' directly answering the call.",
      recommendedQuestionId: "political-001",
    },
    {
      key: "legal_basis" as const,
      label: "Legal Basis",
      shortLabel: "Law",
      score: leg,
      max: 3,
      pct: Math.min(100, Math.round((leg / 3) * 100)),
      color: "from-[#4fa9e8] to-[#7ec7f5]",
      advice:
        "Cite the controlling codal article or Supreme Court doctrine and state its exact requisites.",
      recommendedQuestionId: "commercial-001",
    },
    {
      key: "application" as const,
      label: "Application",
      shortLabel: "Application",
      score: app,
      max: 4,
      pct: Math.min(100, Math.round((app / 4) * 100)),
      color: "from-[#35b398] to-[#6cd6bd]",
      advice:
        "Map every material fact in the fact pattern directly to a legal element—leave no fact unused.",
      recommendedQuestionId: "civil-001",
    },
    {
      key: "conclusion" as const,
      label: "Conclusion",
      shortLabel: "Conclusion",
      score: con,
      max: 1,
      pct: Math.min(100, Math.round((con / 1) * 100)),
      color: "from-[#8f7be8] to-[#b5a3f8]",
      advice:
        "Close in one crisp sentence stating the legal consequence or remedy consistent with your opening.",
      recommendedQuestionId: "labor-001",
    },
  ];

  const sortedByWeakest = [...pillars].sort((a, b) => a.pct - b.pct);
  const weakest = sortedByWeakest[0];

  return {
    averageTotal,
    essaysCount: attempts.length,
    pillars,
    weakestPillar: {
      label: weakest.label,
      advice: weakest.advice,
      recommendedQuestionId: weakest.recommendedQuestionId,
    },
  };
}

interface StudyState {
  profile: StudyProfile;
  attempts: ExamAttempt[];
  customQuestions: ExamQuestion[];
  sprints: ExamSprintSession[];
  flaggedQuestionIds: string[];
  hasHydrated: boolean;
  setHasHydrated: (value: boolean) => void;
  saveAttempt: (attempt: ExamAttempt) => void;
  updateAttempt: (id: string, patch: Partial<ExamAttempt>) => void;
  toggleBookmark: (id: string) => void;
  deleteAttempt: (id: string) => void;
  addCustomQuestion: (question: ExamQuestion) => void;
  createSprintSession: (
    kind: "SPRINT_3" | "MOCK_BAR_6",
    mode?: ExamMode,
    focusSubjectId?: SpjiSubjectId
  ) => ExamSprintSession;
  updateSprintSession: (id: string, patch: Partial<ExamSprintSession>) => void;
  toggleFlagQuestion: (questionId: string) => void;
  updateProfile: (patch: Partial<StudyProfile>) => void;
  resetDemoData: () => void;
  getAttemptById: (id: string) => ExamAttempt | undefined;
  resolveQuestion: (id: string) => ExamQuestion;
}

export const useStudyStore = create<StudyState>()(
  persist(
    (set, get) => ({
      profile: DEFAULT_PROFILE,
      attempts: buildSeedAttempts(),
      customQuestions: [],
      sprints: [],
      flaggedQuestionIds: [],
      hasHydrated: false,
      setHasHydrated: (value) => set({ hasHydrated: value }),

      saveAttempt: (attempt) =>
        set((state) => {
          const exists = state.attempts.some((a) => a.id === attempt.id);
          const nextAttempts = exists
            ? state.attempts.map((a) => (a.id === attempt.id ? attempt : a))
            : [attempt, ...state.attempts];
          return {
            attempts: nextAttempts,
            profile: {
              ...state.profile,
              streakDays: Math.max(state.profile.streakDays, 1),
            },
          };
        }),

      updateAttempt: (id, patch) =>
        set((state) => ({
          attempts: state.attempts.map((a) =>
            a.id === id ? { ...a, ...patch } : a
          ),
        })),

      toggleBookmark: (id) =>
        set((state) => ({
          attempts: state.attempts.map((a) =>
            a.id === id ? { ...a, bookmarked: !a.bookmarked } : a
          ),
        })),

      deleteAttempt: (id) =>
        set((state) => ({
          attempts: state.attempts.filter((a) => a.id !== id),
        })),

      addCustomQuestion: (question) =>
        set((state) => ({
          customQuestions: [
            question,
            ...state.customQuestions.filter((q) => q.id !== question.id),
          ],
        })),

      createSprintSession: (kind, modeOverride, focusSubjectId) => {
        const state = get();
        const mode = modeOverride ?? state.profile.defaultMode;
        const allQuestions = [...state.customQuestions, ...sampleQuestions];

        let selected: ExamQuestion[] = [];
        if (kind === "MOCK_BAR_6") {
          // Exactly 1 question from each of the 6 official SPJI Bar subjects
          selected = spjiBarSubjects.map((meta) => {
            const pool = allQuestions.filter(
              (q) => q.spjiSubjectId === meta.id
            );
            return pool[0] ?? getQuestion(meta.defaultQuestionId);
          });
        } else if (focusSubjectId) {
          const primary = allQuestions.filter(
            (q) => q.spjiSubjectId === focusSubjectId
          );
          const filler = allQuestions.filter(
            (q) => q.spjiSubjectId !== focusSubjectId
          );
          selected = [...primary, ...filler].slice(0, 3);
        } else {
          // Balanced 3-question Bar Sprint prioritizing highest weights
          const preferredIds = ["remedial-001", "civil-001", "commercial-001"];
          selected = preferredIds.map((id) => getQuestion(id, state.customQuestions));
        }

        const totalTimeSeconds = selected.length * 720; // 12 min per Bar question
        const id = `sprint-${Date.now()}`;
        const drafts: ExamSprintSession["drafts"] = {};
        selected.forEach((q) => {
          drafts[q.id] = {
            questionId: q.id,
            answer: "",
            scratchpad: "",
            highlights: [],
            flagged: false,
          };
        });

        const session: ExamSprintSession = {
          id,
          title:
            kind === "MOCK_BAR_6"
              ? "6-Subject SPJI Mini Mock Bar"
              : focusSubjectId
              ? `${
                  spjiBarSubjects.find((s) => s.id === focusSubjectId)
                    ?.shortTitle ?? "Bar"
                } 3-Question Sprint`
              : "3-Question Bar Sprint",
          kind,
          mode,
          questionIds: selected.map((q) => q.id),
          totalTimeSeconds,
          remainingSeconds: totalTimeSeconds,
          drafts,
          status: "IN_PROGRESS",
          createdAt: new Date().toISOString(),
        };

        set((prev) => ({
          sprints: [session, ...prev.sprints],
        }));

        return session;
      },

      updateSprintSession: (id, patch) =>
        set((state) => {
          const target = state.sprints.find((s) => s.id === id);
          if (!target) return state;
          const entries = Object.entries(patch) as [
            keyof ExamSprintSession,
            ExamSprintSession[keyof ExamSprintSession]
          ][];
          const changed = entries.some(([k, v]) => !Object.is(target[k], v));
          if (!changed) return state;
          return {
            sprints: state.sprints.map((s) =>
              s.id === id ? { ...s, ...patch } : s
            ),
          };
        }),

      toggleFlagQuestion: (questionId) =>
        set((state) => {
          const current = Array.isArray(state.flaggedQuestionIds)
            ? state.flaggedQuestionIds
            : [];
          const exists = current.includes(questionId);
          return {
            flaggedQuestionIds: exists
              ? current.filter((id) => id !== questionId)
              : [...current, questionId],
          };
        }),

      updateProfile: (patch) =>
        set((state) => ({
          profile: { ...state.profile, ...patch },
        })),

      resetDemoData: () =>
        set({
          profile: DEFAULT_PROFILE,
          attempts: buildSeedAttempts(),
          customQuestions: [],
          sprints: [],
          flaggedQuestionIds: [],
        }),

      resolveQuestion: (id) => {
        const custom = Array.isArray(get().customQuestions)
          ? get().customQuestions
          : [];
        return getQuestion(id, custom);
      },

      getAttemptById: (id) => {
        const state = get();
        const found = state.attempts.find((a) => a.id === id);
        if (found) return found;
        if (typeof window !== "undefined") {
          const legacy = localStorage.getItem(`jurisforge-attempt:${id}`);
          if (legacy) {
            try {
              return JSON.parse(legacy) as ExamAttempt;
            } catch {
              return undefined;
            }
          }
        }
        if (id.startsWith("demo-")) {
          const q = getQuestion(id.replace("demo-", ""), state.customQuestions);
          const fallbackAnswer =
            "No. The controlling Philippine rule governs the parties' rights based on the material facts.";
          return {
            id,
            questionId: q.id,
            answer: fallbackAnswer,
            scratchpad: "",
            highlights: [],
            timeSpentSeconds: 480,
            evaluation: getFallbackEvaluation(fallbackAnswer, q.materialFacts),
            mode: q.mode,
            createdAt: new Date().toISOString(),
          };
        }
        return undefined;
      },
    }),
    {
      name: "jurisforge-study-store-v3",
      merge: (persistedState, currentState) => {
        const persisted = (persistedState ?? {}) as Partial<StudyState>;
        return {
          ...currentState,
          ...persisted,
          profile: {
            ...DEFAULT_PROFILE,
            ...(persisted.profile ?? {}),
          },
          attempts: Array.isArray(persisted.attempts)
            ? persisted.attempts
            : currentState.attempts,
          customQuestions: Array.isArray(persisted.customQuestions)
            ? persisted.customQuestions
            : [],
          sprints: Array.isArray(persisted.sprints) ? persisted.sprints : [],
          flaggedQuestionIds: Array.isArray(persisted.flaggedQuestionIds)
            ? persisted.flaggedQuestionIds
            : [],
        };
      },
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true);
      },
    }
  )
);

export type { ExamMode };
