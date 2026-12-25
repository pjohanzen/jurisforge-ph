/**
 * C4 adversarial review: single-essay drafts (D2-01, D2-05, D2-13 and storage failures).
 * RED tests reproduce a defect; PASS tests prove a fix that holds.
 */
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ExamRoom from "@/components/ExamRoom";
import { stubWebStorage } from "@/components/exam/ExamTestStorage";
import {
  getExamDraftKey,
  loadExamDraft,
  saveAuthResumeDraft,
  saveExamDraft,
} from "@/components/exam/draft-storage";
import { buildPracticeLabExamQuestion } from "@/components/study/study-helpers";
import { api } from "@/lib/api/client";
import type { GradeRequest } from "@/lib/contracts/api";
import { getFallbackEvaluation } from "@/lib/exam-utils";
import { useStudyStore } from "@/lib/store";
import type { ExamQuestion, StudyPack } from "@/lib/types/domain";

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

const editorIn = (container: HTMLElement) =>
  within(container).getByRole("textbox", { name: "Your answer" });

function typeIn(container: HTMLElement, text: string) {
  const node = editorIn(container);
  node.textContent = text;
  fireEvent.input(node);
}

const stored = (userId: string | null, id = QUESTION_ID) =>
  JSON.parse(window.localStorage.getItem(getExamDraftKey(userId, id)) ?? "null");

function graded(body: GradeRequest) {
  return {
    attempt: {
      id: body.attemptId,
      questionId: body.questionId,
      answer: body.answer,
      scratchpad: "",
      highlights: [],
      timeSpentSeconds: body.timeSpentSeconds,
      evaluation: getFallbackEvaluation(body.answer),
      createdAt: new Date().toISOString(),
    },
    usage: { meters: {} as never, resetAt: new Date().toISOString() },
  };
}

function legacyPack(): StudyPack {
  return {
    id: "11111111-1111-4111-8111-111111111111",
    createdAt: "2026-12-24T00:00:00.000Z",
    subject: "Civil Law",
    spjiSubjectId: "civil",
    coverage: "Obligations",
    source: "ai",
    doctrines: [],
    flashcards: [],
    practiceQuestions: [
      {
        id: "plq-1",
        topic: "Sales",
        prompt: "Ana sold a car to Ben. Is the sale valid?",
        keyIssues: ["Issue"],
        suggestedAlacSummary: "Outline.",
      },
    ],
    progress: { masteredDoctrineIds: [], completedQuestionIds: [] },
  } as unknown as StudyPack;
}

