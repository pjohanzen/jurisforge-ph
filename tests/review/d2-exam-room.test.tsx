/**
 * D2 client review. Each test passes on the code as it is and shows the defect.
 * Once a finding is fixed its test must fail; the line to flip is marked FIXED.
 */
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ExamRoom from "@/components/ExamRoom";
import { stubWebStorage } from "@/components/exam/ExamTestStorage";
import {
  getExamDraftKey,
  loadExamDraft,
  saveAuthResumeDraft,
  saveExamDraft,
} from "@/components/exam/draft-storage";
import { rememberQuestion } from "@/components/exam/ExamQuestionSource";
import { buildPracticeLabExamQuestion } from "@/components/study/study-helpers";
import { api } from "@/lib/api/client";
import type { GradeRequest } from "@/lib/contracts/api";
import { getFallbackEvaluation } from "@/lib/exam-utils";
import { computeSpjiGwa, useStudyStore } from "@/lib/store";
import type { ExamAttempt, ExamQuestion, ExamSprintSession, StudyPack } from "@/lib/types/domain";

const push = vi.fn();

vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("@/components/AppShell", () => ({ useAppFeedback: () => ({ notify: vi.fn() }) }));
vi.mock("@/components/ThemeProvider", () => ({
  ThemeToggle: () => null,
  ThemeCycleButton: () => null,
}));
vi.mock("@/components/billing/UpgradeProvider", () => ({
  useUpgrade: () => ({ openUpgrade: vi.fn() }),
}));
vi.mock("@/components/session/SessionProvider", () => ({
  useSession: () => ({ status: "ready", error: null, refresh: vi.fn(), setUsage: vi.fn() }),
}));
vi.mock("@/lib/api/client", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api/client")>();
  return { ...actual, api: { question: vi.fn(), questions: vi.fn(), grade: vi.fn(), me: vi.fn() } };
});

const QUESTION_ID = "civil-001";

const stored = (userId: string | null, id: string) =>
  JSON.parse(window.localStorage.getItem(getExamDraftKey(userId, id)) ?? "null");

function type(node: HTMLElement, text: string) {
  node.textContent = text;
  fireEvent.input(node);
}

function attemptFor(questionId: string, score: number, patch: Partial<ExamAttempt> = {}): ExamAttempt {
  return {
    id: crypto.randomUUID(),
    questionId,
    answer: "No. The sale is void.",
    scratchpad: "",
    highlights: [],
    timeSpentSeconds: 60,
    evaluation: { ...getFallbackEvaluation("No."), source: "ai", total_score: score },
    createdAt: "2026-12-24T00:00:00.000Z",
    ...patch,
  };
}

/** What src/lib/ai/study-pack.ts returns for any AI pack: ids restart at plq-1 each time. */
function pack(id: string, subject: string, spjiSubjectId: StudyPack["spjiSubjectId"], facts: string): StudyPack {
  return {
    id,
    createdAt: "2026-12-24T00:00:00.000Z",
    subject,
    spjiSubjectId,
    coverage: subject,
    source: "ai",
    doctrines: [],
    flashcards: [],
    practiceQuestions: [
      {
        id: "plq-1",
        topic: `${subject} topic`,
        prompt: `${facts} Is the claim valid?`,
        keyIssues: ["Issue"],
        suggestedAlacSummary: `Outline for ${subject}.`,
      },
    ],
    progress: { masteredDoctrineIds: [], completedQuestionIds: [] },
  } as unknown as StudyPack;
}

