/**
 * D2 client review. Each test passes on the code as it is and shows the defect.
 * Once a finding is fixed its test must fail; the line to flip is marked FIXED.
 * Fixtures copied from src/components/SprintExamRoom.test.tsx.
 */
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import SprintExamRoom from "@/components/SprintExamRoom";
import { stubWebStorage } from "@/components/exam/ExamTestStorage";
import { getExamDraftKey } from "@/components/exam/draft-storage";
import { api } from "@/lib/api/client";
import { updateSessionRequestSchema } from "@/lib/contracts/api";
import { saveSprintDraft, toSprintItem } from "@/components/exam/SprintDraftStorage";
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
    api: { grade: vi.fn(), updateSession: vi.fn(), library: vi.fn(), question: vi.fn() },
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

const editor = () => screen.getByRole("textbox", { name: "Your answer" });

function type(text: string) {
  const node = editor();
  node.textContent = text;
  fireEvent.input(node);
}

function openQuestion(n: number) {
  fireEvent.click(screen.getAllByRole("button", { name: new RegExp(`^Q${n}\\b`) })[0]);
}

const stored = (userId: string | null = null) =>
  JSON.parse(window.localStorage.getItem(getExamDraftKey(userId, SPRINT_ID)) ?? "null");

async function seed(sprint: ExamSprintSession, userId: string | null = null) {
  await useStudyStore.getState().switchUser(userId);
  useStudyStore.getState().addSession(sprint);
}

beforeEach(async () => {
  stubWebStorage();
  vi.clearAllMocks();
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

describe("D2-04 two tabs or devices on one booklet", () => {
  it("an idle older tab erases unsynced writing saved by another tab", async () => {
    vi.useFakeTimers();
    h.isDemo = true;
    await seed(makeSprint());
    render(<SprintExamRoom sprintId={SPRINT_ID} />); // tab A, never typed in
    // Tab B types and closes. This is exactly what its persist() writes.
    saveSprintDraft(null, SPRINT_ID, {
      drafts: { [qid(1)]: { ...toSprintItem(qid(1), null), answer: "Written in tab B" } },
      remainingSeconds: 1500,
      unsynced: [qid(1)],
    });

    // One second at a time, so the room renders every tick as it does in a browser.
    for (let i = 0; i < 6; i += 1) await act(() => vi.advanceTimersByTimeAsync(1_000));

    // FIXED: "Written in tab B", still listed as unsynced.
    expect(stored().drafts[qid(1)].answer).toBe("Written in tab B");
    expect(stored().unsynced).toEqual([qid(1)]);
  });

  it("saving question 2 also sends this tab's stale copy of question 1 to the account", async () => {
    vi.useFakeTimers();
    const sprint = makeSprint();
    await seed(sprint);
    vi.mocked(api.updateSession).mockResolvedValue({ session: sprint });
    render(<SprintExamRoom sprintId={SPRINT_ID} />);
    openQuestion(2);
    type("Only question 2 changed here");
    await act(() => vi.advanceTimersByTimeAsync(10_000));

    const sent = vi.mocked(api.updateSession).mock.calls.at(-1)![1].drafts!;
    expect(sent[qid(2)].answer).toBe("Only question 2 changed here");
    // FIXED: only question 2 is sent.
    expect(Object.keys(sent)).toEqual([qid(2)]);
    expect(sent[qid(1)]).toBeUndefined();
  });
});

describe("D2-09 one answer over the limit stops the whole booklet saving", () => {
  it("builds a request the server must refuse, so question 2 is not saved either", async () => {
    vi.useFakeTimers();
    const sprint = makeSprint();
    await seed(sprint);
    vi.mocked(api.updateSession).mockResolvedValue({ session: sprint });
    render(<SprintExamRoom sprintId={SPRINT_ID} />);
    type("x".repeat(12_001));
    openQuestion(2);
    type("A normal answer");
    await act(() => vi.advanceTimersByTimeAsync(10_000));

    const body = vi.mocked(api.updateSession).mock.calls.at(-1)![1];
    expect(body.drafts![qid(2)].answer).toBe("A normal answer");
    // FIXED: the request is valid and carries question 2.
    expect(updateSessionRequestSchema.safeParse(body).success).toBe(true);
    expect(body.drafts![qid(1)]).toBeUndefined();
  });
});
