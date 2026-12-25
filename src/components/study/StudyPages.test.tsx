import { afterEach, describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DEFAULT_PROFILE, useStudyStore } from "@/lib/store";
import type { ExamAttempt } from "@/lib/types/domain";
import { ProgressView } from "./ProgressView";
import { HistoryView } from "./HistoryView";
import { PastBarQuestionsBrowser } from "./PastBarQuestionsBrowser";

const mockPush = vi.fn();
const mockNotify = vi.fn();
const mockQuestions = vi.fn();
const mockCreateSession = vi.fn();

let mockIsDemo = false;

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush }),
}));

vi.mock("@/components/AppShell", () => ({
  StudyHeader: () => <header data-testid="study-header" />,
  useAppFeedback: () => ({
    notify: mockNotify,
    openSearch: vi.fn(),
    openGenerator: vi.fn(),
  }),
}));

vi.mock("@/components/mascot/MascotProvider", () => ({
  useMascot: () => ({
    showCompanion: false,
    hydrated: true,
    setInlineVisible: vi.fn(),
    react: vi.fn(),
    addEnergy: vi.fn(),
    setMascotState: vi.fn(),
  }),
}));

vi.mock("@/components/billing/UpgradeProvider", () => ({
  useUpgrade: () => ({
    openUpgrade: vi.fn(),
    closeUpgrade: vi.fn(),
    isOpen: false,
  }),
}));

vi.mock("@/components/session/SessionProvider", () => ({
  useSession: () => ({
    status: "ready",
    me: null,
    isDemo: mockIsDemo,
    isPro: false,
    error: null,
    refresh: vi.fn(),
    setMe: vi.fn(),
    setUsage: vi.fn(),
  }),
}));

vi.mock("@/lib/api/client", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api/client")>();
  return {
    ...actual,
    api: {
      ...actual.api,
      questions: (...args: unknown[]) => mockQuestions(...args),
      createSession: (...args: unknown[]) => mockCreateSession(...args),
    },
  };
});

function makeAttempt(overrides: Partial<ExamAttempt> = {}): ExamAttempt {
  return {
    id: "attempt-1",
    questionId: "civil-001",
    answer: "No, under Civil Code Art. 1544 the first possessor in good faith prevails.",
    scratchpad: "",
    highlights: [],
    timeSpentSeconds: 480,
    mode: "SC_BAR",
    createdAt: "2026-12-24T04:00:00.000Z",
    evaluation: {
      total_score: 8.0,
      source: "ai",
      categorical_answer: { score: 2.0, status: "PASS", feedback: "Clear." },
      legal_basis: {
        score: 2.4,
        status: "PASS",
        cited_correctly: ["Civil Code Art. 1544"],
        missing_or_inaccurate: [],
        feedback: "Good.",
      },
      application: {
        score: 2.8,
        status: "PASS",
        spotted_facts: [],
        missed_material_facts: [],
        feedback: "Solid.",
      },
      conclusion: { score: 0.8, status: "PASS", feedback: "Crisp." },
      bar_examiner_overall_note: "Good job.",
      improved_version_preserving_voice: "",
    },
    ...overrides,
  };
}

describe("ProgressView", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockIsDemo = false;
    mockQuestions.mockResolvedValue({ questions: [], total: 0, years: [] });
    useStudyStore.setState({
      profile: { ...DEFAULT_PROFILE },
      attempts: [],
      customQuestions: [],
      sprints: [],
      packs: [],
      hasHydrated: true,
    });
  });

  it("shows empty state with no invented numbers when user has zero attempts", () => {
    render(<ProgressView />);

    expect(screen.getByText("No graded essays yet")).toBeInTheDocument();
    expect(screen.queryByText(/0\.0%/)).not.toBeInTheDocument();
    expect(screen.queryByText(/study streak/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Predicted SC Bar GWA/i)).not.toBeInTheDocument();
  });

  it("excludes local_check attempts from averages in live mode and labels them in demo mode", () => {
    const aiCivil = makeAttempt({
      id: "ai-civil",
      questionId: "civil-001", // Civil Law = 20% weight
    });
    const localCriminal = makeAttempt({
      id: "local-crim",
      questionId: "criminal-001", // Criminal Law = 10% weight
      evaluation: {
        ...makeAttempt().evaluation!,
        total_score: 2.0,
        source: "local_check",
      },
    });

    useStudyStore.setState({ attempts: [aiCivil, localCriminal] });

    // Live mode: excludes local_check (2.0 / 20%) so average is strictly Civil Law 80.0% across 20% weight
    mockIsDemo = false;
    const { rerender } = render(<ProgressView />);
    expect(screen.getByText("80.0")).toBeInTheDocument();
    expect(screen.getByText(/20% of 100% Bar weight covered/)).toBeInTheDocument();
    expect(
      screen.getByText(/1 local structural check is excluded from these live averages/i)
    ).toBeInTheDocument();

    // Demo mode: includes local_check and labels it clearly
    // Weighted average = (80*20 + 20*10) / 30 = 1800 / 30 = 60.0% across 30% weight
    mockIsDemo = true;
    rerender(<ProgressView />);
    expect(screen.getByText("60.0")).toBeInTheDocument();
    expect(screen.getByText(/30% of 100% Bar weight covered/)).toBeInTheDocument();
    expect(
      screen.getByText(/Demo mode: averages below include local structural checks/i)
    ).toBeInTheDocument();
  });
});