beforeEach(async () => {
  stubWebStorage();
  vi.clearAllMocks();
  vi.mocked(api.me).mockResolvedValue({ mode: "live", user: { id: "student-b" } } as never);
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

describe("C4 legacy Practice Lab ids", () => {
  it("RED: an unfinished plq-N draft is not adopted under the new pack-qualified question id", async () => {
    const pack = legacyPack();
    const question: ExamQuestion = buildPracticeLabExamQuestion(pack, pack.practiceQuestions[0]);
    expect(question.id).toBe(`${pack.id}-plq-1`);
    await useStudyStore.getState().switchUser("student-a");
    const store = useStudyStore.getState();
    store.savePack(pack);
    store.addCustomQuestion(question);
    saveExamDraft("student-a", "plq-1", {
      answer: "Legacy practice answer that must follow the question",
      scratchpad: "",
      highlights: [],
    });

    const { container } = render(<ExamRoom sessionId={question.id} />);

    expect(editorIn(container)).toHaveTextContent("Legacy practice answer that must follow the question");
    expect(stored("student-a", question.id)?.answer).toBe(
      "Legacy practice answer that must follow the question"
    );
  });

  it("PASS: with two legacy packs holding plq-1 the old ambiguous draft is not given to either", async () => {
    const packA = legacyPack();
    const packB = { ...legacyPack(), id: "22222222-2222-4222-8222-222222222222" };
    const qA = buildPracticeLabExamQuestion(packA, packA.practiceQuestions[0]);
    const qB = buildPracticeLabExamQuestion(packB, packB.practiceQuestions[0]);
    await useStudyStore.getState().switchUser("student-a");
    const store = useStudyStore.getState();
    store.savePack(packA);
    store.savePack(packB);
    store.addCustomQuestion(qA);
    store.addCustomQuestion(qB);
    saveExamDraft("student-a", "plq-1", {
      answer: "Ambiguous old answer",
      scratchpad: "",
      highlights: [],
    });

    const first = render(<ExamRoom sessionId={qA.id} />);
    expect(editorIn(first.container)).toHaveTextContent("");
    first.unmount();
    const second = render(<ExamRoom sessionId={qB.id} />);
    expect(editorIn(second.container)).toHaveTextContent("");
    expect(loadExamDraft("student-a", "plq-1")?.answer).toBe("Ambiguous old answer");
  });
});

describe("C4 account check before sending an essay", () => {
  it("RED: a local tab submits an essay even when the browser is now signed in as another account", async () => {
    // The tab believes it is local/signed-out, but /api/me now answers as student-b.
    vi.mocked(api.grade).mockImplementation(async (body) => graded(body));
    await useStudyStore.getState().switchUser(null);
    const { container } = render(<ExamRoom sessionId={QUESTION_ID} />);
    typeIn(container, "Essay written before the account switch");
    fireEvent.click(within(container).getByRole("button", { name: "Submit" }));
    fireEvent.click(await screen.findByRole("button", { name: "Submit answer" }));
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(api.grade).not.toHaveBeenCalled();
  });

  it("PASS: a signed-in tab refuses to send when /api/me returns another user", async () => {
    await useStudyStore.getState().switchUser("student-a");
    vi.mocked(api.me).mockResolvedValue({ mode: "live", user: { id: "student-b" } } as never);
    const { container } = render(<ExamRoom sessionId={QUESTION_ID} />);
    typeIn(container, "Student A's essay");
    fireEvent.click(within(container).getByRole("button", { name: "Submit" }));
    fireEvent.click(await screen.findByRole("button", { name: "Submit answer" }));
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(api.grade).not.toHaveBeenCalled();
  });
});

describe("C4 expired sign-in resume handoff", () => {
  it("PASS: the same student's resume draft is adopted and the copy is cleared", () => {
    saveAuthResumeDraft("student-a", QUESTION_ID, {
      answer: "Student A's resumed essay",
      scratchpad: "",
      highlights: [],
    });
    expect(loadExamDraft("student-a", QUESTION_ID)?.answer).toBe("Student A's resumed essay");
    expect(window.sessionStorage.getItem(`jurisforge-draft-resume:${QUESTION_ID}`)).toBeNull();
  });

  it("PASS: switching the store to another account remounts the room without A's text", async () => {
    await useStudyStore.getState().switchUser("student-a");
    saveExamDraft("student-a", QUESTION_ID, {
      answer: "Student A's private essay",
      scratchpad: "",
      highlights: [],
    });
    const { container } = render(<ExamRoom sessionId={QUESTION_ID} />);
    expect(editorIn(container)).toHaveTextContent("Student A's private essay");

    await act(() => useStudyStore.getState().switchUser("student-b"));

    expect(editorIn(container)).not.toHaveTextContent("Student A's private essay");
    expect(stored("student-a", QUESTION_ID).answer).toBe("Student A's private essay");
    expect(window.localStorage.getItem(getExamDraftKey("student-b", QUESTION_ID))).toBeNull();
  });
});

describe("C4 two tabs on one essay", () => {
  it("PASS: both conflicting answers are kept and the other version can be read", () => {
    const tabA = render(<ExamRoom sessionId={QUESTION_ID} />);
    const tabB = render(<ExamRoom sessionId={QUESTION_ID} />);
    typeIn(tabA.container, "First tab's careful answer.");
    typeIn(tabB.container, "Second tab's careful answer.");

    const noticeB = within(tabB.container).getByRole("button", { name: "See the other version" });
    fireEvent.click(noticeB);
    expect(within(tabB.container).getByText("First tab's careful answer.")).toBeInTheDocument();
    expect(stored(null, QUESTION_ID).answer).toBe("Second tab's careful answer.");
  });

  it("PASS: a newer answer from another tab reaches the idle tab and the old one is recoverable", () => {
    const tabA = render(<ExamRoom sessionId={QUESTION_ID} />);
    const tabB = render(<ExamRoom sessionId={QUESTION_ID} />);
    typeIn(tabA.container, "First tab's careful answer.");
    typeIn(tabB.container, "Second tab's careful answer.");

    const key = getExamDraftKey(null, QUESTION_ID);
    act(() => {
      window.dispatchEvent(new StorageEvent("storage", { key }));
      window.dispatchEvent(new StorageEvent("storage", { key: `${key}:versions` }));
    });

    expect(editorIn(tabA.container)).toHaveTextContent("Second tab's careful answer.");
    const noticeA = within(tabA.container).getByRole("button", { name: "See the other version" });
    fireEvent.click(noticeA);
    expect(within(tabA.container).getByText("First tab's careful answer.")).toBeInTheDocument();
  });
});

describe("C4 older single-essay draft formats", () => {
  it("PASS: a draft without updatedAt or remainingSeconds still loads", () => {
    window.localStorage.setItem(
      getExamDraftKey(null, QUESTION_ID),
      JSON.stringify({ answer: "Old format answer", scratchpad: "Old notes", highlights: [] })
    );
    const { container } = render(<ExamRoom sessionId={QUESTION_ID} />);
    expect(editorIn(container)).toHaveTextContent("Old format answer");
    typeIn(container, "Old format answer, continued");
    expect(stored(null, QUESTION_ID).answer).toBe("Old format answer, continued");
  });

  it("PASS: a legacy jurisforge:{id} draft is migrated for a signed-out visitor", () => {
    window.localStorage.setItem(
      "jurisforge:civil-001",
      JSON.stringify({ answer: "Very old draft", scratchpad: "", highlights: [] })
    );
    const { container } = render(<ExamRoom sessionId={QUESTION_ID} />);
    expect(editorIn(container)).toHaveTextContent("Very old draft");
    expect(window.localStorage.getItem("jurisforge:civil-001")).toBeNull();
  });

  it("RED: a legacy jurisforge:{id} draft is ignored for a signed-in student", async () => {
    await useStudyStore.getState().switchUser("student-a");
    window.localStorage.setItem(
      "jurisforge:civil-001",
      JSON.stringify({ answer: "Very old signed-in draft", scratchpad: "", highlights: [] })
    );
    const { container } = render(<ExamRoom sessionId={QUESTION_ID} />);
    expect(editorIn(container)).toHaveTextContent("Very old signed-in draft");
  });
});

describe("C4 full device storage while typing", () => {
  it("PASS: warns, keeps the text in the editor, and saves the whole answer once space is free", () => {
    const spy = vi.spyOn(window.localStorage, "setItem");
    spy.mockImplementation(() => {
      throw new DOMException("Quota exceeded", "QuotaExceededError");
    });
    const { container } = render(<ExamRoom sessionId={QUESTION_ID} />);
    typeIn(container, "Answer written on a full device");
    expect(editorIn(container)).toHaveTextContent("Answer written on a full device");
    expect(screen.getByText("Your draft could not be saved on this device")).toBeInTheDocument();

    spy.mockRestore();
    typeIn(container, "Answer written on a full device, and more");
    expect(stored(null, QUESTION_ID).answer).toBe(
      "Answer written on a full device, and more"
    );
    expect(screen.queryByText("Your draft could not be saved on this device")).toBeNull();
  });
});
