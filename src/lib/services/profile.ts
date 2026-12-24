import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getEffectivePlanTier } from "@/lib/billing/entitlements";
import type { UpdateProfileRequest } from "@/lib/contracts/api";
import { AppHttpError } from "@/lib/http/errors";
import type {
  DailyGoal,
  ExamMode,
  PlanTier,
  StudentRole,
  StudyProfile,
  YearLevel,
} from "@/lib/types/domain";

interface ProfileRow {
  id: string;
  display_name: string | null;
  role: string;
  year_level: string | null;
  target_bar_year: number | null;
  default_mode: string;
  timer_minutes: number;
  target_score: number | string;
  daily_goal: number;
  show_companion: boolean;
  plan_tier: string;
  plan_expires_at: string | null;
  onboarding_completed: boolean;
}

const PROFILE_COLUMNS =
  "id, display_name, role, year_level, target_bar_year, default_mode, timer_minutes, target_score, daily_goal, show_companion, plan_tier, plan_expires_at, onboarding_completed";

export function mapProfileRow(row: ProfileRow): StudyProfile {
  const effectiveTier = getEffectivePlanTier(row.plan_tier, row.plan_expires_at);
  const dailyGoal: DailyGoal =
    row.daily_goal === 1 || row.daily_goal === 3 || row.daily_goal === 5
      ? row.daily_goal
      : 3;

  return {
    name: row.display_name ?? "",
    role: row.role === "law_student" ? ("law_student" as StudentRole) : "bar_reviewee",
    yearLevel:
      row.year_level === "1L" ||
      row.year_level === "2L" ||
      row.year_level === "3L" ||
      row.year_level === "4L"
        ? (row.year_level as YearLevel)
        : null,
    targetBarYear: row.target_bar_year ?? null,
    defaultMode:
      row.default_mode === "LAW_SCHOOL" ? ("LAW_SCHOOL" as ExamMode) : "SC_BAR",
    timerMinutes: Number(row.timer_minutes) || 12,
    targetScore: Number(row.target_score) || 8.5,
    dailyGoal,
    showCompanion: Boolean(row.show_companion),
    onboardingCompleted: Boolean(row.onboarding_completed),
    planTier: effectiveTier,
    planExpiresAt: effectiveTier === "pro" ? row.plan_expires_at : null,
  };
}

export function defaultProfile(): StudyProfile {
  return {
    name: "",
    role: "bar_reviewee",
    yearLevel: null,
    targetBarYear: null,
    defaultMode: "SC_BAR",
    timerMinutes: 12,
    targetScore: 8.5,
    dailyGoal: 3,
    showCompanion: true,
    onboardingCompleted: false,
    planTier: "free",
    planExpiresAt: null,
  };
}

export interface RawPlanRecord {
  planTier: PlanTier;
  planExpiresAt: string | null;
}

export async function getProfileWithPlan(
  supabase: SupabaseClient,
  userId: string
): Promise<{ profile: StudyProfile; rawPlan: RawPlanRecord; exists: boolean }> {
  const { data, error } = await supabase
    .from("profiles")
    .select(PROFILE_COLUMNS)
    .eq("id", userId)
    .maybeSingle();

  if (error) {
    throw new AppHttpError("internal", "Could not load your profile.");
  }

  if (!data) {
    return {
      profile: defaultProfile(),
      rawPlan: { planTier: "free", planExpiresAt: null },
      exists: false,
    };
  }

  const row = data as ProfileRow;
  const profile = mapProfileRow(row);
  return {
    profile,
    rawPlan: {
      planTier: row.plan_tier === "pro" ? "pro" : "free",
      planExpiresAt: row.plan_expires_at,
    },
    exists: true,
  };
}

/**
 * The sign-up trigger creates this row but never blocks a sign-up when it fails. This fills the gap,
 * so an account can never be left without a profile.
 */
export async function ensureProfile(
  adminSupabase: SupabaseClient,
  userId: string
): Promise<void> {
  const { error } = await adminSupabase
    .from("profiles")
    .upsert({ id: userId }, { onConflict: "id", ignoreDuplicates: true });
  if (error) {
    throw new AppHttpError("internal", "Could not load your profile.");
  }
}

export async function updateProfile(
  supabase: SupabaseClient,
  userId: string,
  patch: UpdateProfileRequest
): Promise<StudyProfile> {
  const updatePayload: Record<string, unknown> = {};

  if (patch.name !== undefined) updatePayload.display_name = patch.name;
  if (patch.role !== undefined) updatePayload.role = patch.role;
  if (patch.yearLevel !== undefined) updatePayload.year_level = patch.yearLevel;
  if (patch.targetBarYear !== undefined)
    updatePayload.target_bar_year = patch.targetBarYear;
  if (patch.defaultMode !== undefined)
    updatePayload.default_mode = patch.defaultMode;
  if (patch.timerMinutes !== undefined)
    updatePayload.timer_minutes = patch.timerMinutes;
  if (patch.targetScore !== undefined)
    updatePayload.target_score = patch.targetScore;
  if (patch.dailyGoal !== undefined) updatePayload.daily_goal = patch.dailyGoal;
  if (patch.showCompanion !== undefined)
    updatePayload.show_companion = patch.showCompanion;
  if (patch.onboardingCompleted !== undefined)
    updatePayload.onboarding_completed = patch.onboardingCompleted;

  if (Object.keys(updatePayload).length === 0) {
    const { profile } = await getProfileWithPlan(supabase, userId);
    return profile;
  }

  const { data, error } = await supabase
    .from("profiles")
    .update(updatePayload)
    .eq("id", userId)
    .select(PROFILE_COLUMNS)
    .single();

  if (error || !data) {
    throw new AppHttpError("internal", "Could not save profile changes.");
  }

  return mapProfileRow(data as ProfileRow);
}