describe("HistoryView", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockIsDemo = false;
    mockQuestions.mockResolvedValue({ questions: [], total: 0, years: [] });
    useStudyStore.setState({
      profile: { ...DEFAULT_PROFILE },
      attempts: [],
      customQuestions: [],
      sprints: [],
      packs: [],
      hasHydrated: true,
    });
  });

  it("shows empty state with no numbers when empty", () => {
    render(<HistoryView />);
    expect(
      screen.getByText("No essays or sprint booklets yet")
    ).toBeInTheDocument();
  });

  it("groups rewrites with their parentAttemptId and confirms deletion in a Dialog", async () => {
    const user = userEvent.setup();
    const original = makeAttempt({
      id: "orig-1",
      questionId: "civil-001",
      createdAt: "2026-12-23T08:00:00.000Z",
    });
    const rewrite = makeAttempt({
      id: "rw-1",
      questionId: "civil-001",
      parentAttemptId: "orig-1",
      previousScore: 8.0,
      createdAt: "2026-12-24T08:00:00.000Z",
      evaluation: {
        ...makeAttempt().evaluation!,
        total_score: 9.2,
      },
    });
    useStudyStore.setState({ attempts: [rewrite, original] });

    render(<HistoryView />);

    expect(screen.getByText("Rewrite 1")).toBeInTheDocument();
    expect(screen.getByText("+1.2")).toBeInTheDocument();

    // Clicking delete opens confirming Dialog rather than deleting immediately
    await user.click(screen.getByRole("button", { name: "Delete essay" }));
    expect(screen.getByText("Delete this essay")).toBeInTheDocument();
    expect(useStudyStore.getState().attempts).toHaveLength(2);

    const dialog = screen.getByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: "Delete essay" }));
    expect(useStudyStore.getState().attempts).toHaveLength(1);
    expect(useStudyStore.getState().attempts[0].id).toBe("rw-1");
  });
});

describe("PastBarQuestionsBrowser", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.history.replaceState(null, "", "/subjects");
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("lists past Bar questions from api.questions and syncs filters to the URL", async () => {
    const user = userEvent.setup();
    mockQuestions.mockResolvedValue({
      questions: [
        {
          id: "sc-2026-civil-01",
          sourceType: "SC_BAR",
          sourceLabel: "2026 Bar · Civil Law · Q1",
          spjiSubjectId: "civil",
          subject: "Civil Law",
          topic: "Property",
          barYear: 2026,
          questionNumber: 1,
          preview: "Juan built a house on Maria's titled lot in good faith...",
        },
      ],
      total: 1,
      years: [2026, 2025],
    });

    render(<PastBarQuestionsBrowser />);

    await waitFor(() => {
      expect(screen.getByText("2026 Bar · Civil Law · Q1")).toBeInTheDocument();
    });

    const link = screen.getByRole("link", { name: /2026 Bar · Civil Law · Q1/i });
    expect(link).toHaveAttribute("href", "/exam/sc-2026-civil-01");

    await user.selectOptions(screen.getByLabelText("Subject"), "civil");
    await user.selectOptions(screen.getByLabelText("Bar year"), "2026");

    await waitFor(() => {
      expect(window.location.search).toContain("subject=civil");
      expect(window.location.search).toContain("year=2026");
    });
  });

  it("shows a content note in note mode and hides the flagged row in hide mode", async () => {
    const sensitiveRow = {
      id: "sc-2024-criminal-20",
      sourceType: "SC_BAR" as const,
      sourceLabel: "2024 Bar · Criminal Law · Q20",
      spjiSubjectId: "criminal" as const,
      subject: "CRIMINAL LAW",
      topic: "Question 20",
      barYear: 2024,
      questionNumber: 20,
      preview: "AAA executed a sworn complaint-affidavit...",
    };
    const normalRow = {
      id: "sc-2024-criminal-19",
      sourceType: "SC_BAR" as const,
      sourceLabel: "2024 Bar · Criminal Law · Q19",
      spjiSubjectId: "criminal" as const,
      subject: "CRIMINAL LAW",
      topic: "Question 19",
      barYear: 2024,
      questionNumber: 19,
      preview: "A separate criminal question...",
    };

    vi.stubEnv("NEXT_PUBLIC_SENSITIVE_QUESTIONS", "note");
    mockQuestions.mockResolvedValue({
      questions: [normalRow, sensitiveRow],
      total: 2,
      years: [2024],
    });
    const noteView = render(<PastBarQuestionsBrowser />);
    expect(
      await screen.findByText(
        "Content note: this question involves the sexual abuse of a minor."
      )
    ).toBeInTheDocument();
    expect(screen.getByText("2024 Bar · Criminal Law · Q20")).toBeInTheDocument();
    noteView.unmount();

    vi.stubEnv("NEXT_PUBLIC_SENSITIVE_QUESTIONS", "hide");
    mockQuestions.mockResolvedValue({
      questions: [normalRow, sensitiveRow],
      total: 2,
      years: [2024],
    });
    render(<PastBarQuestionsBrowser />);
    await waitFor(() => {
      expect(screen.getByText("2024 Bar · Criminal Law · Q19")).toBeInTheDocument();
    });
    expect(screen.queryByText("2024 Bar · Criminal Law · Q20")).not.toBeInTheDocument();
    expect(screen.queryByText(/Content note:/)).not.toBeInTheDocument();
    expect(screen.getByText("1 question")).toBeInTheDocument();
  });
});
