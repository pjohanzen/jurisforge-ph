import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ReviewView from "@/components/ReviewView";
import { stubWebStorage } from "@/components/exam/ExamTestStorage";
import { loadRewriteDraft } from "@/components/exam/draft-storage";
import { ApiError, api } from "@/lib/api/client";
import { getFallbackEvaluation } from "@/lib/exam-utils";
import { useStudyStore } from "@/lib/store";
import type { ExamAttempt } from "@/lib/types/domain";

const push = vi.fn();

vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("@/components/AppShell", () => ({
  useAppFeedback: () => ({ notify: vi.fn() }),
}));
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
    me: { mode: "demo", user: null },
    error: null,
    refresh: vi.fn(),
    setUsage: vi.fn(),
  }),
}));
vi.mock("@/lib/api/client", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api/client")>();
  return { ...actual, api: { question: vi.fn(), questions: vi.fn(), grade: vi.fn() } };
});

const ORIGINAL: ExamAttempt = {
  id: "6b0f2f0a-6a55-4c55-9f0e-2b7f1f9f2a11",
  questionId: "civil-001",
  answer: "No. The original answer.",
  scratchpad: "",
  highlights: [],
  timeSpentSeconds: 300,
  evaluation: { ...getFallbackEvaluation("No. The original answer."), source: "local_check" },
  createdAt: "2026-12-24T00:00:00.000Z",
};

const rewriteBox = () => screen.getByRole("textbox", { name: "Revised answer" });
const regrade = () => fireEvent.click(screen.getByRole("button", { name: /Re-grade rewrite/ }));

beforeEach(async () => {
  stubWebStorage();
  vi.clearAllMocks();
  await useStudyStore.getState().switchUser(null);
  useStudyStore.getState().saveAttempt(ORIGINAL);
});

afterEach(cleanup);

describe("ReviewView", () => {
  it("shows not found for an unknown attempt and grades nothing", () => {
    render(<ReviewView attemptId="demo-civil-001" />);
    expect(screen.getByText("We could not find that review")).toBeInTheDocument();
    expect(api.grade).not.toHaveBeenCalled();
  });

  it("labels a local check as a demo check", () => {
    render(<ReviewView attemptId={ORIGINAL.id} />);
    expect(
      screen.getByText("Demo check only. This looks at structure, not legal correctness.")
    ).toBeInTheDocument();
  });

  it("re-grades as a new attempt and leaves the original unchanged", async () => {
    vi.mocked(api.grade).mockImplementation(async (body) => ({
      attempt: {
        ...ORIGINAL,
        id: body.attemptId,
        answer: body.answer,
        evaluation: getFallbackEvaluation(body.answer),
      },
      usage: { meters: {} as never, resetAt: "" },
    }));
    render(<ReviewView attemptId={ORIGINAL.id} />);
    fireEvent.change(rewriteBox(), { target: { value: "No. A better answer." } });
    regrade();

    await waitFor(() => expect(push).toHaveBeenCalled());
    const sent = vi.mocked(api.grade).mock.calls[0][0];
    expect(sent.attemptId).not.toBe(ORIGINAL.id);
    expect(sent.parentAttemptId).toBe(ORIGINAL.id);
    const { attempts } = useStudyStore.getState();
    expect(attempts.find((a) => a.id === ORIGINAL.id)?.answer).toBe(ORIGINAL.answer);
    expect(attempts.find((a) => a.id === sent.attemptId)).toMatchObject({
      parentAttemptId: ORIGINAL.id,
      previousScore: ORIGINAL.evaluation!.total_score,
    });
    expect(loadRewriteDraft(null, ORIGINAL.id)).toBeNull();
  });

  it("keeps the rewrite through a failure and a refresh, and reuses its attemptId", async () => {
    vi.mocked(api.grade).mockRejectedValue(
      new ApiError({ code: "ai_timeout", message: "The grader timed out.", status: 504, retryable: true })
    );
    const first = render(<ReviewView attemptId={ORIGINAL.id} />);
    fireEvent.change(rewriteBox(), { target: { value: "No. Work in progress." } });
    regrade();
    expect(await screen.findByText("The grader timed out.")).toBeInTheDocument();
    expect(useStudyStore.getState().attempts).toHaveLength(1);
    first.unmount();

    render(<ReviewView attemptId={ORIGINAL.id} />);
    expect(rewriteBox()).toHaveValue("No. Work in progress.");
    regrade();
    await waitFor(() => expect(api.grade).toHaveBeenCalledTimes(2));
    const calls = vi.mocked(api.grade).mock.calls;
    expect(calls[1][0].attemptId).toBe(calls[0][0].attemptId);
  });

  it("never renders an error body as a grade", async () => {
    vi.mocked(api.grade).mockResolvedValue({ error: { message: "boom" } } as never);
    render(<ReviewView attemptId={ORIGINAL.id} />);
    fireEvent.change(rewriteBox(), { target: { value: "No. Another try." } });
    regrade();
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(useStudyStore.getState().attempts).toHaveLength(1);
    expect(push).not.toHaveBeenCalled();
  });

  it("labels an AI study answer when the question has no suggested answer", async () => {
    vi.mocked(api.question).mockResolvedValue({
      question: {
        ...useStudyStore.getState().resolveQuestion("civil-001")!,
        id: "sc-2025-civil-01",
        sourceType: "SC_BAR",
        suggestedAnswer: undefined,
      },
    });
    vi.mocked(api.questions).mockResolvedValue({ questions: [], total: 0, years: [] });
    useStudyStore.getState().saveAttempt({
      ...ORIGINAL,
      questionId: "sc-2025-civil-01",
      evaluation: { ...ORIGINAL.evaluation!, source: "ai", model_answer: "Model text." },
    });
    render(<ReviewView attemptId={ORIGINAL.id} />);
    fireEvent.click(await screen.findByRole("button", { name: "AI study answer" }));
    expect(
      screen.getByText("AI study answer. Not an official Supreme Court answer.")
    ).toBeInTheDocument();
    expect(screen.getByText("Model text.")).toBeInTheDocument();
  });
});
