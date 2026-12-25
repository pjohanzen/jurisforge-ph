import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { MeResponse } from "@/lib/contracts/api";
import { PLAN_OFFERS } from "@/lib/billing/plans";
import { DEFAULT_PROFILE } from "@/lib/store";
import { PlanPanel } from "./PlanPanel";
import { PLAY_STORE_LIMITS_NOTE, UPGRADE_BILLING_NOTE } from "./upgrade-copy";

const mockCheckout = vi.fn();
let mockIsPlayStore = false;
let mockSession: { me: MeResponse; isDemo: boolean; isPro: boolean };

function makeMe(): MeResponse {
  return {
    mode: "live",
    user: { id: "user-1", email: "student@example.com" },
    profile: { ...DEFAULT_PROFILE },
    plan: { tier: "free", expiresAt: null },
    usage: {
      meters: {
        grade: { used: 0, limit: 6 },
        question: { used: 0, limit: 3 },
        study_pack: { used: 0, limit: 1 },
      },
      resetAt: "2026-12-25T16:00:00.000Z",
    },
    features: { ai: true, billing: true },
  };
}

vi.mock("@/components/session/SessionProvider", () => ({
  useSession: () => mockSession,
}));

vi.mock("@/lib/platform", () => ({
  useIsPlayStoreApp: () => mockIsPlayStore,
}));

vi.mock("@/lib/api/client", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api/client")>();
  return {
    ...actual,
    api: {
      ...actual.api,
      checkout: (...args: unknown[]) => mockCheckout(...args),
    },
  };
});

beforeEach(() => {
  vi.clearAllMocks();
  mockIsPlayStore = false;
  mockSession = { me: makeMe(), isDemo: false, isPro: false };
});

afterEach(() => {
  cleanup();
});

describe("PlanPanel billing channels", () => {
  it("shows PayMongo checkout buttons and calls api.checkout in live Web mode", async () => {
    mockCheckout.mockImplementation(() => new Promise(() => {}));
    const user = userEvent.setup();

    render(<PlanPanel />);

    expect(screen.getAllByRole("button")).toHaveLength(PLAN_OFFERS.length);
    expect(screen.queryByText(PLAY_STORE_LIMITS_NOTE)).not.toBeInTheDocument();
    expect(screen.getByText(UPGRADE_BILLING_NOTE)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Get 30 days" }));

    expect(mockCheckout).toHaveBeenCalledTimes(1);
    expect(mockCheckout).toHaveBeenCalledWith({ planKey: "pro_monthly" });
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /Opening checkout/ })).toBeDisabled();
    });
  });

  it("hides every PayMongo checkout trigger and shows the Play Store note in TWA mode", () => {
    mockIsPlayStore = true;

    render(<PlanPanel />);

    expect(screen.queryAllByRole("button")).toHaveLength(0);
    expect(screen.queryByText(/Get \d+ days/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Add \d+ days/)).not.toBeInTheDocument();
    expect(screen.queryByText(UPGRADE_BILLING_NOTE)).not.toBeInTheDocument();
    expect(screen.getByText(PLAY_STORE_LIMITS_NOTE)).toBeInTheDocument();
    expect(screen.getByRole("table")).toBeInTheDocument();
    expect(mockCheckout).not.toHaveBeenCalled();
  });
});
