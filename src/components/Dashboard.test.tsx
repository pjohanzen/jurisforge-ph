import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { MeResponse } from "@/lib/contracts/api";
import { DEFAULT_PROFILE, useStudyStore } from "@/lib/store";
import type { ExamSprintSession } from "@/lib/types/domain";
import Dashboard from "./Dashboard";

const mockPush = vi.fn();
const mockNotify = vi.fn();
const mockOpenGenerator = vi.fn();
const mockOpenUpgrade = vi.fn();
const mockCreateSession = vi.fn();
const mockQuestions = vi.fn();

let mockSessionState: {
  status: "loading" | "ready" | "error";
  me: MeResponse | null;
  isDemo: boolean;
  isPro: boolean;
  error: null;
  refresh: ReturnType<typeof vi.fn>;
  setMe: ReturnType<typeof vi.fn>;
  setUsage: ReturnType<typeof vi.fn>;
};

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush }),
}));

vi.mock("@/components/AppShell", () => ({
  StudyHeader: () => <header data-testid="study-header" />,
  useAppFeedback: () => ({
    notify: mockNotify,
    openSearch: vi.fn(),
    openGenerator: mockOpenGenerator,
  }),
}));

vi.mock("@/components/CodalDrawer", () => ({
  CodalDrawer: () => null,
}));

vi.mock("@/components/mascot/AlacMascotCoach", () => ({
  AlacMascotCoach: () => <div data-testid="alac-mascot-coach" />,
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
    openUpgrade: mockOpenUpgrade,
    closeUpgrade: vi.fn(),
    isOpen: false,
  }),
}));

vi.mock("@/components/session/SessionProvider", () => ({
  useSession: () => mockSessionState,
}));

vi.mock("@/lib/api/client", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api/client")>();
  return {
    ...actual,
    api: {
      ...actual.api,
      createSession: (...args: unknown[]) => mockCreateSession(...args),
      questions: (...args: unknown[]) => mockQuestions(...args),
    },
  };
});

function makeMe(overrides: Partial<MeResponse> = {}): MeResponse {
  return {
    mode: "live",
    user: { id: "user-1", email: "student@example.com" },
    profile: { ...DEFAULT_PROFILE },
    plan: { tier: "free", expiresAt: null },
    usage: {
      meters: {
        grade: { used: 2, limit: 6 },
        question: { used: 0, limit: 3 },
        study_pack: { used: 0, limit: 1 },
      },
      resetAt: "2026-12-25T16:00:00.000Z",
    },
    features: { ai: true, billing: true },
    ...overrides,
  };
}

describe("Dashboard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSessionState = {
      status: "ready",
      me: makeMe(),
      isDemo: false,
      isPro: false,
      error: null,
      refresh: vi.fn(),
      setMe: vi.fn(),
      setUsage: vi.fn(),
    };
    mockQuestions.mockResolvedValue({
      questions: [
        {
          id: "sc-2026-remedial-01",
          sourceType: "SC_BAR",
          sourceLabel: "2026 Bar · Remedial Law · Q1",
          spjiSubjectId: "remedial-ethics",
          subject: "Remedial Law",
          topic: "Rule 65 Certiorari",
          barYear: 2026,
          questionNumber: 1,
          preview: "The RTC denied a motion to dismiss...",
        },
      ],
      total: 1,
      years: [2026],
    });
    useStudyStore.setState({
      profile: { ...DEFAULT_PROFILE },
      attempts: [],
      customQuestions: [],
      sprints: [],
      packs: [],
      hasHydrated: true,
    });
  });

  it("shows empty states with no invented numbers for a brand-new user", () => {
    render(<Dashboard />);

    expect(
      screen.getByText("Your Bar metrics start with your first essay")
    ).toBeInTheDocument();
    expect(screen.getByText("No ALAC scores yet")).toBeInTheDocument();

    // No invented GWA, streak, or weakest pillar
    expect(screen.queryByText(/0\.0%/)).not.toBeInTheDocument();
    expect(screen.queryByText(/0d/)).not.toBeInTheDocument();
    expect(screen.queryByText(/7d/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Weakest/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Patrick/i)).not.toBeInTheDocument();
    expect(screen.queryByTestId("alac-mascot-coach")).not.toBeInTheDocument();

    // Daily AI essays left appears once, quietly
    expect(screen.getAllByText(/4 of 6 AI essays left today/i)).toHaveLength(1);
  });

  it("shows slim demo mode notice with link to /settings in demo mode", () => {
    mockSessionState = {
      ...mockSessionState,
      me: makeMe({ mode: "demo", user: null, profile: null }),
      isDemo: true,
    };

    render(<Dashboard />);

    expect(
      screen.getByText("Demo mode. Your work is saved only in this browser.")
    ).toBeInTheDocument();
    const settingsLink = screen.getByRole("link", { name: "Settings" });
    expect(settingsLink).toHaveAttribute("href", "/settings");
  });

  it("guards against double clicks when launching a 3-Question Bar Sprint", async () => {
    const user = userEvent.setup();
    let resolveSession!: (val: { session: ExamSprintSession }) => void;
    mockCreateSession.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveSession = resolve;
        })
    );

    render(<Dashboard />);

    const sprintBtn = screen.getByRole("button", {
      name: /3-Question Bar Sprint/i,
    });

    await user.click(sprintBtn);
    await user.click(sprintBtn);

    expect(mockCreateSession).toHaveBeenCalledTimes(1);
    expect(screen.getByText("Starting 3-Question Sprint…")).toBeInTheDocument();

    const created: ExamSprintSession = {
      id: "sprint-abc",
      title: "3-Question Bar Sprint",
      kind: "SPRINT_3",
      mode: "SC_BAR",
      questionIds: ["sc-2026-remedial-01"],
      totalTimeSeconds: 2160,
      remainingSeconds: 2160,
      drafts: {},
      status: "IN_PROGRESS",
      createdAt: "2026-12-24T08:00:00.000Z",
    };

    resolveSession({ session: created });

    await waitFor(() => {
      expect(mockPush).toHaveBeenCalledWith("/sprint/sprint-abc");
    });
    expect(
      useStudyStore.getState().sprints.some((s) => s.id === "sprint-abc")
    ).toBe(true);
  });

  it("warns before starting a 6-Subject Mini Mock on Free when fewer than 6 AI essays remain", async () => {
    const user = userEvent.setup();
    mockCreateSession.mockResolvedValueOnce({
      session: {
        id: "mock-6-1",
        title: "6-Subject Mini Mock Bar",
        kind: "MOCK_BAR_6",
        mode: "SC_BAR",
        questionIds: ["q1", "q2", "q3", "q4", "q5", "q6"],
        totalTimeSeconds: 4320,
        remainingSeconds: 4320,
        drafts: {},
        status: "IN_PROGRESS",
        createdAt: "2026-12-24T08:00:00.000Z",
      },
    });

    render(<Dashboard />);

    await user.click(
      screen.getByRole("button", { name: /6-Subject Mini Mock Bar/i })
    );

    expect(mockCreateSession).not.toHaveBeenCalled();
    expect(
      screen.getByText("Fewer than 6 AI essays left today")
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: "Start Mini Mock anyway" })
    );

    await waitFor(() => {
      expect(mockCreateSession).toHaveBeenCalledWith({
        kind: "MOCK_BAR_6",
        mode: "SC_BAR",
        focusSubjectId: undefined,
      });
    });
    expect(mockPush).toHaveBeenCalledWith("/sprint/mock-6-1");
  });
});
