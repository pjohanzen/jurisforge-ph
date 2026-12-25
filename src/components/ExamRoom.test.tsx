import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ExamRoom from "@/components/ExamRoom";
import { stubWebStorage } from "@/components/exam/ExamTestStorage";
import { getExamDraftKey } from "@/components/exam/draft-storage";
import { ApiError, api } from "@/lib/api/client";
import type { GradeRequest } from "@/lib/contracts/api";
import { getFallbackEvaluation } from "@/lib/exam-utils";
import { useStudyStore } from "@/lib/store";
import type { ExamQuestion } from "@/lib/types/domain";

const push = vi.fn();
const openUpgrade = vi.fn();
const setUsage = vi.fn();

vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("@/components/AppShell", () => ({
  useAppFeedback: () => ({ notify: vi.fn() }),
}));
vi.mock("@/components/ThemeProvider", () => ({
  ThemeToggle: () => null,
  ThemeCycleButton: () => null,
}));
vi.mock("@/components/billing/UpgradeProvider", () => ({
  useUpgrade: () => ({ openUpgrade }),
}));
vi.mock("@/components/session/SessionProvider", () => ({
  useSession: () => ({ status: "ready", error: null, refresh: vi.fn(), setUsage }),
}));
vi.mock("@/lib/api/client", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api/client")>();
  return {
    ...actual,
    api: { question: vi.fn(), questions: vi.fn(), grade: vi.fn(), me: vi.fn() },
  };
});

const QUESTION_ID = "civil-001";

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

function apiError(code: ApiError["code"], retryable: boolean) {
  return new ApiError({ code, message: `Failed: ${code}`, status: 500, retryable });
}

const editor = () => screen.getByRole("textbox", { name: "Your answer" });

function type(text: string) {
  const node = editor();
  node.textContent = text;
  fireEvent.input(node);
}

async function submit() {
  fireEvent.click(screen.getByRole("button", { name: "Submit" }));
  fireEvent.click(await screen.findByRole("button", { name: "Submit answer" }));
}

const storedDraft = (userId: string | null = null, id = QUESTION_ID) =>
  JSON.parse(window.localStorage.getItem(getExamDraftKey(userId, id)) ?? "null");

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

afterEach(cleanup);

