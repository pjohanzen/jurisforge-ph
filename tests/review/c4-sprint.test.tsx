/**
 * C4 adversarial review: booklet drafts (D2-04, D2-09 and the scenarios around them).
 * RED tests reproduce a defect; PASS tests prove a fix that holds.
 */
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import SprintExamRoom from "@/components/SprintExamRoom";
import { stubWebStorage } from "@/components/exam/ExamTestStorage";
import { getExamDraftKey, loadOtherVersions } from "@/components/exam/draft-storage";
import { ApiError, api } from "@/lib/api/client";
import { updateSessionRequestSchema } from "@/lib/contracts/api";
import { getFallbackEvaluation } from "@/lib/exam-utils";
import { useStudyStore } from "@/lib/store";
import type { ExamAttempt, ExamQuestion, ExamSprintSession, SpjiSubjectId } from "@/lib/types/domain";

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

const editorIn = (container: HTMLElement) =>
  within(container).getByRole("textbox", { name: "Your answer" });

function typeIn(container: HTMLElement, text: string) {
  const node = editorIn(container);
  node.textContent = text;
  fireEvent.input(node);
}

function openQuestionIn(container: HTMLElement, n: number) {
  fireEvent.click(within(container).getAllByRole("button", { name: new RegExp(`^Q${n}\\b`) })[0]);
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

describe("C4 old booklet draft formats", () => {
  it("RED: a pre-fix booklet record without an unsynced list is erased when opened", async () => {
    h.isDemo = true;
    await seed(makeSprint());
    // A device copy from before the D2-04 fix: drafts and clock only, no `unsynced` field.
    window.localStorage.setItem(
      getExamDraftKey(null, SPRINT_ID),
      JSON.stringify({
        drafts: {
          [qid(1)]: {
            questionId: qid(1),
            answer: "Old booklet answer that must not be erased",
            scratchpad: "Old notes",
            highlights: [],
            flagged: false,
          },
        },
        remainingSeconds: 1500,
      })
    );

    const { container } = render(<SprintExamRoom sprintId={SPRINT_ID} />);

    expect(editorIn(container)).toHaveTextContent("Old booklet answer that must not be erased");
    expect(stored().drafts[qid(1)].answer).toBe("Old booklet answer that must not be erased");
  });
});

describe("C4 failed account save across open tabs", () => {
  it("RED: a save that failed in a closed tab is never retried by another open tab, yet that tab says Saved", async () => {
    vi.useFakeTimers();
    const sprint = makeSprint();
    await seed(sprint, "user-a");
    const tabA = render(<SprintExamRoom sprintId={SPRINT_ID} />);
    const tabB = render(<SprintExamRoom sprintId={SPRINT_ID} />);

    vi.mocked(api.updateSession).mockRejectedValue(apiError("internal", true));
    typeIn(tabA.container, "Answer that failed to reach the account");
    await act(() => vi.advanceTimersByTimeAsync(10_000));
    expect(stored("user-a").unsynced).toContain(qid(1));

    // Tab A closes while offline. Its last save attempt also fails.
    tabA.unmount();
    await act(async () => {
      await Promise.resolve();
    });
    expect(stored("user-a").drafts[qid(1)].answer).toBe("Answer that failed to reach the account");
    expect(stored("user-a").unsynced).toContain(qid(1));

    // The network is back. The still-open tab B writes question 2 and saves.
    vi.mocked(api.updateSession).mockImplementation(async (_id, body) => ({
      session: { ...sprint, drafts: { ...body.drafts } },
    }));
    openQuestionIn(tabB.container, 2);
    typeIn(tabB.container, "Second answer from tab B");
    await act(() => vi.advanceTimersByTimeAsync(10_000));

    const last = vi.mocked(api.updateSession).mock.calls.at(-1)!;
    const sentIds = Object.keys(last[1].drafts ?? {});
    expect(sentIds).toContain(qid(1));
    expect(sentIds).toContain(qid(2));
    expect(stored("user-a").unsynced).toEqual([]);
    expect(within(tabB.container).queryByText(/Not saved to your account yet/)).toBeNull();
  });
});

describe("C4 finishing a booklet while another tab changes notes", () => {
  it("RED: a newer scratchpad saved by another tab is deleted when the booklet finishes", async () => {
    const sprint = makeSprint();
    const attempts: ExamAttempt[] = sprint.questionIds.map((id, i) => ({
      id: `00000000-0000-4000-8000-00000000000${i + 1}`,
      questionId: id,
      answer: `No. Answer ${i + 1}.`,
      scratchpad: "",
      highlights: [],
      timeSpentSeconds: 60,
      sprintId: SPRINT_ID,
      evaluation: { ...getFallbackEvaluation("No."), source: "ai", total_score: 8 },
      createdAt: "2026-12-24T00:00:00.000Z",
    }));
    sprint.drafts = Object.fromEntries(
      attempts.map((a) => [
        a.questionId,
        {
          questionId: a.questionId,
          answer: a.answer,
          scratchpad: "",
          highlights: [],
          flagged: false,
          attemptId: a.id,
        },
      ])
    );
    await seed(sprint);
    attempts.forEach((a) => useStudyStore.getState().saveAttempt(a));
    window.localStorage.setItem(
      getExamDraftKey(null, SPRINT_ID),
      JSON.stringify({ drafts: sprint.drafts, remainingSeconds: 1800, unsynced: [] })
    );

    let finish!: (value: unknown) => void;
    vi.mocked(api.updateSession).mockImplementation(
      () => new Promise((resolve) => (finish = resolve))
    );
    const { container } = render(<SprintExamRoom sprintId={SPRINT_ID} />);
    fireEvent.click(within(container).getByText("Submit Booklet").closest("button")!);
    const dialog = await screen.findByRole("dialog", { name: "Submit entire exam booklet?" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Finish booklet" }));
    await waitFor(() => expect(api.updateSession).toHaveBeenCalled());

    // Another tab saves a newer scratchpad after this tab's last read, while the close request is out.
    const current = stored();
    const withNewNotes = {
      ...current,
      drafts: {
        ...current.drafts,
        [qid(1)]: { ...current.drafts[qid(1)], scratchpad: "Newer notes from the other tab" },
      },
      unsynced: [qid(1)],
    };
    window.localStorage.setItem(getExamDraftKey(null, SPRINT_ID), JSON.stringify(withNewNotes));

    await act(async () => {
      finish({ session: { ...sprint, status: "SUBMITTED" } });
    });

    expect(stored()?.drafts[qid(1)].scratchpad).toBe("Newer notes from the other tab");
  });
});

describe("C4 booklet fixes that hold", () => {
  it("PASS: two tabs editing the same question keep the other version and show it", async () => {
    await seed(makeSprint());
    const tabA = render(<SprintExamRoom sprintId={SPRINT_ID} />);
    const tabB = render(<SprintExamRoom sprintId={SPRINT_ID} />);
    typeIn(tabA.container, "First tab's booklet answer");
    typeIn(tabB.container, "Second tab's booklet answer");

    const notice = within(tabB.container).getByRole("button", { name: "See the other version" });
    fireEvent.click(notice);
    expect(within(tabB.container).getByText("First tab's booklet answer")).toBeInTheDocument();
    expect(stored().drafts[qid(1)].answer).toBe("Second tab's booklet answer");
  });

  it("PASS: an over-limit answer is left out while another answer saves, then saves once shortened", async () => {
    vi.useFakeTimers();
    const sprint = makeSprint();
    await seed(sprint);
    vi.mocked(api.updateSession).mockImplementation(async (_id, body) => ({
      session: { ...sprint, drafts: body.drafts ?? {} },
    }));
    const { container } = render(<SprintExamRoom sprintId={SPRINT_ID} />);
    typeIn(container, "x".repeat(12_001));
    openQuestionIn(container, 2);
    typeIn(container, "A normal answer");
    await act(() => vi.advanceTimersByTimeAsync(10_000));

    const first = vi.mocked(api.updateSession).mock.calls.at(-1)![1];
    expect(Object.keys(first.drafts ?? {})).toEqual([qid(2)]);
    expect(updateSessionRequestSchema.safeParse(first).success).toBe(true);

    openQuestionIn(container, 1);
    typeIn(container, "Shortened answer");
    await act(() => vi.advanceTimersByTimeAsync(10_000));
    const second = vi.mocked(api.updateSession).mock.calls.at(-1)![1];
    expect(second.drafts?.[qid(1)].answer).toBe("Shortened answer");
    expect(stored().unsynced).toEqual([]);
  });

  it("PASS: a 413 failure retries on the next tick and clears the warning", async () => {
    vi.useFakeTimers();
    const sprint = makeSprint();
    await seed(sprint);
    vi.mocked(api.updateSession)
      .mockRejectedValueOnce(
        new ApiError({ code: "payload_too_large", message: "Too large", status: 413, retryable: false })
      )
      .mockResolvedValue({ session: sprint });
    const { container } = render(<SprintExamRoom sprintId={SPRINT_ID} />);
    typeIn(container, "Answer after a 413");
    await act(() => vi.advanceTimersByTimeAsync(10_000));
    expect(
      within(container).getByText("Saved on this device. Not saved to your account yet.")
    ).toBeInTheDocument();
    await act(() => vi.advanceTimersByTimeAsync(10_000));
    expect(
      within(container).queryByText("Saved on this device. Not saved to your account yet.")
    ).toBeNull();
    expect(stored().unsynced).toEqual([]);
  });

  it("PASS: at time zero a two-tab conflict keeps the other version and grades the surviving text", async () => {
    vi.useFakeTimers();
    const sprint = makeSprint(3, { remainingSeconds: 3 });
    await seed(sprint);
    vi.mocked(api.updateSession).mockImplementation(async (_id, body) => ({
      session: { ...sprint, status: body.status ?? "IN_PROGRESS", drafts: body.drafts ?? {} },
    }));
    vi.mocked(api.grade).mockImplementation(async (body) => graded(body));
    const tabA = render(<SprintExamRoom sprintId={SPRINT_ID} />);
    const tabB = render(<SprintExamRoom sprintId={SPRINT_ID} />);
    typeIn(tabA.container, "First tab's booklet answer");
    typeIn(tabB.container, "Second tab's booklet answer");

    await act(() => vi.advanceTimersByTimeAsync(4_000));
    const dialog = within(tabA.container).getByRole("dialog", { name: "Time is up" });
    fireEvent.click(within(dialog).getByRole("button", { name: /Grade 3 answers/ }));
    await act(async () => {
      for (let i = 0; i < 30; i += 1) await Promise.resolve();
    });

    const q1Call = vi.mocked(api.grade).mock.calls.find(([body]) => body.questionId === qid(1));
    expect(q1Call?.[0].answer).toBe("Second tab's booklet answer");
    expect(loadOtherVersions(null, SPRINT_ID).some((v) => v.answer === "First tab's booklet answer")).toBe(true);
  });

  it("PASS: full device storage warns, keeps the text, and saves once space is free", async () => {
    await seed(makeSprint());
    const spy = vi.spyOn(window.localStorage, "setItem");
    spy.mockImplementation(() => {
      throw new DOMException("Quota exceeded", "QuotaExceededError");
    });
    const { container } = render(<SprintExamRoom sprintId={SPRINT_ID} />);
    typeIn(container, "Booklet answer on a full device");
    expect(editorIn(container)).toHaveTextContent("Booklet answer on a full device");
    expect(
      within(container).getByText("Your drafts could not be saved on this device")
    ).toBeInTheDocument();

    spy.mockRestore();
    typeIn(container, "Booklet answer on a full device, and more");
    expect(stored().drafts[qid(1)].answer).toBe("Booklet answer on a full device, and more");
    expect(
      within(container).queryByText("Your drafts could not be saved on this device")
    ).toBeNull();
  });
});

describe("C4 deleting an essay while its booklet is open", () => {
  it("RED: a server copy blanked by essay deletion is kept as an OtherVersion in the open booklet", async () => {
    vi.useFakeTimers();
    const sprint = makeSprint(3, {
      drafts: {
        [qid(1)]: {
          questionId: qid(1),
          answer: "Deleted essay text that should be gone",
          scratchpad: "",
          highlights: [],
          flagged: false,
        },
      },
    });
    await seed(sprint);
    window.localStorage.setItem(
      getExamDraftKey(null, SPRINT_ID),
      JSON.stringify({
        drafts: sprint.drafts,
        remainingSeconds: 1700,
        unsynced: [],
      })
    );
    const { container } = render(<SprintExamRoom sprintId={SPRINT_ID} />);
    vi.mocked(api.updateSession).mockResolvedValue({
      session: {
        ...sprint,
        drafts: {
          [qid(1)]: {
            questionId: qid(1),
            answer: "",
            scratchpad: "",
            highlights: [],
            flagged: false,
          },
          [qid(2)]: {
            questionId: qid(2),
            answer: "New answer on Q2",
            scratchpad: "",
            highlights: [],
            flagged: false,
          },
        },
      },
    });

    openQuestionIn(container, 2);
    typeIn(container, "New answer on Q2");
    await act(() => vi.advanceTimersByTimeAsync(10_000));

    const versions = loadOtherVersions(null, SPRINT_ID);
    expect(versions.some((v) => v.answer.includes("Deleted essay text"))).toBe(false);
  });
});
