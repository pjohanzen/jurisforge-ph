/**
 * C4 adversarial review: D2-03 weighted average for booklet essays.
 * RED tests reproduce a defect; PASS tests prove a fix that holds.
 */
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ProgressView } from "@/components/study/ProgressView";
import { rememberQuestion } from "@/components/exam/ExamQuestionSource";
import { stubWebStorage } from "@/components/exam/ExamTestStorage";
import { getFallbackEvaluation } from "@/lib/exam-utils";
import { DEFAULT_PROFILE, useStudyStore } from "@/lib/store";
import type { ExamAttempt, ExamQuestion, ExamSprintSession } from "@/lib/types/domain";

let mockIsDemo = true;

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/components/AppShell", () => ({
  StudyHeader: () => null,
  useAppFeedback: () => ({ notify: vi.fn(), openSearch: vi.fn(), openGenerator: vi.fn() }),
}));
vi.mock("@/components/mascot/MascotProvider", () => ({
  useMascot: () => ({
    showCompanion: false,
    hydrated: true,
    setInlineVisible: vi.fn(),
    react: vi.fn(),
    addEnergy: vi.fn(),
    setMascotState: vi.fn(),
  }),
}));
vi.mock("@/components/billing/UpgradeProvider", () => ({
  useUpgrade: () => ({ openUpgrade: vi.fn(), closeUpgrade: vi.fn(), isOpen: false }),
}));
vi.mock("@/components/session/SessionProvider", () => ({
  useSession: () => ({
    status: "ready",
    me: null,
    isDemo: mockIsDemo,
    isPro: false,
    error: null,
    refresh: vi.fn(),
    setMe: vi.fn(),
    setUsage: vi.fn(),
  }),
}));
vi.mock("@/lib/api/client", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api/client")>();
  return {
    ...actual,
    api: {
      ...actual.api,
      questions: vi.fn().mockResolvedValue({ questions: [], total: 0, years: [] }),
      createSession: vi.fn(),
    },
  };
});

const SPRINT_ID = "4f0c3c1e-8a6b-4d2a-9c1e-2b3d4e5f6a7b";

const question: ExamQuestion = {
  id: "sc-2025-civil-01",
  spjiSubjectId: "civil",
  subject: "Civil Law",
  topic: "Sales",
  yearLevel: "Bar Review",
  mode: "SC_BAR",
  difficulty: "BAR_STANDARD",
  cutOffLabel: "",
  sourceType: "SC_BAR",
  sourceLabel: "2025 Bar · Civil Law · Q1",
  barYear: 2025,
  questionNumber: 1,
  factPattern: "Facts.",
  questionPrompt: "",
  controllingDoctrines: [],
  materialFacts: [],
  timeLimitSeconds: 600,
};

const sprint: ExamSprintSession = {
  id: SPRINT_ID,
  title: "SPJI Mini Mock Bar",
  kind: "MOCK_BAR_6",
  mode: "SC_BAR",
  questionIds: [question.id],
  questions: [question],
  totalTimeSeconds: 1800,
  remainingSeconds: 0,
  drafts: {},
  status: "SUBMITTED",
  createdAt: "2026-12-24T00:00:00.000Z",
};

const attempt: ExamAttempt = {
  id: "attempt-1",
  questionId: question.id,
  answer: "No. The sale is void.",
  scratchpad: "",
  highlights: [],
  timeSpentSeconds: 60,
  sprintId: SPRINT_ID,
  evaluation: { ...getFallbackEvaluation("No."), source: "ai", total_score: 9 },
  createdAt: "2026-12-24T00:00:00.000Z",
};

beforeEach(() => {
  stubWebStorage();
  vi.clearAllMocks();
  mockIsDemo = true;
  useStudyStore.setState({
    profile: { ...DEFAULT_PROFILE },
    attempts: [],
    customQuestions: [],
    sprints: [],
    packs: [],
    hasHydrated: true,
  });
});

afterEach(cleanup);

describe("C4 D2-03 booklet essays in the weighted average", () => {
  it("PASS: a newly graded booklet essay counts in the weighted average", () => {
    useStudyStore.getState().addSession(sprint);
    rememberQuestion(question);
    useStudyStore.getState().saveAttempt(attempt);
    render(<ProgressView />);
    expect(screen.getByText("90.0")).toBeInTheDocument();
    expect(screen.getByText(/20% of 100% Bar weight covered/)).toBeInTheDocument();
  });

  it("RED: a booklet essay saved before the fix is still left out of the weighted average", () => {
    // Demo data saved before rememberQuestion was fixed: the booklet holds the question,
    // customQuestions does not, and the dashboard/progress callers only pass customQuestions.
    useStudyStore.getState().addSession(sprint);
    useStudyStore.getState().saveAttempt(attempt);
    render(<ProgressView />);
    expect(screen.getByText("90.0")).toBeInTheDocument();
    expect(screen.getByText(/20% of 100% Bar weight covered/)).toBeInTheDocument();
  });
});