describe("ExamRoom drafts", () => {
  it("restores the answer and the remaining time after a refresh", () => {
    const first = render(<ExamRoom sessionId={QUESTION_ID} />);
    type("No. My reasons follow.");
    first.unmount();
    const draft = storedDraft();
    window.localStorage.setItem(
      getExamDraftKey(null, QUESTION_ID),
      JSON.stringify({ ...draft, remainingSeconds: 125 })
    );

    render(<ExamRoom sessionId={QUESTION_ID} />);

    expect(editor()).toHaveTextContent("No. My reasons follow.");
    expect(screen.getByText("02:05")).toBeInTheDocument();
  });

  it("waits for hydration, then reads the signed-in student's draft", async () => {
    window.localStorage.setItem(
      getExamDraftKey("user-a", QUESTION_ID),
      JSON.stringify({ answer: "Signed-in draft", scratchpad: "", highlights: [] })
    );
    useStudyStore.setState({ hasHydrated: false });
    render(<ExamRoom sessionId={QUESTION_ID} />);
    expect(screen.queryByRole("textbox", { name: "Your answer" })).toBeNull();

    await act(() => useStudyStore.getState().switchUser("user-a"));

    expect(editor()).toHaveTextContent("Signed-in draft");
  });

  it("counts down from a deadline, so a throttled tab gains no time", () => {
    vi.useFakeTimers();
    try {
      render(<ExamRoom sessionId={QUESTION_ID} />);
      // The clock jumps a minute while the interval fires only once.
      vi.setSystemTime(Date.now() + 60_000);
      act(() => void vi.advanceTimersByTime(1000));
      expect(screen.getByText(/^10:5\d$/)).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("ExamRoom submit", () => {
  it("sends one request for a double click and opens the review", async () => {
    let finish!: () => void;
    vi.mocked(api.grade).mockImplementation(
      (body) => new Promise((resolve) => (finish = () => resolve(graded(body))))
    );
    render(<ExamRoom sessionId={QUESTION_ID} />);
    type("No. My reasons follow.");
    fireEvent.click(screen.getByRole("button", { name: "Submit" }));
    const confirm = await screen.findByRole("button", { name: "Submit answer" });
    await act(async () => {
      confirm.click();
      confirm.click();
    });
    expect(api.grade).toHaveBeenCalledTimes(1);
    const { attemptId } = vi.mocked(api.grade).mock.calls[0][0];
    expect(storedDraft().attemptId).toBe(attemptId);

    await act(async () => finish());

    expect(push).toHaveBeenCalledWith(`/review/${attemptId}`);
    expect(useStudyStore.getState().attempts[0].id).toBe(attemptId);
    expect(storedDraft()).toBeNull();
    expect(setUsage).toHaveBeenCalled();
  });

  it("keeps the draft after a failure and retries with the same attemptId", async () => {
    vi.mocked(api.grade)
      .mockRejectedValueOnce(apiError("ai_unavailable", true))
      .mockImplementation(async (body) => graded(body));
    render(<ExamRoom sessionId={QUESTION_ID} />);
    type("No. My reasons follow.");
    await submit();

    expect(await screen.findByText("Failed: ai_unavailable")).toBeInTheDocument();
    expect(storedDraft().answer).toBe("No. My reasons follow.");
    expect(editor()).toHaveTextContent("No. My reasons follow.");
    expect(useStudyStore.getState().attempts).toHaveLength(0);

    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(push).toHaveBeenCalled());
    const calls = vi.mocked(api.grade).mock.calls;
    expect(calls[1][0].attemptId).toBe(calls[0][0].attemptId);
  });

  it("opens the upgrade dialog when the quota is used up", async () => {
    const error = apiError("quota_exceeded", false);
    vi.mocked(api.grade).mockRejectedValue(error);
    render(<ExamRoom sessionId={QUESTION_ID} />);
    type("No.");
    await submit();

    await waitFor(() => expect(openUpgrade).toHaveBeenCalledWith(error));
    expect(storedDraft().answer).toBe("No.");
  });

  it("offers sign-in that returns to this exam and keeps the draft", async () => {
    vi.mocked(api.grade).mockRejectedValue(apiError("unauthenticated", false));
    render(<ExamRoom sessionId={QUESTION_ID} />);
    type("No.");
    await submit();

    const link = await screen.findByRole("link", { name: "Sign in" });
    expect(link).toHaveAttribute("href", `/login?next=${encodeURIComponent(`/exam/${QUESTION_ID}`)}`);
    expect(storedDraft().answer).toBe("No.");
  });

  it("never saves a response that carries no grade", async () => {
    vi.mocked(api.grade).mockResolvedValue({ error: {} } as never);
    render(<ExamRoom sessionId={QUESTION_ID} />);
    type("No.");
    await submit();

    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(useStudyStore.getState().attempts).toHaveLength(0);
    expect(push).not.toHaveBeenCalled();
    expect(storedDraft().answer).toBe("No.");
  });

  it("keeps later edits when the server already graded an earlier text", async () => {
    vi.mocked(api.grade).mockImplementation(async (body) =>
      graded({ ...body, answer: "The first version" })
    );
    render(<ExamRoom sessionId={QUESTION_ID} />);
    type("The first version, now edited.");
    await submit();

    expect(await screen.findByRole("link", { name: "View that review" })).toBeInTheDocument();
    expect(storedDraft().answer).toBe("The first version, now edited.");
    expect(storedDraft().attemptId).toBeUndefined();
    expect(push).not.toHaveBeenCalled();
  });

  it("opens as Time is up at zero and keeps the text", async () => {
    window.localStorage.setItem(
      getExamDraftKey(null, QUESTION_ID),
      JSON.stringify({ answer: "No. Unfinished", scratchpad: "", highlights: [], remainingSeconds: 0 })
    );
    render(<ExamRoom sessionId={QUESTION_ID} />);

    expect(await screen.findByRole("dialog", { name: "Time is up" })).toBeInTheDocument();
    expect(editor()).toHaveTextContent("No. Unfinished");
    expect(api.grade).not.toHaveBeenCalled();
  });

  it("warns before a blank answer is submitted", async () => {
    render(<ExamRoom sessionId={QUESTION_ID} />);
    fireEvent.click(screen.getByRole("button", { name: "Submit" }));
    expect(await screen.findByText(/Your answer is blank/)).toBeInTheDocument();
  });
});

describe("ExamRoom corpus questions", () => {
  const corpus: ExamQuestion = {
    id: "sc-2025-civil-02",
    spjiSubjectId: "civil",
    subject: "Civil Law",
    topic: "Sales",
    yearLevel: "Bar Review",
    mode: "SC_BAR",
    difficulty: "BAR_STANDARD",
    cutOffLabel: "",
    sourceType: "SC_BAR",
    sourceLabel: "2025 Bar · Civil Law · Q2",
    sourceUrl: "https://sc.judiciary.gov.ph/q.pdf",
    barYear: 2025,
    questionNumber: 2,
    factPattern: "First paragraph.\n\nSecond paragraph.",
    questionPrompt: "",
    controllingDoctrines: [],
    materialFacts: [],
    timeLimitSeconds: 720,
  };
  const summary = (id: string, questionNumber: number) => ({
    id,
    sourceType: "SC_BAR" as const,
    sourceLabel: id,
    spjiSubjectId: "civil" as const,
    subject: "Civil Law",
    topic: "Sales",
    barYear: 2025,
    questionNumber,
    preview: "",
  });

  it("fetches the question, links the official PDF and moves to the next one", async () => {
    vi.mocked(api.question).mockResolvedValue({ question: corpus });
    vi.mocked(api.questions).mockResolvedValue({
      questions: [summary("sc-2025-civil-01", 1), summary(corpus.id, 2), summary("sc-2025-civil-03", 3)],
      total: 3,
      years: [2025],
    });
    render(<ExamRoom sessionId={corpus.id} />);

    const link = await screen.findByRole("link", { name: /Official questionnaire/ });
    expect(link).toHaveAttribute("href", corpus.sourceUrl);
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
    expect(link).toHaveAttribute("target", "_blank");
    expect(screen.getByText(/publishes no official answer/)).toBeInTheDocument();
    expect(screen.getByText(/Second paragraph/).textContent).toContain("First paragraph.\n\nSecond");

    fireEvent.click(await screen.findByRole("button", { name: /Next Question/ }));
    expect(push).toHaveBeenCalledWith("/exam/sc-2025-civil-03");
  });

  it("shows not found for an unknown id and never substitutes a question", async () => {
    vi.mocked(api.question).mockRejectedValue(apiError("not_found", false));
    render(<ExamRoom sessionId="nope" />);
    expect(await screen.findByText("We could not find that question")).toBeInTheDocument();
    expect(screen.queryByRole("textbox", { name: "Your answer" })).toBeNull();
  });

  it("offers a retry when the question fails to load", async () => {
    vi.mocked(api.question)
      .mockRejectedValueOnce(apiError("internal", true))
      .mockResolvedValue({ question: corpus });
    vi.mocked(api.questions).mockResolvedValue({ questions: [], total: 0, years: [] });
    render(<ExamRoom sessionId={corpus.id} />);
    fireEvent.click(await screen.findByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("textbox", { name: "Your answer" })).toBeInTheDocument();
  });
});

describe("ExamRoom sensitive question", () => {
  const sensitiveId = "sc-2024-criminal-20";
  const sensitiveQuestion: ExamQuestion = {
    id: sensitiveId,
    spjiSubjectId: "criminal",
    subject: "CRIMINAL LAW",
    topic: "Question 20",
    yearLevel: "Bar Review",
    mode: "SC_BAR",
    difficulty: "BAR_STANDARD",
    cutOffLabel: "",
    sourceType: "SC_BAR",
    sourceLabel: "2024 Bar · Criminal Law · Q20",
    sourceUrl: "https://sc.judiciary.gov.ph/q.pdf",
    barYear: 2024,
    questionNumber: 20,
    factPattern: "AAA executed a sworn complaint-affidavit.",
    questionPrompt: "Prepare the information.",
    controllingDoctrines: [],
    materialFacts: [],
    timeLimitSeconds: 720,
  };

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("shows the not-found page and makes no question request in hide mode", async () => {
    vi.stubEnv("NEXT_PUBLIC_SENSITIVE_QUESTIONS", "hide");
    vi.mocked(api.question).mockReset();
    render(<ExamRoom sessionId={sensitiveId} />);
    expect(await screen.findByText("We could not find that question")).toBeInTheDocument();
    expect(screen.queryByRole("textbox", { name: "Your answer" })).toBeNull();
    expect(api.question).not.toHaveBeenCalled();
  });

  it("shows the content note where the facts are shown in note mode", async () => {
    vi.stubEnv("NEXT_PUBLIC_SENSITIVE_QUESTIONS", "note");
    vi.mocked(api.question).mockReset();
    vi.mocked(api.question).mockResolvedValue({ question: sensitiveQuestion });
    vi.mocked(api.questions).mockResolvedValue({ questions: [], total: 0, years: [] });
    render(<ExamRoom sessionId={sensitiveId} />);
    expect(
      await screen.findByText(
        "Content note: this question involves the sexual abuse of a minor."
      )
    ).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Your answer" })).toBeInTheDocument();
  });
});