beforeEach(async () => {
  stubWebStorage();
  vi.clearAllMocks();
  vi.mocked(api.me).mockResolvedValue({ mode: "live", user: null } as never);
  window.matchMedia = vi.fn().mockReturnValue({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  });
  await useStudyStore.getState().switchUser(null);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("D2-01 two tabs on one essay", () => {
  it("an idle older tab erases what the newer tab wrote, with nobody typing in it", () => {
    vi.useFakeTimers();
    render(<ExamRoom sessionId={QUESTION_ID} />); // tab A, left open and never typed in
    const tabB = render(<ExamRoom sessionId={QUESTION_ID} />);
    const editorB = tabB.container.querySelector<HTMLElement>('[role="textbox"][aria-label="Your answer"]')!;
    type(editorB, "No. Forty minutes of careful writing.");
    tabB.unmount(); // student closes tab B; the text is on the device
    expect(stored(null, QUESTION_ID).answer).toBe("No. Forty minutes of careful writing.");

    // One second at a time, so the room renders every tick as it does in a browser.
    for (let i = 0; i < 6; i += 1) act(() => void vi.advanceTimersByTime(1_000));

    // FIXED: the answer is still there.
    expect(stored(null, QUESTION_ID).answer).toBe("No. Forty minutes of careful writing.");
  });
});

describe("D2-02 practice questions from different packs share one id", () => {
  const packA = pack("a", "Obligations and Contracts", "civil", "Ana sold a car to Ben.");
  const packB = pack("b", "Special Penal Laws", "criminal", "Police found sachets on Carlo.");
  const questionA = buildPracticeLabExamQuestion(packA, packA.practiceQuestions[0]);
  const questionB = buildPracticeLabExamQuestion(packB, packB.practiceQuestions[0]);

  it("shows pack A's answer under pack B's problem and sends it to be graded there", async () => {
    vi.mocked(api.grade).mockImplementation(() => new Promise(() => {}));
    useStudyStore.getState().addCustomQuestion(questionA);
    const first = render(<ExamRoom sessionId={questionA.id} />);
    type(screen.getByRole("textbox", { name: "Your answer" }), "No. The sale to Ben is void.");
    first.unmount();

    useStudyStore.getState().addCustomQuestion(questionB); // "Answer in Exam Room" on pack B
    render(<ExamRoom sessionId={questionB.id} />);
    const editorB = screen.getByRole("textbox", { name: "Your answer" });
    // FIXED: the editor is empty, so pack A's answer does not appear under pack B.
    expect(editorB).not.toHaveTextContent("No. The sale to Ben is void.");
    expect(editorB.textContent).toBe("");
    type(editorB, "No. The search was void.");

    fireEvent.click(screen.getByRole("button", { name: "Submit" }));
    fireEvent.click(await screen.findByRole("button", { name: "Submit answer" }));
    await waitFor(() => expect(api.grade).toHaveBeenCalled());
    const sent = vi.mocked(api.grade).mock.calls[0][0] as GradeRequest;
    expect(sent.answer).toBe("No. The search was void.");
    expect(sent.question?.factPattern).toContain("Carlo");
  });

  it("moves an essay already graded for pack A to pack B's facts and subject", () => {
    const store = useStudyStore.getState();
    store.addCustomQuestion(questionA);
    store.saveAttempt(attemptFor(questionA.id, 8));
    const before = computeSpjiGwa(useStudyStore.getState().attempts, useStudyStore.getState().customQuestions);
    expect(before.subjects.find((s) => s.id === "civil")?.attemptsCount).toBe(1);

    store.addCustomQuestion(questionB);

    const after = computeSpjiGwa(useStudyStore.getState().attempts, useStudyStore.getState().customQuestions);
    // FIXED: civil stays 1 and criminal stays 0.
    expect(after.subjects.find((s) => s.id === "civil")?.attemptsCount).toBe(1);
    expect(after.subjects.find((s) => s.id === "criminal")?.attemptsCount).toBe(0);
    expect(useStudyStore.getState().resolveQuestion(questionA.id)?.factPattern).toContain("Ana sold");
  });

  it("a page reload swaps pack B's open problem back to pack A's", () => {
    const store = useStudyStore.getState();
    store.addCustomQuestion(questionB); // open now, not graded yet
    store.hydrateFromServer({
      attempts: [attemptFor(questionA.id, 8)],
      questions: [questionA], // the snapshot saved with the graded pack A essay
      packs: [packA, packB],
      sessions: [],
    } as never);
    // FIXED: pack B's question is still what its id opens.
    expect(useStudyStore.getState().resolveQuestion(questionB.id)?.factPattern).toContain("Carlo");
  });
});

describe("D2-03 sprint essays are missing from the weighted average", () => {
  it("counts nothing for a graded booklet question that lives only in the booklet", () => {
    const question: ExamQuestion = {
      ...buildPracticeLabExamQuestion(pack("c", "Civil Law", "civil", "Facts."), {
        id: "x",
        topic: "t",
        prompt: "Facts. Valid?",
        keyIssues: [],
        suggestedAlacSummary: "",
      } as never),
      id: "sc-2025-q3",
      sourceType: "SC_BAR",
    };
    const store = useStudyStore.getState();
    store.addSession({
      id: "s1",
      title: "SPJI Mini Mock Bar",
      kind: "MOCK_BAR_6",
      mode: "SC_BAR",
      questionIds: [question.id],
      questions: [question],
      totalTimeSeconds: 60,
      remainingSeconds: 0,
      drafts: {},
      status: "SUBMITTED",
      createdAt: "2026-12-24T00:00:00.000Z",
    } as ExamSprintSession);
    rememberQuestion(question); // what the sprint room does before saveAttempt
    store.saveAttempt(attemptFor(question.id, 9, { sprintId: "s1" }));

    const { attempts, customQuestions } = useStudyStore.getState();
    const gwa = computeSpjiGwa(attempts, customQuestions); // the Dashboard and Progress call
    // FIXED: coveredWeight 20 and projectedGwa 90.
    expect(gwa.coveredWeight).toBe(20);
    expect(gwa.projectedGwa).toBe(90);
  });
});

describe("D2-05 an expired sign-in hands the essay to the next account", () => {
  it("adopts student A's writing into student B's account", () => {
    saveExamDraft("student-a", QUESTION_ID, { answer: "A's private essay", scratchpad: "", highlights: [] });
    saveAuthResumeDraft("student-a", QUESTION_ID, { answer: "A's private essay", scratchpad: "", highlights: [] });

    const seenByB = loadExamDraft("student-b", QUESTION_ID);

    // FIXED: null, and nothing stored under student-b.
    expect(seenByB).toBeNull();
    expect(window.localStorage.getItem(getExamDraftKey("student-b", QUESTION_ID))).toBeNull();
  });
});

describe("D2-10 banned product name", () => {
  it("shows the word Examplify under the editor", () => {
    render(<ExamRoom sessionId={QUESTION_ID} />);
    // FIXED: queryByText returns null.
    expect(screen.queryByText(/Examplify mode/)).toBeNull();
    expect(screen.getByText(/Spellcheck off/)).toBeInTheDocument();
  });
});
