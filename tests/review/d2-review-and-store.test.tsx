/**
 * D2 client review. Each test passes on the code as it is and shows the defect.
 * Once a finding is fixed its test must fail; the line to flip is marked FIXED.
 */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ReviewView from "@/components/ReviewView";
import { stubWebStorage } from "@/components/exam/ExamTestStorage";
import { ALL_LAW_SUBJECTS, inferSubjectBucket } from "@/components/study/practice-lab-data";
import { buildPracticeLabExamQuestion } from "@/components/study/study-helpers";
import { resolveSubjectInput } from "@/lib/ai/study-pack-local";
import { getFallbackEvaluation } from "@/lib/exam-utils";
import { clearStudyDataOnSignOut, useStudyStore } from "@/lib/store";
import type { ExamAttempt, StudyPack } from "@/lib/types/domain";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/components/AppShell", () => ({ useAppFeedback: () => ({ notify: vi.fn() }) }));
vi.mock("@/components/ThemeProvider", () => ({
  ThemeToggle: () => null,
  ThemeCycleButton: () => null,
}));
vi.mock("@/components/billing/UpgradeProvider", () => ({
  useUpgrade: () => ({ openUpgrade: vi.fn() }),
}));
vi.mock("@/components/session/SessionProvider", () => ({
  useSession: () => ({
    status: "ready",
    me: { mode: "live", user: { id: "u" } },
    error: null,
    refresh: vi.fn(),
    setUsage: vi.fn(),
  }),
}));
vi.mock("@/lib/api/client", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api/client")>();
  return { ...actual, api: { question: vi.fn(), questions: vi.fn(), grade: vi.fn(), library: vi.fn() } };
});

const PACK = {
  id: "pack-1",
  createdAt: "2026-12-24T00:00:00.000Z",
  subject: "Property",
  spjiSubjectId: "civil",
  coverage: "Property",
  source: "ai",
  doctrines: [],
  flashcards: [],
  practiceQuestions: [
    {
      id: "plq-1",
      topic: "Builder in good faith",
      prompt: "Ana built on Ben's land. Is she entitled to be paid?",
      keyIssues: ["Good faith"],
      suggestedAlacSummary: "AI outline text for this problem.",
    },
  ],
  progress: { masteredDoctrineIds: [], completedQuestionIds: [] },
} as unknown as StudyPack;

const attempt = (id: string, questionId: string): ExamAttempt => ({
  id,
  questionId,
  answer: "Yes. She built in good faith.",
  scratchpad: "",
  highlights: [],
  timeSpentSeconds: 60,
  evaluation: { ...getFallbackEvaluation("Yes."), source: "ai" },
  createdAt: "2026-12-24T00:00:00.000Z",
});

beforeEach(async () => {
  stubWebStorage();
  vi.clearAllMocks();
  await useStudyStore.getState().switchUser(null);
});

afterEach(cleanup);

describe("D2-06 AI outline shown as the suggested answer", () => {
  it("drops the AI label that Practice Lab puts on the same text", () => {
    const question = buildPracticeLabExamQuestion(PACK, PACK.practiceQuestions[0]);
    const store = useStudyStore.getState();
    store.addCustomQuestion(question);
    store.saveAttempt(attempt("6b0f2f0a-6a55-4c55-9f0e-2b7f1f9f2a11", question.id));
    render(<ReviewView attemptId="6b0f2f0a-6a55-4c55-9f0e-2b7f1f9f2a11" />);
    fireEvent.click(screen.getByRole("button", { name: "AI study answer" }));
    expect(screen.getAllByText(/AI outline text for this problem/).length).toBeGreaterThan(0);
    // FIXED: the "AI study answer. Not an official Supreme Court answer." line is present.
    expect(
      screen.getByText("AI study answer. Not an official Supreme Court answer.")
    ).toBeInTheDocument();
  });

  it("labels a bundled original practice problem's study answer as not official", () => {
    const store = useStudyStore.getState();
    const question = store.resolveQuestion("civil-001")!;
    store.saveAttempt(attempt("7a6f2f0a-6a55-4c55-9f0e-2b7f1f9f2a11", question.id));
    render(<ReviewView attemptId="7a6f2f0a-6a55-4c55-9f0e-2b7f1f9f2a11" />);
    fireEvent.click(screen.getByRole("button", { name: "Suggested answer" }));
    expect(
      screen.getByText(
        "Study answer written for this practice problem. Not an official Supreme Court answer."
      )
    ).toBeInTheDocument();
  });
});

