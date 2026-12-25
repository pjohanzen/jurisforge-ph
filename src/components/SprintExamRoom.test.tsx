import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import SprintExamRoom from "@/components/SprintExamRoom";
import { stubWebStorage } from "@/components/exam/ExamTestStorage";
import { getExamDraftKey, loadRemainingSeconds } from "@/components/exam/draft-storage";
import { ApiError, api } from "@/lib/api/client";
import type { GradeRequest, UpdateSessionRequest } from "@/lib/contracts/api";
import { getFallbackEvaluation } from "@/lib/exam-utils";
import { computeSessionReport } from "@/lib/exam/session-report";
import { useStudyStore } from "@/lib/store";
import type { ExamQuestion, ExamSprintSession, SpjiSubjectId } from "@/lib/types/domain";

const h = vi.hoisted(() => ({
  isDemo: false,
  push: () => {},
  setExamMode: () => {},
}));
const push = vi.fn();
const openUpgrade = vi.fn();
const setUsage = vi.fn();
h.push = push;

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: h.push }) }));
vi.mock("@/components/AppShell", () => ({ useAppFeedback: () => ({ notify: () => {} }) }));
vi.mock("@/components/ThemeProvider", () => ({
  ThemeToggle: () => null,
  ThemeCycleButton: () => null,
}));
vi.mock("@/components/billing/UpgradeProvider", () => ({ useUpgrade: () => ({ openUpgrade }) }));
vi.mock("@/components/mascot/MascotProvider", () => ({
  useMascot: () => ({ setExamMode: h.setExamMode }),
}));
vi.mock("@/components/session/SessionProvider", () => ({
  useSession: () => ({
    status: "ready",
    me: null,
    isDemo: h.isDemo,
    isPro: false,
    error: null,
    refresh: () => {},
    setUsage,
  }),
}));
vi.mock("@/lib/api/client", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api/client")>();
  return {
    ...actual,
    api: { grade: vi.fn(), updateSession: vi.fn(), library: vi.fn(), question: vi.fn(), me: vi.fn() },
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

function makeSprint(count = 3, patch: Partial<ExamSprintSession> = {}): ExamSprintSession {
  const questions = Array.from({ length: count }, (_, i) => makeQuestion(i));
  return {
    id: SPRINT_ID,
    title: count === 6 ? "SPJI Mini Mock Bar" : "Bar Sprint",
    kind: count === 6 ? "MOCK_BAR_6" : "SPRINT_3",
    mode: "SC_BAR",
    questionIds: questions.map((q) => q.id),
    totalTimeSeconds: 1800,
    remainingSeconds: 1800,
    drafts: {},
    status: "IN_PROGRESS",
    questions,
    createdAt: "2026-12-24T00:00:00.000Z",
    ...patch,
  };
}

const qid = (n: number) => `sc-2025-q${n}`;

function graded(body: GradeRequest, score?: number) {
  const evaluation = getFallbackEvaluation(body.answer);
  return {
    attempt: {
      id: body.attemptId,
      questionId: body.questionId,
      answer: body.answer,
      scratchpad: "",
      highlights: [],
      timeSpentSeconds: body.timeSpentSeconds,
      evaluation: score === undefined ? evaluation : { ...evaluation, total_score: score },
      sprintId: body.sessionId ?? undefined,
      createdAt: new Date().toISOString(),
    },
    usage: { meters: {} as never, resetAt: new Date().toISOString() },
  };
}

const apiError = (code: ApiError["code"], retryable: boolean) =>
  new ApiError({ code, message: `Failed: ${code}`, status: 500, retryable });

const editor = () => screen.getByRole("textbox", { name: "Your answer" });

function type(text: string) {
  const node = editor();
  node.textContent = text;
  fireEvent.input(node);
}

function openQuestion(n: number) {
  fireEvent.click(screen.getAllByRole("button", { name: new RegExp(`^Q${n}\\b`) })[0]);
}

function answerAll(count: number, text = (n: number) => `No. Answer ${n}.`) {
  for (let n = 1; n <= count; n += 1) {
    openQuestion(n);
    type(text(n));
  }
}

function openSubmitDialog() {
  fireEvent.click(screen.getByText("Submit Booklet").closest("button")!);
}

async function submitBooklet(count: number) {
  openSubmitDialog();
  const dialog = await screen.findByRole("dialog", { name: "Submit entire exam booklet?" });
  fireEvent.click(within(dialog).getByRole("button", { name: `Grade ${count} answers` }));
}

const stored = (userId: string | null = null) =>
  JSON.parse(window.localStorage.getItem(getExamDraftKey(userId, SPRINT_ID)) ?? "null");

const gradeCalls = () => vi.mocked(api.grade).mock.calls.map(([body]) => body);
const submittedPatches = () =>
  vi.mocked(api.updateSession).mock.calls.filter(([, body]) => body.status === "SUBMITTED");

async function seed(sprint: ExamSprintSession, userId: string | null = null) {
  await useStudyStore.getState().switchUser(userId);
  useStudyStore.getState().addSession(sprint);
}

function echoSession(sprint: ExamSprintSession) {
  vi.mocked(api.updateSession).mockImplementation(async (_id, body: UpdateSessionRequest) => ({
    session: { ...sprint, status: body.status ?? "IN_PROGRESS", questions: undefined },
  }));
}

beforeEach(async () => {
  stubWebStorage();
  vi.clearAllMocks();
  vi.mocked(api.me).mockResolvedValue({ user: null } as never);
  h.isDemo = false;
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

describe("SprintExamRoom saving", () => {
  it("saves every change on the device and sends one account save at a time", async () => {
    vi.useFakeTimers();
    const sprint = makeSprint();
    await seed(sprint);
    const finishers: (() => void)[] = [];
    let inFlight = 0;
    let maxInFlight = 0;
    vi.mocked(api.updateSession).mockImplementation(
      () =>
        new Promise((resolve) => {
          inFlight += 1;
          maxInFlight = Math.max(maxInFlight, inFlight);
          finishers.push(() => {
            inFlight -= 1;
            resolve({ session: sprint });
          });
        })
    );
    render(<SprintExamRoom sprintId={SPRINT_ID} />);

    type("First text");
    expect(stored().drafts[qid(1)].answer).toBe("First text");
    expect(api.updateSession).not.toHaveBeenCalled();

    await act(() => vi.advanceTimersByTimeAsync(10_000));
    expect(api.updateSession).toHaveBeenCalledTimes(1);
    expect(vi.mocked(api.updateSession).mock.calls[0][1].drafts?.[qid(1)].answer).toBe("First text");

    type("Second text");
    await act(() => vi.advanceTimersByTimeAsync(10_000));
    // The first save has not answered, so nothing else is sent yet.
    expect(api.updateSession).toHaveBeenCalledTimes(1);

    await act(async () => finishers[0]());
    expect(api.updateSession).toHaveBeenCalledTimes(2);
    expect(vi.mocked(api.updateSession).mock.calls[1][1].drafts?.[qid(1)].answer).toBe("Second text");
    await act(async () => finishers[1]());
    expect(maxInFlight).toBe(1);
    expect(stored().unsynced).toEqual([]);

    // Nothing changed since, so the next tick sends nothing.
    await act(() => vi.advanceTimersByTimeAsync(10_000));
    expect(api.updateSession).toHaveBeenCalledTimes(2);
  });

  it("keeps typing after a failed account save and says so in the saved state", async () => {
    vi.useFakeTimers();
    const sprint = makeSprint();
    await seed(sprint);
    vi.mocked(api.updateSession).mockRejectedValue(apiError("network", true));
    render(<SprintExamRoom sprintId={SPRINT_ID} />);

    type("No. The contract is void.");
    await act(() => vi.advanceTimersByTimeAsync(10_000));

    expect(screen.getByText("Saved on this device. Not saved to your account yet.")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(editor()).toHaveAttribute("contenteditable", "true");
    type("No. The contract is void ab initio.");
    expect(editor()).toHaveTextContent("No. The contract is void ab initio.");
    expect(stored().drafts[qid(1)].answer).toBe("No. The contract is void ab initio.");
    expect(stored().unsynced).toContain(qid(1));

    // The next tick tries again and clears the warning once it works.
    vi.mocked(api.updateSession).mockResolvedValue({ session: sprint });
    await act(() => vi.advanceTimersByTimeAsync(10_000));
    expect(screen.queryByText("Saved on this device. Not saved to your account yet.")).toBeNull();
    expect(stored().unsynced).toEqual([]);
  });

  it("saves to the account on a question switch and on pagehide", async () => {
    const sprint = makeSprint();
    await seed(sprint);
    echoSession(sprint);
    render(<SprintExamRoom sprintId={SPRINT_ID} />);

    type("No. First answer.");
    openQuestion(2);
    expect(api.updateSession).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(stored().unsynced).toEqual([]));

    type("Yes. Second answer.");
    fireEvent(window, new Event("pagehide"));
    expect(api.updateSession).toHaveBeenCalledTimes(2);
    expect(vi.mocked(api.updateSession).mock.calls[1][1].drafts?.[qid(2)].answer).toBe(
      "Yes. Second answer."
    );
  });

  it("restores each question's text after a refresh", async () => {
    await seed(makeSprint());
    h.isDemo = true;
    const first = render(<SprintExamRoom sprintId={SPRINT_ID} />);
    answerAll(3);
    first.unmount();

    render(<SprintExamRoom sprintId={SPRINT_ID} />);
    expect(editor()).toHaveTextContent("No. Answer 1.");
    openQuestion(3);
    expect(editor()).toHaveTextContent("No. Answer 3.");
  });
});

describe("SprintExamRoom countdown", () => {
  it("counts down from a deadline, so a throttled tab gains no time", async () => {
    vi.useFakeTimers();
    await seed(makeSprint());
    h.isDemo = true;
    render(<SprintExamRoom sprintId={SPRINT_ID} />);
    expect(screen.getByText("30:00")).toBeInTheDocument();

    // The clock jumps a minute while the interval fires only twice.
    vi.setSystemTime(Date.now() + 60_000);
    act(() => void vi.advanceTimersByTime(1000));
    expect(screen.getByText("28:59")).toBeInTheDocument();
  });

  it("asks for submission at zero and keeps every word", async () => {
    vi.useFakeTimers();
    await seed(makeSprint(3, { remainingSeconds: 3 }));
    h.isDemo = true;
    render(<SprintExamRoom sprintId={SPRINT_ID} />);
    type("No. Unfinished answer");

    act(() => void vi.advanceTimersByTime(4000));

    expect(screen.getByRole("dialog", { name: "Time is up" })).toBeInTheDocument();
    expect(editor()).toHaveTextContent("No. Unfinished answer");
    expect(stored().drafts[qid(1)].answer).toBe("No. Unfinished answer");
    expect(loadRemainingSeconds(null, SPRINT_ID, stored().remainingSeconds)).toBe(0);
    expect(api.grade).not.toHaveBeenCalled();
  });

  it("resumes the clock after a refresh instead of resetting it", async () => {
    await seed(makeSprint());
    window.localStorage.setItem(
      getExamDraftKey(null, SPRINT_ID),
      JSON.stringify({ drafts: {}, remainingSeconds: 125, unsynced: [] })
    );
    h.isDemo = true;
    render(<SprintExamRoom sprintId={SPRINT_ID} />);
    expect(screen.getByText("02:05")).toBeInTheDocument();
  });
});

describe("SprintExamRoom grading", () => {
  it("stores each attemptId before its request and reuses it on retry", async () => {
    const sprint = makeSprint();
    await seed(sprint);
    echoSession(sprint);
    const storedAtCall: Record<string, string | undefined> = {};
    vi.mocked(api.grade).mockImplementation(async (body) => {
      storedAtCall[body.questionId] = stored().drafts[body.questionId].attemptId;
      throw apiError("ai_unavailable", true);
    });
    render(<SprintExamRoom sprintId={SPRINT_ID} />);
    answerAll(3);
    await submitBooklet(3);

    expect(await screen.findByText("Not graded yet: Q1, Q2, Q3")).toBeInTheDocument();
    const first = gradeCalls();
    expect(first).toHaveLength(3);
    for (const body of first) {
      expect(body.attemptId).toMatch(/^[0-9a-f-]{36}$/);
      expect(storedAtCall[body.questionId]).toBe(body.attemptId);
      expect(body.sessionId).toBe(SPRINT_ID);
    }
    expect(stored().drafts[qid(2)].answer).toBe("No. Answer 2.");

    vi.mocked(api.grade).mockImplementation(async (body) => graded(body));
    fireEvent.click(screen.getByRole("button", { name: "Grade Q1, Q2, Q3" }));
    await waitFor(() => expect(push).toHaveBeenCalledWith(`/sprint/${SPRINT_ID}/review`));

    const retry = gradeCalls().slice(3);
    expect(retry).toHaveLength(3);
    for (const body of retry) {
      expect(body.attemptId).toBe(first.find((b) => b.questionId === body.questionId)?.attemptId);
    }
  });

  it("grades at most three questions at a time", async () => {
    const sprint = makeSprint(6);
    await seed(sprint);
    echoSession(sprint);
    const finishers: (() => void)[] = [];
    let inFlight = 0;
    let maxInFlight = 0;
    vi.mocked(api.grade).mockImplementation(
      (body) =>
        new Promise((resolve) => {
          inFlight += 1;
          maxInFlight = Math.max(maxInFlight, inFlight);
          finishers.push(() => {
            inFlight -= 1;
            resolve(graded(body));
          });
        })
    );
    render(<SprintExamRoom sprintId={SPRINT_ID} />);
    answerAll(6);
    await submitBooklet(6);

    await waitFor(() => expect(api.grade).toHaveBeenCalledTimes(3));
    expect(maxInFlight).toBe(3);
    await act(async () => finishers[0]());
    await waitFor(() => expect(api.grade).toHaveBeenCalledTimes(4));
    expect(maxInFlight).toBe(3);
    for (let i = 1; i < 6; i += 1) {
      await waitFor(() => expect(finishers.length).toBeGreaterThan(i));
      await act(async () => finishers[i]());
    }

    await waitFor(() => expect(push).toHaveBeenCalledWith(`/sprint/${SPRINT_ID}/review`));
    expect(maxInFlight).toBe(3);
    expect(new Set(gradeCalls().map((b) => b.questionId)).size).toBe(6);
    expect(submittedPatches()).toHaveLength(1);
  });

  it("keeps graded items at the limit, offers the upgrade and retries only the rest", async () => {
    const sprint = makeSprint();
    await seed(sprint);
    echoSession(sprint);
    const limit = apiError("quota_exceeded", false);
    vi.mocked(api.grade).mockImplementation(async (body) => {
      if (body.questionId === qid(1)) return graded(body);
      throw limit;
    });
    render(<SprintExamRoom sprintId={SPRINT_ID} />);
    answerAll(3);
    await submitBooklet(3);

    expect(await screen.findByText("Not graded yet: Q2, Q3")).toBeInTheDocument();
    expect(openUpgrade).toHaveBeenCalledWith(limit);
    expect(screen.getByRole("button", { name: "See upgrade options" })).toBeInTheDocument();
    expect(useStudyStore.getState().attempts.map((a) => a.questionId)).toEqual([qid(1)]);
    expect(submittedPatches()).toHaveLength(0);
    expect(push).not.toHaveBeenCalled();
    expect(stored().drafts[qid(3)].answer).toBe("No. Answer 3.");

    vi.mocked(api.grade).mockImplementation(async (body) => graded(body));
    fireEvent.click(screen.getByRole("button", { name: "Grade Q2, Q3" }));
    await waitFor(() => expect(push).toHaveBeenCalledWith(`/sprint/${SPRINT_ID}/review`));

    const calls = gradeCalls();
    expect(calls.slice(3).map((b) => b.questionId).sort()).toEqual([qid(2), qid(3)]);
    for (const body of calls.slice(3)) {
      expect(body.attemptId).toBe(calls.slice(0, 3).find((b) => b.questionId === body.questionId)?.attemptId);
    }
    expect(calls.filter((b) => b.questionId === qid(1))).toHaveLength(1);
    expect(submittedPatches()).toHaveLength(1);
  });

  it("sends nothing more after the limit is reached", async () => {
    const sprint = makeSprint(6);
    await seed(sprint);
    echoSession(sprint);
    vi.mocked(api.grade).mockRejectedValue(apiError("quota_exceeded", false));
    render(<SprintExamRoom sprintId={SPRINT_ID} />);
    answerAll(6);
    await submitBooklet(6);

    expect(await screen.findByText("Not graded yet: Q1, Q2, Q3, Q4, Q5, Q6")).toBeInTheDocument();
    expect(api.grade).toHaveBeenCalledTimes(3);
    expect(submittedPatches()).toHaveLength(0);
  });

  it("closes the booklet with ungraded items only when the student chooses to", async () => {
    const sprint = makeSprint();
    await seed(sprint);
    echoSession(sprint);
    vi.mocked(api.grade).mockImplementation(async (body) => {
      if (body.questionId === qid(1)) return graded(body);
      throw apiError("ai_unavailable", true);
    });
    render(<SprintExamRoom sprintId={SPRINT_ID} />);
    answerAll(3);
    await submitBooklet(3);

    expect(await screen.findByText("Not graded yet: Q2, Q3")).toBeInTheDocument();
    expect(submittedPatches()).toHaveLength(0);

    fireEvent.click(screen.getByRole("button", { name: "Finish without grading" }));
    const dialog = await screen.findByRole("dialog", { name: "Finish with ungraded answers?" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Finish booklet" }));

    await waitFor(() => expect(submittedPatches()).toHaveLength(1));
    const sentAnswers = vi
      .mocked(api.updateSession)
      .mock.calls.flatMap(([, body]) => Object.values(body.drafts ?? {}).map((draft) => draft.answer));
    expect(sentAnswers).toContain("No. Answer 2.");
    expect(sentAnswers).toContain("No. Answer 3.");
    await waitFor(() => expect(push).toHaveBeenCalledWith(`/sprint/${SPRINT_ID}/review`));
    expect(api.grade).toHaveBeenCalledTimes(3);
    // The ungraded text stays on this device as well as with the booklet.
    expect(stored().drafts[qid(3)].answer).toBe("No. Answer 3.");
  });

  it("never records a reply that carries no grade", async () => {
    const sprint = makeSprint();
    await seed(sprint);
    echoSession(sprint);
    vi.mocked(api.grade).mockResolvedValue({ error: {} } as never);
    render(<SprintExamRoom sprintId={SPRINT_ID} />);
    answerAll(3);
    await submitBooklet(3);

    expect(await screen.findByText("Not graded yet: Q1, Q2, Q3")).toBeInTheDocument();
    expect(useStudyStore.getState().attempts).toHaveLength(0);
    expect(submittedPatches()).toHaveLength(0);
    expect(stored().drafts[qid(1)].answer).toBe("No. Answer 1.");
  });

  it("resumes after a reload mid-grading without grading anything twice", async () => {
    const sprint = makeSprint();
    await seed(sprint);
    echoSession(sprint);
    // Q1 answers; the replies for Q2 and Q3 are lost when the page reloads.
    vi.mocked(api.grade).mockImplementation((body) =>
      body.questionId === qid(1) ? Promise.resolve(graded(body)) : new Promise(() => {})
    );
    const first = render(<SprintExamRoom sprintId={SPRINT_ID} />);
    answerAll(3);
    await submitBooklet(3);
    await waitFor(() => expect(useStudyStore.getState().attempts).toHaveLength(1));
    const before = gradeCalls();
    expect(before).toHaveLength(3);
    first.unmount();

    vi.mocked(api.grade).mockImplementation(async (body) => graded(body));
    render(<SprintExamRoom sprintId={SPRINT_ID} />);
    expect(await screen.findByText("Not graded yet: Q2, Q3")).toBeInTheDocument();
    expect(editor()).toHaveAttribute("aria-readonly", "true");
    fireEvent.click(screen.getByRole("button", { name: "Grade Q2, Q3" }));
    await waitFor(() => expect(push).toHaveBeenCalledWith(`/sprint/${SPRINT_ID}/review`));

    const after = gradeCalls().slice(3);
    expect(after.map((b) => b.questionId).sort()).toEqual([qid(2), qid(3)]);
    for (const body of after) {
      expect(body.attemptId).toBe(before.find((b) => b.questionId === body.questionId)?.attemptId);
    }
    expect(useStudyStore.getState().attempts).toHaveLength(3);
  });
});

describe("SprintExamRoom demo mode", () => {
  it("never calls updateSession and stores the locally computed report", async () => {
    h.isDemo = true;
    await seed(makeSprint());
    const scores: Record<string, number> = { [qid(1)]: 8, [qid(2)]: 6, [qid(3)]: 0 };
    vi.mocked(api.grade).mockImplementation(async (body) => graded(body, scores[body.questionId]));
    const view = render(<SprintExamRoom sprintId={SPRINT_ID} />);
    answerAll(3);
    fireEvent(window, new Event("pagehide"));
    await submitBooklet(3);

    await waitFor(() => expect(push).toHaveBeenCalledWith(`/sprint/${SPRINT_ID}/review`));
    view.unmount();
    expect(api.updateSession).not.toHaveBeenCalled();

    const saved = useStudyStore.getState().sprints.find((s) => s.id === SPRINT_ID)!;
    expect(saved.status).toBe("SUBMITTED");
    const attempts = useStudyStore.getState().attempts;
    const expected = computeSessionReport(
      saved.questions!.map((q) => {
        const attempt = attempts.find((a) => a.questionId === q.id)!;
        return {
          questionId: q.id,
          spjiSubjectId: q.spjiSubjectId,
          attemptId: attempt.id,
          scoreOutOfTen: attempt.evaluation!.total_score,
        };
      })
    );
    expect(saved.report).toEqual(expected);
    // political 80 at 15, commercial-tax 60 at 20, civil 0 at 20: 2400 / 55
    expect(saved.report?.weightedPct).toBe(43.6);
    // Every answer is graded, so the device copy is gone.
    expect(stored()).toBeNull();
  });
});

describe("SprintExamRoom booklet lookup", () => {
  it("shows a not-found state for an unknown booklet in demo mode", async () => {
    h.isDemo = true;
    const { container } = render(<SprintExamRoom sprintId="missing-booklet" />);
    expect(screen.getByRole("heading", { level: 1, name: "We could not find that booklet" })).toBeInTheDocument();
    expect(container.querySelectorAll("h1")).toHaveLength(1);
    expect(screen.queryByRole("textbox", { name: "Your answer" })).toBeNull();
  });

  it("asks the account before saying a booklet does not exist", async () => {
    vi.mocked(api.library).mockResolvedValue({
      attempts: [],
      questions: [],
      packs: [],
      sessions: [],
      nextCursor: null,
    });
    render(<SprintExamRoom sprintId="missing-booklet" />);
    expect(await screen.findByText("We could not find that booklet")).toBeInTheDocument();
    expect(api.library).toHaveBeenCalledTimes(1);
  });

  it("opens a booklet that only the account has", async () => {
    vi.mocked(api.library).mockResolvedValue({
      attempts: [],
      questions: [],
      packs: [],
      sessions: [makeSprint(3, { drafts: { [qid(1)]: { questionId: qid(1), answer: "From the account", scratchpad: "", highlights: [], flagged: false } } })],
      nextCursor: null,
    });
    render(<SprintExamRoom sprintId={SPRINT_ID} />);
    expect(await screen.findByRole("textbox", { name: "Your answer" })).toHaveTextContent("From the account");
  });
});

describe("SprintExamRoom accounts", () => {
  it("never shows one student's text to the next account", async () => {
    const sprint = makeSprint();
    await seed(sprint, "user-a");
    echoSession(sprint);
    vi.mocked(api.library).mockResolvedValue({
      attempts: [],
      questions: [],
      packs: [],
      sessions: [sprint],
      nextCursor: null,
    });
    render(<SprintExamRoom sprintId={SPRINT_ID} />);
    type("Student A's private answer");

    await act(() => useStudyStore.getState().switchUser("user-b"));

    const box = await screen.findByRole("textbox", { name: "Your answer" });
    expect(box).not.toHaveTextContent("Student A's private answer");
    expect(document.body.textContent).not.toContain("Student A's private answer");
    expect(stored("user-a").drafts[qid(1)].answer).toBe("Student A's private answer");
    expect(JSON.stringify(stored("user-b") ?? {})).not.toContain("Student A");
  });

  it("drops a grade that arrives after the account changed", async () => {
    const sprint = makeSprint();
    await seed(sprint, "user-a");
    echoSession(sprint);
    vi.mocked(api.me).mockResolvedValue({ user: { id: "user-a" } } as never);
    vi.mocked(api.library).mockResolvedValue({
      attempts: [],
      questions: [],
      packs: [],
      sessions: [],
      nextCursor: null,
    });
    const finishers: (() => void)[] = [];
    vi.mocked(api.grade).mockImplementation(
      (body) => new Promise((resolve) => finishers.push(() => resolve(graded(body))))
    );
    render(<SprintExamRoom sprintId={SPRINT_ID} />);
    answerAll(3);
    await submitBooklet(3);
    await waitFor(() => expect(finishers).toHaveLength(3));

    await act(() => useStudyStore.getState().switchUser("user-b"));
    await act(async () => finishers.forEach((finish) => finish()));

    expect(useStudyStore.getState().attempts).toHaveLength(0);
    expect(submittedPatches()).toHaveLength(0);
  });
});

describe("SprintExamRoom layout", () => {
  it("has one h1 and phone-sized controls", async () => {
    await seed(makeSprint(3, { mode: "LAW_SCHOOL" }));
    h.isDemo = true;
    const { container } = render(<SprintExamRoom sprintId={SPRINT_ID} />);
    expect(container.querySelectorAll("h1")).toHaveLength(1);
    fireEvent.click(screen.getAllByRole("button", { name: "Scratchpad" })[0]);

    const hiddenOnPhones = (el: Element | null): boolean =>
      el !== null && (el.classList.contains("hidden") || hiddenOnPhones(el.parentElement));
    const small = [...container.querySelectorAll("button, a")].filter(
      (el) => !hiddenOnPhones(el) && !el.classList.contains("min-h-[44px]")
    );
    expect(small.map((el) => el.outerHTML.slice(0, 120))).toEqual([]);

    const narrowIconControls = [...container.querySelectorAll("button, a")].filter((el) => {
      if (hiddenOnPhones(el)) return false;
      const text = (el.textContent ?? "").replace(/\s+/g, "").trim();
      return text.length === 0 && !el.classList.contains("min-w-[44px]");
    });
    expect(narrowIconControls.map((el) => el.outerHTML.slice(0, 120))).toEqual([]);

    for (const label of [
      "Exit booklet",
      "Pause timer",
      "Flag this question",
      "Scratchpad",
      "Decrease reading size",
      "Increase reading size",
      "Highlight facts in yellow",
      "Highlight dates and parties in green",
      "Highlight issues in pink",
      "Clear highlights on this question",
      "Bold",
      "Italic",
      "Underline",
      "Close scratchpad",
    ]) {
      // Some controls have a desktop twin that phones never show.
      const control = screen
        .getAllByRole(label === "Exit booklet" ? "link" : "button", { name: label })
        .find((el) => !hiddenOnPhones(el))!;
      expect(control.className).toContain("min-h-[44px]");
      expect(control.className).toContain("min-w-[44px]");
    }

    const scratchpad = screen.getByRole("textbox", { name: "Issue scratchpad" });
    expect(scratchpad.className).toContain("text-base");
    expect(Number.parseInt(editor().style.fontSize, 10)).toBeGreaterThanOrEqual(16);
  });

  it("shows one h1 and a report card link when already submitted", async () => {
    await seed(makeSprint(3, { status: "SUBMITTED" }));
    h.isDemo = true;
    const { container } = render(<SprintExamRoom sprintId={SPRINT_ID} />);
    expect(container.querySelectorAll("h1")).toHaveLength(1);
    expect(screen.getByRole("link", { name: /Open report card/ })).toHaveAttribute(
      "href",
      `/sprint/${SPRINT_ID}/review`
    );
  });
});
