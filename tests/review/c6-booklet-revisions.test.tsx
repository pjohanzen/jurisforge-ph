/**
 * C6 booklet revisions: baseRev conflict handling between the booklet room and the account.
 */
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import SprintExamRoom from "@/components/SprintExamRoom";
import { stubWebStorage } from "@/components/exam/ExamTestStorage";
import { getExamDraftKey, loadOtherVersions } from "@/components/exam/draft-storage";
import { ApiError, api } from "@/lib/api/client";
import { getFallbackEvaluation } from "@/lib/exam-utils";
import { useStudyStore } from "@/lib/store";
import type {
  ExamQuestion,
  ExamSprintSession,
  SpjiSubjectId,
  SprintItemDraft,
} from "@/lib/types/domain";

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

function draft(questionId: string, answer: string, rev?: number): SprintItemDraft {
  return {
    questionId,
    answer,
    scratchpad: "",
    highlights: [],
    flagged: false,
    ...(rev === undefined ? {} : { rev }),
  };
}

const editorIn = (container: HTMLElement) =>
  within(container).getByRole("textbox", { name: "Your answer" });

function typeIn(container: HTMLElement, text: string) {
  const node = editorIn(container);
  node.textContent = text;
  fireEvent.input(node);
}

const stored = (userId: string | null = null) =>
  JSON.parse(window.localStorage.getItem(getExamDraftKey(userId, SPRINT_ID)) ?? "null");

const apiError = (code: ApiError["code"], retryable: boolean) =>
  new ApiError({ code, message: `Failed: ${code}`, status: 500, retryable });

function graded(body: { attemptId: string; questionId: string; answer: string; timeSpentSeconds: number; sessionId?: string }) {
  return {
    attempt: {
      id: body.attemptId,
      questionId: body.questionId,
      answer: body.answer,
      scratchpad: "",
      highlights: [],
      timeSpentSeconds: body.timeSpentSeconds,
      sprintId: body.sessionId,
      evaluation: getFallbackEvaluation(body.answer),
      createdAt: new Date().toISOString(),
    },
    usage: { meters: {} as never, resetAt: new Date().toISOString() },
  };
}

async function seed(sprint: ExamSprintSession, userId: string | null = null) {
  await useStudyStore.getState().switchUser(userId);
  useStudyStore.getState().addSession(sprint);
}

