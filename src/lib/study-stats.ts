import type { ExamAttempt } from "@/lib/types/domain";

const MANILA_OFFSET_MS = 8 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Returns the YYYY-MM-DD calendar date in Asia/Manila (UTC+8, no DST).
 * Returns null if the input cannot be parsed as a valid date.
 */
export function toManilaDateKey(input: Date | string | number): string | null {
  const date = input instanceof Date ? input : new Date(input);
  const time = date.getTime();
  if (Number.isNaN(time)) return null;

  const shifted = new Date(time + MANILA_OFFSET_MS);
  const year = shifted.getUTCFullYear();
  const month = String(shifted.getUTCMonth() + 1).padStart(2, "0");
  const day = String(shifted.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/** Shifts a Manila YYYY-MM-DD key backwards by `days` calendar days. */
function subtractManilaDays(dateKey: string, days: number): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const utcMidnight = Date.UTC(y, m - 1, d) - days * DAY_MS;
  const shifted = new Date(utcMidnight);
  const year = shifted.getUTCFullYear();
  const month = String(shifted.getUTCMonth() + 1).padStart(2, "0");
  const day = String(shifted.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Counts how many attempts fall on the current Asia/Manila calendar day.
 */
export function computeTodayCount(
  attempts: ExamAttempt[],
  now: Date = new Date()
): number {
  const todayKey = toManilaDateKey(now);
  if (!todayKey) return 0;

  let count = 0;
  for (const attempt of attempts) {
    if (toManilaDateKey(attempt.createdAt) === todayKey) {
      count += 1;
    }
  }
  return count;
}

/**
 * Computes the current consecutive-day study streak in Asia/Manila time.
 * A streak stays active if the student practiced today or yesterday (before
 * midnight Manila time expires the current day). Returns 0 when neither
 * today nor yesterday has an attempt.
 */
export function computeStreakDays(
  attempts: ExamAttempt[],
  now: Date = new Date()
): number {
  const todayKey = toManilaDateKey(now);
  if (!todayKey || attempts.length === 0) return 0;

  const daySet = new Set<string>();
  for (const attempt of attempts) {
    const key = toManilaDateKey(attempt.createdAt);
    if (key) daySet.add(key);
  }

  const yesterdayKey = subtractManilaDays(todayKey, 1);
  let anchor: string;
  if (daySet.has(todayKey)) {
    anchor = todayKey;
  } else if (daySet.has(yesterdayKey)) {
    anchor = yesterdayKey;
  } else {
    return 0;
  }

  let streak = 0;
  while (daySet.has(subtractManilaDays(anchor, streak))) {
    streak += 1;
  }
  return streak;
}
