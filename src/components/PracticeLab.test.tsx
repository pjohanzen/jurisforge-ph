import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { stubWebStorage } from "@/components/exam/ExamTestStorage";
import { ApiError } from "@/lib/api/client";
import { DEFAULT_PROFILE, useStudyStore } from "@/lib/store";
import type { StudyPack } from "@/lib/types/domain";
import {
  LEGACY_PRACTICE_LAB_IMPORTED_KEY,
  LEGACY_PRACTICE_LAB_KEY,
} from "@/components/study/study-helpers";
import { PracticeLab } from "./PracticeLab";

const mockPush = vi.fn();
const mockNotify = vi.fn();
const mockOpenUpgrade = vi.fn();
const mockSetUsage = vi.fn();
const mockGenerateStudyPack = vi.fn();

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

vi.mock("@/components/billing/UpgradeProvider", () => ({
  useUpgrade: () => ({
    openUpgrade: mockOpenUpgrade,
    closeUpgrade: vi.fn(),
    isOpen: false,
  }),
}));

vi.mock("@/components/mascot/MascotProvider", () => ({
  useMascot: () => ({
    setMascotState: vi.fn(),
    react: vi.fn(),
    setInlineVisible: vi.fn(),
    addEnergy: vi.fn(),
    showCompanion: false,
    hydrated: true,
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
      generateStudyPack: (...args: unknown[]) => mockGenerateStudyPack(...args),
    },
  };
});

const LEGACY_PACK: StudyPack = {
  id: "legacy-pack-1",
  createdAt: "2026-11-10T10:00:00.000Z",
  subject: "Obligations and Contracts",
  spjiSubjectId: "civil",
  coverage: "Fortuitous Event and Mora",
  source: "local_demo",
  doctrines: [
    {
      id: "doc-1",
      title: "Fortuitous Event (Art. 1174)",
      legalBasis: "Civil Code Art. 1174",
      coreRule: "No person shall be responsible for events that could not be foreseen.",
      elements: ["Independent of human will", "Unforeseen or inevitable"],
      testPrompt: "State the general rule under Art. 1174.",
      testAnswer: "No liability for fortuitous events absent exceptions.",
    },
  ],
  flashcards: [
    {
      id: "card-1",
      category: "Codal",
      front: "What article governs fortuitous events?",
      back: "Article 1174 of the Civil Code.",
      legalBasis: "Civil Code Art. 1174",
    },
  ],
  practiceQuestions: [
    {
      id: "pq-1",
      topic: "Fortuitous Event",
      prompt:
        "A typhoon sank the carrier delivering generic rice. Is the seller excused from delivery? Explain.",
      keyIssues: ["Genus nunquam perit", "Art. 1263 Civil Code"],
      suggestedAlacSummary: "No. A generic obligation is not extinguished by loss.",
    },
  ],
};

describe("PracticeLab", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    stubWebStorage();
    useStudyStore.setState({
      profile: { ...DEFAULT_PROFILE },
      attempts: [],
      customQuestions: [],
      sprints: [],
      packs: [],
      hasHydrated: true,
    });
  });

  it("renders empty state when a user has zero study packs", () => {
    render(<PracticeLab />);

    expect(screen.getByText("Build your first study pack")).toBeInTheDocument();
    expect(screen.queryByText(/QuAMTO/i)).not.toBeInTheDocument();
  });

  it("imports legacy packs and progress from the old localStorage key once", async () => {
    localStorage.setItem(
      LEGACY_PRACTICE_LAB_KEY,
      JSON.stringify({
        packs: [LEGACY_PACK],
        activePackId: LEGACY_PACK.id,
        progressByPack: {
          [LEGACY_PACK.id]: {
            doctrineStatus: { "doc-1": "remembered" },
            masteredCardIds: ["card-1"],
          },
        },
      })
    );

    const { unmount } = render(<PracticeLab />);

    await waitFor(() => {
      expect(useStudyStore.getState().packs).toHaveLength(1);
    });

    const imported = useStudyStore.getState().packs[0];
    expect(imported.id).toBe("legacy-pack-1");
    expect(imported.progress?.masteredDoctrineIds).toEqual(["doc-1"]);
    expect(imported.progress?.flashcardRatings).toEqual({ "card-1": "good" });
    expect(
      screen.getByText("Demo pack from the built-in question bank")
    ).toBeInTheDocument();
    expect(localStorage.getItem(LEGACY_PRACTICE_LAB_IMPORTED_KEY)).toBe("1");

    // Delete the imported pack, remount, and confirm legacy packs are not re-imported
    unmount();
    useStudyStore.getState().deletePack("legacy-pack-1");
    expect(useStudyStore.getState().packs).toHaveLength(0);

    render(<PracticeLab />);
    expect(useStudyStore.getState().packs).toHaveLength(0);
    expect(screen.getByText("Build your first study pack")).toBeInTheDocument();
  });

  it("preserves coverage text on failure and opens Exam Room with PRACTICE_LAB metadata", async () => {
    const user = userEvent.setup();
    useStudyStore.setState({ packs: [LEGACY_PACK] });

    mockGenerateStudyPack.mockRejectedValueOnce(
      new ApiError({
        code: "ai_timeout",
        message: "Study pack generation timed out. Try again.",
        status: 504,
        retryable: true,
      })
    );

    render(<PracticeLab />);

    const coverageBox = screen.getByLabelText("Topic or recit coverage");
    await user.type(coverageBox, "Double Sale Art. 1544 and Rescission Art. 1191");
    await user.click(
      screen.getByRole("button", { name: "Generate study pack" })
    );

    await waitFor(() => {
      expect(
        screen.getByText("Study pack generation timed out. Try again.")
      ).toBeInTheDocument();
    });
    expect(coverageBox).toHaveValue(
      "Double Sale Art. 1544 and Rescission Art. 1191"
    );

    // Switch to Practice Questions and click Answer in Exam Room
    await user.click(screen.getByRole("button", { name: /Practice Questions/i }));
    await user.click(
      screen.getByRole("button", { name: /Answer in Exam Room/i })
    );

    const savedQ = useStudyStore
      .getState()
      .customQuestions.find((q) => q.id === "pq-1");
    expect(savedQ).toBeDefined();
    expect(savedQ?.sourceType).toBe("PRACTICE_LAB");
    expect(savedQ?.sourceLabel).toBe("AI-generated practice problem");
    expect(mockPush).toHaveBeenCalledWith("/exam/pq-1");
  });
});
