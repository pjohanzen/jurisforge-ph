import { describe, expect, it } from "vitest";
import {
  BAR_2027_DATES_NOTE,
  buildOnboardingPayload,
  getBarYearHint,
  getBarYearOptions,
  getDefaultTargetBarYear,
  isOnboardingBlockedRoute,
  shouldShowOnboarding,
} from "./onboarding-logic";

describe("onboarding bar year calculation", () => {
  it("returns this year and the next three years", () => {
    expect(getBarYearOptions(new Date("2026-12-24T12:00:00+08:00"))).toEqual([
      2026, 2027, 2028, 2029,
    ]);
  });

  it("defaults to next year after September 12", () => {
    expect(
      getDefaultTargetBarYear(new Date("2026-12-24T12:00:00+08:00"))
    ).toBe(2027);
    expect(
      getDefaultTargetBarYear(new Date("2027-09-13T09:00:00+08:00"))
    ).toBe(2028);
  });

  it("defaults to current year on or before September 12", () => {
    expect(
      getDefaultTargetBarYear(new Date("2027-03-15T12:00:00+08:00"))
    ).toBe(2027);
    expect(
      getDefaultTargetBarYear(new Date("2027-09-12T18:00:00+08:00"))
    ).toBe(2027);
  });

  it("shows the 2027 Philippine Bar dates note for 2027", () => {
    const hint = getBarYearHint(2027);
    expect(hint).toBe(BAR_2027_DATES_NOTE);
    expect(hint).toContain("September 5, 8, and 12, 2027");
    expect(getBarYearHint(2028)).toBeNull();
  });
});

describe("buildOnboardingPayload", () => {
  it("maps law students to LAW_SCHOOL mode with yearLevel and null targetBarYear", () => {
    const payload = buildOnboardingPayload({
      role: "law_student",
      yearLevel: "2L",
      targetBarYear: 2028,
      dailyGoal: 1,
      name: "  Maria Santos  ",
    });

    expect(payload).toEqual({
      role: "law_student",
      yearLevel: "2L",
      targetBarYear: null,
      defaultMode: "LAW_SCHOOL",
      dailyGoal: 1,
      name: "Maria Santos",
      onboardingCompleted: true,
    });
  });

  it("maps Bar reviewees to SC_BAR mode with targetBarYear and null yearLevel", () => {
    const payload = buildOnboardingPayload({
      role: "bar_reviewee",
      yearLevel: "4L",
      targetBarYear: 2027,
      dailyGoal: 5,
      name: "",
    });

    expect(payload).toEqual({
      role: "bar_reviewee",
      yearLevel: null,
      targetBarYear: 2027,
      defaultMode: "SC_BAR",
      dailyGoal: 5,
      name: "",
      onboardingCompleted: true,
    });
  });

  it("caps display name at 60 characters", () => {
    const payload = buildOnboardingPayload({
      role: "bar_reviewee",
      yearLevel: "4L",
      targetBarYear: 2027,
      dailyGoal: 3,
      name: "A".repeat(80),
    });
    expect(payload.name?.length).toBe(60);
  });
});

describe("onboarding route and visibility gates", () => {
  it("blocks public, exam, sprint, and review routes", () => {
    for (const path of [
      "/login",
      "/signup",
      "/reset-password",
      "/privacy",
      "/terms",
      "/auth/callback",
      "/exam/civil-001",
      "/sprint/abc",
      "/sprint/abc/review",
      "/review/123",
    ]) {
      expect(isOnboardingBlockedRoute(path)).toBe(true);
    }

    for (const path of ["/", "/subjects", "/practice-lab", "/progress", "/history", "/settings"]) {
      expect(isOnboardingBlockedRoute(path)).toBe(false);
    }
  });

  it("shows only once on allowed routes when onboardingCompleted is false", () => {
    expect(
      shouldShowOnboarding({
        pathname: "/",
        sessionStatus: "ready",
        mode: "live",
        hasUser: true,
        liveOnboardingCompleted: false,
        demoHasHydrated: true,
        demoOnboardingCompleted: true,
      })
    ).toBe(true);

    expect(
      shouldShowOnboarding({
        pathname: "/exam/civil-001",
        sessionStatus: "ready",
        mode: "live",
        hasUser: true,
        liveOnboardingCompleted: false,
        demoHasHydrated: true,
        demoOnboardingCompleted: false,
      })
    ).toBe(false);

    expect(
      shouldShowOnboarding({
        pathname: "/",
        sessionStatus: "ready",
        mode: "demo",
        hasUser: false,
        liveOnboardingCompleted: null,
        demoHasHydrated: true,
        demoOnboardingCompleted: false,
      })
    ).toBe(true);

    expect(
      shouldShowOnboarding({
        pathname: "/",
        sessionStatus: "ready",
        mode: "live",
        hasUser: true,
        liveOnboardingCompleted: true,
        demoHasHydrated: true,
        demoOnboardingCompleted: false,
      })
    ).toBe(false);
  });
});
