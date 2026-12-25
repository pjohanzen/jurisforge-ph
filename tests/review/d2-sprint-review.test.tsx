/**
 * D2 client review. Each test passes on the code as it is and shows the defect.
 * Once a finding is fixed its test must fail; the line to flip is marked FIXED.
 * Fixtures copied from src/components/SprintReviewView.test.tsx.
 */
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import SprintReviewView from "@/components/SprintReviewView";
import { stubWebStorage } from "@/components/exam/ExamTestStorage";
import { getFallbackEvaluation } from "@/lib/exam-utils";
import { computeSessionReport } from "@/lib/exam/session-report";
import { useStudyStore } from "@/lib/store";
import type { ExamAttempt, ExamQuestion, ExamSprintSession, SpjiSubjectId, EvaluationSource } from "@/lib/types/domain";

const h = vi.hoisted(() => ({ isDemo: true }));

vi.mock("@/components/AppShell", () => ({ useAppFeedback: () => ({ notify: vi.fn() }) }));
vi.mock("@/components/ThemeProvider", () => ({
  ThemeToggle: () => null,
  ThemeCycleButton: () => null,
}));
vi.mock("@/components/mascot/CodalCat", () => ({ CodalCat: () => null }));
vi.mock("@/components/mascot/MascotProvider", () => ({
  useMascot: () => ({
    setMascotState: vi.fn(),
    setInlineVisible: vi.fn(),
    addEnergy: vi.fn(),
    showCompanion: false,
    hydrated: true,
  }),
}));
vi.mock("@/components/study/SessionLauncher", () => ({
  useSessionLauncher: () => ({
    isLaunching: false,
    error: null,
    pendingMiniMock: false,
    launchSession: vi.fn(),
    retryLaunch: vi.fn(),
    confirmMiniMock: vi.fn(),
    cancelMiniMock: vi.fn(),
    openUpgrade: vi.fn(),
  }),
  MiniMockQuotaDialog: () => null,
}));
vi.mock("@/components/session/SessionProvider", () => ({
  useSession: () => ({
    status: "ready",
    me: null,
    isDemo: h.isDemo,
    isPro: false,
    error: null,
    refresh: vi.fn(),
    setUsage: vi.fn(),
  }),
}));
vi.mock("@/lib/api/client", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api/client")>();
  return {
    ...actual,
    api: { library: vi.fn(), createSession: vi.fn() },
  };
});

const SPRINT_ID = "4f0c3c1e-8a6b-4d2a-9c1e-2b3d4e5f6a7b";
const SUBJECTS: SpjiSubjectId[] = [
  "political",
  "commercial-tax",
  "civil",
  "labor",
  "criminal",
  "remedial-ethics",
];

function makeQuestion(index: number): ExamQuestion {
  return {
    id: `sc-2025-q${index + 1}`,
    spjiSubjectId: SUBJECTS[index],
    subject: `Subject ${index + 1}`,
    topic: `Topic ${index + 1}`,
    yearLevel: "Bar Review",
    mode: "SC_BAR",
    difficulty: "BAR_STANDARD",
    cutOffLabel: "",
    sourceType: "SC_BAR",
    sourceLabel: `2025 Bar · Q${index + 1}`,
    barYear: 2025,
    questionNumber: index + 1,
    factPattern: `Facts of question ${index + 1}.`,
    questionPrompt: "",
    controllingDoctrines: [],
    materialFacts: [],
    timeLimitSeconds: 600,
  };
}

function makeAttempt(
  question: ExamQuestion,
  score: number,
  answer: string,
  source: EvaluationSource = "ai"
): ExamAttempt {
  const base = getFallbackEvaluation(answer);
  return {
    id: `att-${question.id}`,
    questionId: question.id,
    answer,
    scratchpad: "",
    highlights: [],
    timeSpentSeconds: 120,
    sprintId: SPRINT_ID,
    evaluation: { ...base, total_score: score, source },
    createdAt: "2026-12-24T00:00:00.000Z",
  };
}

function makeSprint(patch: Partial<ExamSprintSession> = {}): ExamSprintSession {
  const questions = [makeQuestion(0), makeQuestion(1), makeQuestion(2)];
  return {
    id: SPRINT_ID,
    title: "3-Question Mixed Sprint",
    kind: "SPRINT_3",
    mode: "SC_BAR",
    questionIds: questions.map((q) => q.id),
    totalTimeSeconds: 1800,
    remainingSeconds: 600,
    drafts: {},
    status: "SUBMITTED",
    questions,
    createdAt: "2026-12-24T00:00:00.000Z",
    submittedAt: "2026-12-24T00:20:00.000Z",
    ...patch,
  };
}

beforeEach(async () => {
  stubWebStorage();
  vi.clearAllMocks();
  h.isDemo = true;
  await useStudyStore.getState().switchUser(null);
});

afterEach(cleanup);

describe("D2-11 demo structural check announced as a pass", () => {
  it("shows a neutral Structure check badge for a booklet nobody checked for legal correctness", () => {
    const sprint = makeSprint();
    const attempts = sprint.questions!.map((q) => makeAttempt(q, 9, "Yes. Text.", "local_check"));
    attempts.forEach((a) => useStudyStore.getState().saveAttempt(a));
    sprint.drafts = Object.fromEntries(
      attempts.map((a) => [
        a.questionId,
        { questionId: a.questionId, answer: a.answer, scratchpad: "", highlights: [], flagged: false, attemptId: a.id },
      ])
    );
    sprint.report = computeSessionReport(
      sprint.questions!.map((q, i) => ({
        questionId: q.id,
        spjiSubjectId: q.spjiSubjectId,
        attemptId: attempts[i].id,
        scoreOutOfTen: 9,
      }))
    );
    useStudyStore.getState().addSession(sprint);
    render(<SprintReviewView sprintId={SPRINT_ID} />);
    // FIXED: no PASSED badge when every score is a local check.
    expect(screen.queryByText(/PASSED/)).toBeNull();
    expect(screen.getByText(/Structure check/)).toBeInTheDocument();
    expect(screen.queryByText(/NEEDS WORK/)).toBeNull();
  });
});
