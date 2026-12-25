import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import SprintReviewView from "@/components/SprintReviewView";
import { stubWebStorage } from "@/components/exam/ExamTestStorage";
import { getExamDraftKey } from "@/components/exam/draft-storage";
import { api } from "@/lib/api/client";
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

describe("SprintReviewView", () => {
  it("shows a not-found state with one h1 for an unknown booklet", () => {
    const { container } = render(<SprintReviewView sprintId="missing" />);
    expect(
      screen.getByRole("heading", { level: 1, name: "We could not find that booklet" })
    ).toBeInTheDocument();
    expect(container.querySelectorAll("h1")).toHaveLength(1);
  });

  it("prompts to resume when the booklet is not submitted", () => {
    useStudyStore.getState().addSession(makeSprint({ status: "IN_PROGRESS", remainingSeconds: 90 }));
    const { container } = render(<SprintReviewView sprintId={SPRINT_ID} />);
    expect(container.querySelectorAll("h1")).toHaveLength(1);
    expect(screen.getByText("01:30")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Resume booklet/ })).toHaveAttribute(
      "href",
      `/sprint/${SPRINT_ID}`
    );
  });

  it("excludes ungraded items, counts graded blank as 0, and shows demo banner", () => {
    const sprint = makeSprint();
    const [q1, q2, q3] = sprint.questions!;
    const a1 = makeAttempt(q1, 9, "Yes. Detailed political law answer.", "local_check");
    const a2 = makeAttempt(q2, 0, "", "ai");
    // q3 is ungraded with text
    sprint.drafts = {
      [q1.id]: { questionId: q1.id, answer: a1.answer, scratchpad: "", highlights: [], flagged: false, attemptId: a1.id },
      [q2.id]: { questionId: q2.id, answer: "", scratchpad: "", highlights: [], flagged: false, attemptId: a2.id },
      [q3.id]: { questionId: q3.id, answer: "Civil law draft kept ungraded.", scratchpad: "", highlights: [], flagged: true },
    };
    sprint.report = computeSessionReport([
      { questionId: q1.id, spjiSubjectId: q1.spjiSubjectId, attemptId: a1.id, scoreOutOfTen: 9 },
      { questionId: q2.id, spjiSubjectId: q2.spjiSubjectId, attemptId: a2.id, scoreOutOfTen: 0 },
      { questionId: q3.id, spjiSubjectId: q3.spjiSubjectId, scoreOutOfTen: null },
    ]);
    useStudyStore.getState().saveAttempt(a1);
    useStudyStore.getState().saveAttempt(a2);
    useStudyStore.getState().addSession(sprint);

    const { container } = render(<SprintReviewView sprintId={SPRINT_ID} />);
    expect(container.querySelectorAll("h1")).toHaveLength(1);
    expect(screen.getByText(/Demo check only/)).toBeInTheDocument();
    expect(screen.getByText(/1 of 3 answers was not graded/)).toBeInTheDocument();
    // political 90 at 15, commercial-tax 0 at 20 => 1350 / 35 = 38.6%
    expect(screen.getByText("38.6")).toBeInTheDocument();
    expect(screen.getByText(/Covers 35 of 100 weight points/)).toBeInTheDocument();
    expect(screen.getByText("Blank answer")).toBeInTheDocument();
    expect(screen.getByText("Not graded")).toBeInTheDocument();
    expect(screen.getByText("2 of 3 answers graded")).toBeInTheDocument();
  });

  it("shows Not graded instead of 0% when nothing is graded", () => {
    const sprint = makeSprint({
      report: computeSessionReport([
        { questionId: "sc-2025-q1", spjiSubjectId: "political" },
        { questionId: "sc-2025-q2", spjiSubjectId: "commercial-tax" },
        { questionId: "sc-2025-q3", spjiSubjectId: "civil" },
      ]),
    });
    useStudyStore.getState().addSession(sprint);

    render(<SprintReviewView sprintId={SPRINT_ID} />);
    expect(screen.queryByText(/0\.0%/)).toBeNull();
    expect(screen.getByText(/0 of 3 answers graded/)).toBeInTheDocument();
    expect(screen.getAllByText("Not graded").length).toBeGreaterThanOrEqual(2);
  });

  it("gives phone header links accessible names and 44px targets", () => {
    useStudyStore.getState().addSession(makeSprint());
    render(<SprintReviewView sprintId={SPRINT_ID} />);

    for (const name of ["Dashboard", "Subjects", "History"]) {
      const link = screen.getByRole("link", { name });
      expect(link.className).toContain("min-h-[44px]");
      expect(link.className).toContain("min-w-[44px]");
    }
  });

  it("never shows student A's unsent draft after switching to student B", async () => {
    h.isDemo = false;
    const sprint = makeSprint({
      report: computeSessionReport([
        { questionId: "sc-2025-q1", spjiSubjectId: "political" },
        { questionId: "sc-2025-q2", spjiSubjectId: "commercial-tax" },
        { questionId: "sc-2025-q3", spjiSubjectId: "civil" },
      ]),
    });
    await useStudyStore.getState().switchUser("user-a");
    useStudyStore.getState().addSession(sprint);
    window.localStorage.setItem(
      getExamDraftKey("user-a", SPRINT_ID),
      JSON.stringify({
        drafts: {
          "sc-2025-q1": {
            questionId: "sc-2025-q1",
            answer: "Student A private unsent text",
            scratchpad: "",
            highlights: [],
            flagged: false,
          },
        },
        remainingSeconds: 600,
        unsynced: ["sc-2025-q1"],
      })
    );
    vi.mocked(api.library).mockResolvedValue({
      attempts: [],
      questions: [],
      packs: [],
      sessions: [sprint],
      nextCursor: null,
    });

    render(<SprintReviewView sprintId={SPRINT_ID} />);
    expect(screen.getByText("Student A private unsent text")).toBeInTheDocument();

    await act(() => useStudyStore.getState().switchUser("user-b"));
    await screen.findByRole("heading", { level: 1, name: sprint.title });
    expect(document.body.textContent).not.toContain("Student A private unsent text");
  });
});