describe("D2-07 Practice Lab files subjects under the wrong Bar subject", () => {
  it("lists every subject the app itself offers and where it lands", () => {
    // Criminal Procedure is offered under "Remedial Law and Legal Ethics" (25%).
    // FIXED: both are "remedial-ethics".
    expect(ALL_LAW_SUBJECTS).toContain("Criminal Procedure");
    expect(resolveSubjectInput("Criminal Procedure").spjiSubjectId).toBe("remedial-ethics");
    expect(inferSubjectBucket("Criminal Procedure")).toBe("remedial-ethics");
    // Typed by hand: "ip" matches inside ordinary words.
    expect(resolveSubjectInput("Partnership and Agency").spjiSubjectId).not.toBe("commercial-tax");
    expect(resolveSubjectInput("Citizenship").spjiSubjectId).not.toBe("commercial-tax");
  });
});

describe("D2-12 a late account download removes newer work from the screen", () => {
  it("drops an essay graded while /api/me/library was still loading", async () => {
    const store = useStudyStore.getState();
    await store.switchUser("student-a");
    store.saveAttempt(attempt("new", "civil-001")); // graded after the download began
    store.hydrateFromServer({ attempts: [], questions: [], packs: [], sessions: [] } as never);
    // FIXED: the essay is still listed.
    expect(useStudyStore.getState().attempts).toHaveLength(1);
    expect(useStudyStore.getState().attempts[0].id).toBe("new");
  });

  it("keeps a local booklet and prefers the server copy of the same essay", async () => {
    const store = useStudyStore.getState();
    await store.switchUser("student-a");
    store.saveAttempt({ ...attempt("same", "civil-001"), answer: "Local answer" });
    store.addSession({
      id: "local-sprint",
      title: "Local booklet",
      kind: "SPRINT_3",
      mode: "SC_BAR",
      questionIds: [],
      remainingSeconds: 600,
      totalTimeSeconds: 1800,
      drafts: {},
      status: "IN_PROGRESS",
      createdAt: "2026-12-24T00:00:00.000Z",
    });
    store.hydrateFromServer({
      attempts: [{ ...attempt("same", "civil-001"), answer: "Server answer" }],
      questions: [],
      packs: [],
      sessions: [],
    } as never);

    const state = useStudyStore.getState();
    expect(state.attempts).toHaveLength(1);
    expect(state.attempts[0].answer).toBe("Server answer");
    expect(state.sprints.map((sprint) => sprint.id)).toEqual(["local-sprint"]);
  });
});

describe("D2-08 account data after sign-out", () => {
  it("leaves every essay readable under the old key when the store moves to nobody", async () => {
    const store = useStudyStore.getState();
    await store.switchUser("student-a");
    store.saveAttempt(attempt("a1", "civil-001"));
    window.localStorage.setItem(
      "jurisforge-draft:student-a:civil-001",
      JSON.stringify({ answer: "Unfinished draft", scratchpad: "", highlights: [] })
    );
    await store.switchUser(null); // all the client ever does after a sign-out
    // FIXED: the cached account copy is gone, while unfinished drafts stay.
    expect(window.localStorage.getItem("jurisforge-study-v4:student-a")).toBeNull();
    expect(
      window.localStorage.getItem("jurisforge-draft:student-a:civil-001")
    ).not.toBeNull();
  });

  it("clears the active account cache from the sign-out form helper", async () => {
    const store = useStudyStore.getState();
    await store.switchUser("student-b");
    store.saveAttempt(attempt("b1", "civil-001"));
    clearStudyDataOnSignOut();
    expect(window.localStorage.getItem("jurisforge-study-v4:student-b")).toBeNull();
  });
});