beforeEach(async () => {
  stubWebStorage();
  vi.clearAllMocks();
  h.isDemo = false;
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

describe("C6 booklet revisions", () => {
  it("sends the opening session's rev as baseRev", async () => {
    vi.useFakeTimers();
    const sprint = makeSprint(3, { drafts: { [qid(1)]: draft(qid(1), "", 4) } });
    await seed(sprint);
    vi.mocked(api.updateSession).mockResolvedValue({
      session: { ...sprint, drafts: { [qid(1)]: draft(qid(1), "Answer one", 5) } },
    });
    const { container } = render(<SprintExamRoom sprintId={SPRINT_ID} />);
    typeIn(container, "Answer one");
    await act(() => vi.advanceTimersByTimeAsync(10_000));

    const sent = vi.mocked(api.updateSession).mock.calls[0][1].drafts![qid(1)];
    expect(sent.answer).toBe("Answer one");
    expect(sent.baseRev).toBe(4);
    expect("rev" in sent).toBe(false);
  });

  it("stores the rev from a response and uses it on the next save", async () => {
    vi.useFakeTimers();
    const sprint = makeSprint(3, { drafts: { [qid(1)]: draft(qid(1), "", 4) } });
    await seed(sprint);
    vi.mocked(api.updateSession)
      .mockResolvedValueOnce({
        session: { ...sprint, drafts: { [qid(1)]: draft(qid(1), "First", 5) } },
      })
      .mockResolvedValueOnce({
        session: { ...sprint, drafts: { [qid(1)]: draft(qid(1), "Second", 6) } },
      });
    const { container } = render(<SprintExamRoom sprintId={SPRINT_ID} />);
    typeIn(container, "First");
    await act(() => vi.advanceTimersByTimeAsync(10_000));

    expect(vi.mocked(api.updateSession).mock.calls[0][1].drafts![qid(1)].baseRev).toBe(4);
    expect(stored().drafts[qid(1)].rev).toBe(5);

    typeIn(container, "Second");
    await act(() => vi.advanceTimersByTimeAsync(10_000));
    const second = vi.mocked(api.updateSession).mock.calls[1][1].drafts![qid(1)];
    expect(second.baseRev).toBe(5);
    expect(second.answer).toBe("Second");
    expect(stored().drafts[qid(1)].rev).toBe(6);
  });

  it("keeps the server copy as an OtherVersion, keeps the local text, and resends with the new baseRev", async () => {
    vi.useFakeTimers();
    const sprint = makeSprint(3, { drafts: { [qid(1)]: draft(qid(1), "", 4) } });
    await seed(sprint);
    vi.mocked(api.updateSession)
      .mockResolvedValueOnce({
        session: { ...sprint, drafts: { [qid(1)]: draft(qid(1), "Server text", 7) } },
        conflicts: [qid(1)],
      })
      .mockResolvedValueOnce({
        session: { ...sprint, drafts: { [qid(1)]: draft(qid(1), "Local text", 8) } },
      });
    const { container } = render(<SprintExamRoom sprintId={SPRINT_ID} />);
    typeIn(container, "Local text");
    await act(() => vi.advanceTimersByTimeAsync(10_000));

    const calls = vi.mocked(api.updateSession).mock.calls;
    expect(calls).toHaveLength(2);
    expect(calls[0][1].drafts![qid(1)].answer).toBe("Local text");
    expect(calls[0][1].drafts![qid(1)].baseRev).toBe(4);
    expect(calls[1][1].drafts![qid(1)].answer).toBe("Local text");
    expect(calls[1][1].drafts![qid(1)].baseRev).toBe(7);

    expect(editorIn(container)).toHaveTextContent("Local text");
    expect(loadOtherVersions(null, SPRINT_ID).some((v) => v.answer === "Server text")).toBe(true);
    expect(within(container).getByText(/another version was kept/)).toBeInTheDocument();
    expect(stored().drafts[qid(1)].answer).toBe("Local text");
    expect(stored().drafts[qid(1)].rev).toBe(8);
    expect(stored().unsynced).toEqual([]);
  });

  it("stops after 3 conflict retries, leaves the question unsynced, and shows not-saved", async () => {
    vi.useFakeTimers();
    const sprint = makeSprint(3, { drafts: { [qid(1)]: draft(qid(1), "", 4) } });
    await seed(sprint);
    let serverRev = 10;
    vi.mocked(api.updateSession).mockImplementation(async () => {
      serverRev += 1;
      return {
        session: {
          ...sprint,
          drafts: { [qid(1)]: draft(qid(1), `Server text ${serverRev}`, serverRev) },
        },
        conflicts: [qid(1)],
      };
    });
    const { container } = render(<SprintExamRoom sprintId={SPRINT_ID} />);
    typeIn(container, "Local text");
    await act(() => vi.advanceTimersByTimeAsync(10_000));

    // First attempt plus three retries.
    expect(api.updateSession).toHaveBeenCalledTimes(4);
    expect(stored().unsynced).toContain(qid(1));
    expect(
      within(container).getByText("Saved on this device. Not saved to your account yet.")
    ).toBeInTheDocument();

    await act(() => vi.advanceTimersByTimeAsync(10_000));
    expect(api.updateSession).toHaveBeenCalledTimes(4);
  });

  it("loads an old device record without rev and sends baseRev 0", async () => {
    vi.useFakeTimers();
    const sprint = makeSprint(3, {
      drafts: { [qid(1)]: draft(qid(1), "Server answer", 9) },
    });
    await seed(sprint);
    window.localStorage.setItem(
      getExamDraftKey(null, SPRINT_ID),
      JSON.stringify({
        drafts: {
          [qid(1)]: {
            questionId: qid(1),
            answer: "Old local answer",
            scratchpad: "",
            highlights: [],
            flagged: false,
          },
        },
        remainingSeconds: 1700,
        unsynced: [qid(1)],
      })
    );
    vi.mocked(api.updateSession).mockResolvedValue({
      session: { ...sprint, drafts: { [qid(1)]: draft(qid(1), "Old local answer", 10) } },
    });
    const { container } = render(<SprintExamRoom sprintId={SPRINT_ID} />);
    expect(editorIn(container)).toHaveTextContent("Old local answer");
    await act(() => vi.advanceTimersByTimeAsync(10_000));

    const sent = vi.mocked(api.updateSession).mock.calls[0][1].drafts![qid(1)];
    expect(sent.answer).toBe("Old local answer");
    expect(sent.baseRev).toBe(0);
    expect(stored().drafts[qid(1)].rev).toBe(10);
  });

  it("treats an old record without rev as rev 0, keeps the server copy on conflict, and resends with baseRev 3", async () => {
    vi.useFakeTimers();
    const sprint = makeSprint(3, {
      drafts: { [qid(1)]: draft(qid(1), "Server text", 3) },
    });
    await seed(sprint);
    window.localStorage.setItem(
      getExamDraftKey(null, SPRINT_ID),
      JSON.stringify({
        drafts: {
          [qid(1)]: {
            questionId: qid(1),
            answer: "Local text",
            scratchpad: "",
            highlights: [],
            flagged: false,
          },
        },
        remainingSeconds: 1700,
        unsynced: [qid(1)],
      })
    );
    vi.mocked(api.updateSession)
      .mockResolvedValueOnce({
        session: { ...sprint, drafts: { [qid(1)]: draft(qid(1), "Server text", 3) } },
        conflicts: [qid(1)],
      })
      .mockResolvedValueOnce({
        session: { ...sprint, drafts: { [qid(1)]: draft(qid(1), "Local text", 4) } },
      });
    const { container } = render(<SprintExamRoom sprintId={SPRINT_ID} />);
    expect(editorIn(container)).toHaveTextContent("Local text");
    await act(() => vi.advanceTimersByTimeAsync(10_000));

    const calls = vi.mocked(api.updateSession).mock.calls;
    expect(calls).toHaveLength(2);
    expect(calls[0][1].drafts![qid(1)].answer).toBe("Local text");
    expect(calls[0][1].drafts![qid(1)].baseRev).toBe(0);
    expect(calls[1][1].drafts![qid(1)].answer).toBe("Local text");
    expect(calls[1][1].drafts![qid(1)].baseRev).toBe(3);

    expect(editorIn(container)).toHaveTextContent("Local text");
    expect(loadOtherVersions(null, SPRINT_ID).some((v) => v.answer === "Server text")).toBe(true);
    expect(within(container).getByText(/another version was kept/)).toBeInTheDocument();
    expect(stored().drafts[qid(1)].answer).toBe("Local text");
    expect(stored().drafts[qid(1)].rev).toBe(4);
    expect(stored().unsynced).toEqual([]);
  });

  it("sends no baseRev on the final submit", async () => {
    const sprint = makeSprint(3, { drafts: { [qid(1)]: draft(qid(1), "", 4) } });
    await seed(sprint);
    vi.mocked(api.updateSession).mockImplementation(async (_id, body) => {
      if (body.status === "SUBMITTED") {
        return { session: { ...sprint, status: "SUBMITTED" as const } };
      }
      throw apiError("internal", true);
    });
    vi.mocked(api.grade).mockImplementation(async (body) => graded(body));
    const { container } = render(<SprintExamRoom sprintId={SPRINT_ID} />);
    typeIn(container, "No. Local answer.");
    fireEvent.click(within(container).getByText("Submit Booklet").closest("button")!);
    const dialog = await screen.findByRole("dialog", { name: "Submit entire exam booklet?" });
    fireEvent.click(within(dialog).getByRole("button", { name: /Grade/ }));
    await waitFor(() =>
      expect(
        vi.mocked(api.updateSession).mock.calls.some(([, body]) => body.status === "SUBMITTED")
      ).toBe(true)
    );

    const submitCall = vi
      .mocked(api.updateSession)
      .mock.calls.find(([, body]) => body.status === "SUBMITTED")!;
    const submitDrafts = submitCall[1].drafts ?? {};
    expect(Object.keys(submitDrafts)).toContain(qid(1));
    for (const sent of Object.values(submitDrafts)) {
      expect("baseRev" in sent).toBe(false);
      expect(sent.baseRev).toBeUndefined();
    }
  });
});
