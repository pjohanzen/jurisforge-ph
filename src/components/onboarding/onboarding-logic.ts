import { LIMITS, type UpdateProfileRequest } from "@/lib/contracts/api";
import type { DailyGoal, StudentRole, YearLevel } from "@/lib/types/domain";

export interface OnboardingAnswers {
  role: StudentRole;
  yearLevel: YearLevel;
  targetBarYear: number;
  dailyGoal: DailyGoal;
  name: string;
}

export const BAR_2027_DATES_NOTE =
  "The 2027 Philippine Bar Examinations are scheduled for September 5, 8, and 12, 2027.";

function getManilaYearMonthDay(now: Date): { year: number; month: number; day: number } {
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Manila",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(now);
    const year = Number(parts.find((p) => p.type === "year")?.value);
    const month = Number(parts.find((p) => p.type === "month")?.value);
    const day = Number(parts.find((p) => p.type === "day")?.value);
    if (Number.isFinite(year) && Number.isFinite(month) && Number.isFinite(day)) {
      return { year, month, day };
    }
  } catch {
    // Fall back to local date parts
  }
  return {
    year: now.getFullYear(),
    month: now.getMonth() + 1,
    day: now.getDate(),
  };
}

/**
 * Returns this calendar year (in Asia/Manila) and the next three years.
 */
export function getBarYearOptions(now: Date = new Date()): number[] {
  const { year } = getManilaYearMonthDay(now);
  return [year, year + 1, year + 2, year + 3];
}

/**
 * Defaults to the next upcoming Philippine Bar examination year.
 * The Bar exams run in September (for 2027: September 5, 8, and 12, 2027),
 * so after September 12 we default to the following year.
 */
export function getDefaultTargetBarYear(now: Date = new Date()): number {
  const { year, month, day } = getManilaYearMonthDay(now);
  if (month > 9 || (month === 9 && day > 12)) {
    return year + 1;
  }
  return year;
}

export function getBarYearHint(year: number): string | null {
  if (year === 2027) {
    return BAR_2027_DATES_NOTE;
  }
  return null;
}

export function buildOnboardingPayload(answers: OnboardingAnswers): UpdateProfileRequest {
  const isStudent = answers.role === "law_student";
  return {
    role: answers.role,
    yearLevel: isStudent ? answers.yearLevel : null,
    targetBarYear: isStudent ? null : answers.targetBarYear,
    defaultMode: isStudent ? "LAW_SCHOOL" : "SC_BAR",
    dailyGoal: answers.dailyGoal,
    name: answers.name.trim().slice(0, LIMITS.nameChars),
    onboardingCompleted: true,
  };
}

const PUBLIC_EXACT_ROUTES = new Set([
  "/login",
  "/signup",
  "/reset-password",
  "/privacy",
  "/terms",
]);

const BLOCKED_PREFIXES = [
  "/auth/",
  "/exam/",
  "/sprint/",
  "/review/",
];

/**
 * Onboarding must never appear on public pages or during an exam, sprint, or review.
 */
export function isOnboardingBlockedRoute(pathname: string | null | undefined): boolean {
  const clean = pathname ?? "/";
  if (PUBLIC_EXACT_ROUTES.has(clean)) return true;
  if (clean === "/auth" || clean === "/exam" || clean === "/sprint" || clean === "/review") {
    return true;
  }
  return BLOCKED_PREFIXES.some((prefix) => clean.startsWith(prefix));
}

export function shouldShowOnboarding(params: {
  pathname: string | null | undefined;
  sessionStatus: "loading" | "ready" | "error";
  mode: "live" | "demo" | null;
  hasUser: boolean;
  liveOnboardingCompleted: boolean | null;
  demoHasHydrated: boolean;
  demoOnboardingCompleted: boolean;
}): boolean {
  if (params.sessionStatus !== "ready") return false;
  if (isOnboardingBlockedRoute(params.pathname)) return false;

  if (params.mode === "live") {
    return params.hasUser && params.liveOnboardingCompleted === false;
  }
  if (params.mode === "demo") {
    return params.demoHasHydrated && params.demoOnboardingCompleted === false;
  }
  return false;
}
