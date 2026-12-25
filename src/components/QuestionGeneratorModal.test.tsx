import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ApiError } from "@/lib/api/client";
import { DEFAULT_PROFILE, useStudyStore } from "@/lib/store";
import type { UsageSnapshot } from "@/lib/contracts/api";
import type { ExamQuestion } from "@/lib/types/domain";
import { QuestionGeneratorModal } from "./QuestionGeneratorModal";

const mockPush = vi.fn();
const mockNotify = vi.fn();
const mockOpenUpgrade = vi.fn();
const mockSetUsage = vi.fn();
const mockGenerateQuestion = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush }),
}));

vi.mock("@/components/AppShell", () => ({
  useAppFeedback: () => ({
    notify: mockNotify,
    openSearch: vi.fn(),
    openGenerator: vi.fn(),
  }),
}));

vi.mock("@/components/billing/UpgradeProvider", () => ({
  useUpgrade: () => ({
    openUpgrade: mockOpenUpgrade,
    closeUpgrade: vi.fn(),
    isOpen: false,
  }),
}));

vi.mock("@/components/session/SessionProvider", () => ({
  useSession: () => ({
    status: "ready",
    me: null,
    isDemo: false,
    isPro: false,
    error: null,
    refresh: vi.fn(),
    setMe: vi.fn(),
    setUsage: mockSetUsage,
  }),
}));

vi.mock("@/lib/api/client", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api/client")>();
  return {
    ...actual,
    api: {
      ...actual.api,
      generateQuestion: (...args: unknown[]) => mockGenerateQuestion(...args),
    },
  };
});

const SAMPLE_USAGE: UsageSnapshot = {
  meters: {
    grade: { used: 1, limit: 6 },
    question: { used: 1, limit: 3 },
    study_pack: { used: 0, limit: 1 },
  },
  resetAt: "2026-12-25T16:00:00.000Z",
};

const GENERATED_QUESTION: ExamQuestion = {
  id: "gen-civil-123",
  spjiSubjectId: "civil",
  subject: "Civil Law",
  topic: "Double Sale under Art. 1544",
  yearLevel: "BAR",
  mode: "SC_BAR",
  difficulty: "CURVEBALL",
  cutOffLabel: "June 30, 2026 SC Bar Cut-Off",
  sourceType: "PRACTICE_LAB",
  sourceLabel: "AI-generated practice problem",
  factPattern: "Ana sold Lot 1 to Ben and then to Cara.",
  questionPrompt: "Who has a better right to Lot 1?",
  controllingDoctrines: [],
  materialFacts: ["Ana sold Lot 1 twice"],
  timeLimitSeconds: 720,
  isGenerated: true,
};

describe("QuestionGeneratorModal", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useStudyStore.setState({
      profile: { ...DEFAULT_PROFILE },
      attempts: [],
      customQuestions: [],
      sprints: [],
      packs: [],
      hasHydrated: true,
    });
  });

  it("shows honest copy without Bar/QuAMTO claims and keeps inputs on failure", async () => {
    const user = userEvent.setup();
    mockGenerateQuestion.mockRejectedValueOnce(
      new ApiError({
        code: "ai_unavailable",
        message: "AI service is temporarily unavailable. Please try again.",
        status: 502,
        retryable: true,
      })
    );

    render(
      <QuestionGeneratorModal
        open
        onClose={vi.fn()}
        defaultSubjectId="civil"
      />
    );

    expect(
      screen.getByText("An AI-written practice problem in the style of the Bar.")
    ).toBeInTheDocument();
    expect(screen.queryByText(/QuAMTO/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/2020/)).not.toBeInTheDocument();

    const topicInput = screen.getByLabelText("Topic or doctrine focus (optional)");
    await user.type(topicInput, "Builder in Good Faith Art. 448");
    await user.click(screen.getByLabelText("Curveball"));
    await user.click(screen.getByLabelText("Law School"));

    await user.click(
      screen.getByRole("button", { name: "Generate practice problem" })
    );

    await waitFor(() => {
      expect(
        screen.getByText(
          "AI service is temporarily unavailable. Please try again."
        )
      ).toBeInTheDocument();
    });

    // Inputs are preserved on failure
    expect(topicInput).toHaveValue("Builder in Good Faith Art. 448");
    expect(screen.getByLabelText("Curveball")).toBeChecked();
    expect(screen.getByLabelText("Law School")).toBeChecked();
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
  });

  it("opens upgrade dialog on quota_exceeded while keeping inputs", async () => {
    const user = userEvent.setup();
    const quotaErr = new ApiError({
      code: "quota_exceeded",
      message: "Daily practice problem limit reached.",
      status: 429,
      retryable: false,
      detail: {
        code: "quota_exceeded",
        message: "Daily practice problem limit reached.",
        retryable: false,
        kind: "question",
        used: 3,
        limit: 3,
      },
    });
    mockGenerateQuestion.mockRejectedValueOnce(quotaErr);

    render(
      <QuestionGeneratorModal
        open
        onClose={vi.fn()}
        defaultSubjectId="criminal"
      />
    );

    const topicInput = screen.getByLabelText("Topic or doctrine focus (optional)");
    await user.type(topicInput, "Self-Defense Art. 11");
    await user.click(
      screen.getByRole("button", { name: "Generate practice problem" })
    );

    await waitFor(() => {
      expect(mockOpenUpgrade).toHaveBeenCalledWith(quotaErr);
    });
    expect(topicInput).toHaveValue("Self-Defense Art. 11");
  });

  it("saves the generated question and navigates to /exam/{id} on success", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    mockGenerateQuestion.mockResolvedValueOnce({
      question: GENERATED_QUESTION,
      usage: SAMPLE_USAGE,
    });

    render(
      <QuestionGeneratorModal
        open
        onClose={onClose}
        defaultSubjectId="civil"
      />
    );

    await user.click(
      screen.getByRole("button", { name: "Generate practice problem" })
    );

    await waitFor(() => {
      expect(mockPush).toHaveBeenCalledWith("/exam/gen-civil-123");
    });
    expect(mockSetUsage).toHaveBeenCalledWith(SAMPLE_USAGE);
    expect(onClose).toHaveBeenCalled();
    expect(
      useStudyStore.getState().customQuestions.some((q) => q.id === "gen-civil-123")
    ).toBe(true);
  });
});
