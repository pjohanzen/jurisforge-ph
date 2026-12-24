"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { ArrowLeft, ArrowRight, GraduationCap, Loader2 } from "lucide-react";
import { ApiError, api } from "@/lib/api/client";
import { LIMITS, type UpdateProfileRequest } from "@/lib/contracts/api";
import { useStudyStore } from "@/lib/store";
import type { DailyGoal, StudentRole, YearLevel } from "@/lib/types/domain";
import { useAppFeedback } from "@/components/AppShell";
import { useSession } from "@/components/session/SessionProvider";
import { Dialog } from "@/components/ui/Dialog";
import { Notice } from "@/components/ui/Notice";
import { Segmented } from "@/components/ui/Segmented";
import { TextField } from "@/components/ui/TextField";
import {
  buildOnboardingPayload,
  getBarYearHint,
  getBarYearOptions,
  getDefaultTargetBarYear,
  shouldShowOnboarding,
} from "./onboarding-logic";

const ROLE_OPTIONS: { value: StudentRole; label: string }[] = [
  { value: "bar_reviewee", label: "Bar reviewee" },
  { value: "law_student", label: "Law student" },
];

const YEAR_LEVEL_OPTIONS: { value: YearLevel; label: string }[] = [
  { value: "1L", label: "1L" },
  { value: "2L", label: "2L" },
  { value: "3L", label: "3L" },
  { value: "4L", label: "4L" },
];

const DAILY_GOAL_OPTIONS: { value: DailyGoal; label: string }[] = [
  { value: 1, label: "1 essay" },
  { value: 3, label: "3 essays" },
  { value: 5, label: "5 essays" },
];

const DAILY_GOAL_NOTES: Record<DailyGoal, string> = {
  1: "Light daily habit. About 15 minutes a day.",
  3: "Recommended Bar pace. Matches one 3-Question Bar Sprint.",
  5: "Intensive Bar review. About an hour of timed writing a day.",
};

export function OnboardingGate() {
  const pathname = usePathname();
  const { status, me, isDemo, setMe } = useSession();
  const { notify } = useAppFeedback();
  const storeProfile = useStudyStore((s) => s.profile);
  const hasHydrated = useStudyStore((s) => s.hasHydrated);
  const updateProfile = useStudyStore((s) => s.updateProfile);
  const applyServerProfile = useStudyStore((s) => s.applyServerProfile);

  const [mounted, setMounted] = useState(false);
  const [barYears, setBarYears] = useState<number[]>([2026, 2027, 2028, 2029]);
  const [step, setStep] = useState<1 | 2 | 3>(1);

  const [role, setRole] = useState<StudentRole>("bar_reviewee");
  const [yearLevel, setYearLevel] = useState<YearLevel>("3L");
  const [targetBarYear, setTargetBarYear] = useState<number>(2027);
  const [dailyGoal, setDailyGoal] = useState<DailyGoal>(3);
  const [name, setName] = useState("");

  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<ApiError | null>(null);
  const [lastPayload, setLastPayload] = useState<UpdateProfileRequest | null>(null);

  useEffect(() => {
    const now = new Date();
    setBarYears(getBarYearOptions(now));
    setTargetBarYear(getDefaultTargetBarYear(now));
    setMounted(true);
  }, []);

  // Google sign-in may already have given us a name. Only fills the field, never refills it.
  const existingName = me?.profile?.name ?? "";
  useEffect(() => {
    if (existingName) setName(existingName);
  }, [existingName]);

  const open =
    mounted &&
    shouldShowOnboarding({
      pathname,
      sessionStatus: status,
      mode: me?.mode ?? null,
      hasUser: Boolean(me?.user),
      liveOnboardingCompleted: me?.profile?.onboardingCompleted ?? null,
      demoHasHydrated: hasHydrated,
      demoOnboardingCompleted: storeProfile.onboardingCompleted ?? true,
    });

  async function persist(payload: UpdateProfileRequest) {
    if (saving) return;
    setSaving(true);
    setSaveError(null);
    setLastPayload(payload);

    if (isDemo || me?.mode === "demo") {
      updateProfile(payload);
      setSaving(false);
      notify("Study profile saved");
      return;
    }

    try {
      const updated = await api.updateMe(payload);
      setMe(updated);
      if (updated.profile) {
        applyServerProfile(updated.profile);
      }
      setSaving(false);
      notify("Study profile saved");
    } catch (cause) {
      setSaveError(
        cause instanceof ApiError
          ? cause
          : new ApiError({
              code: "internal",
              message: "Could not save your preferences. Your answers are still here.",
              status: 0,
              retryable: true,
            })
      );
      setSaving(false);
    }
  }

  function handleComplete() {
    const payload = buildOnboardingPayload({
      role,
      yearLevel,
      targetBarYear,
      dailyGoal,
      name,
    });
    void persist(payload);
  }

  function handleSkip() {
    void persist({ onboardingCompleted: true });
  }

  function handleRetry() {
    if (lastPayload) {
      void persist(lastPayload);
    } else {
      handleComplete();
    }
  }

  const barYearHint = role === "bar_reviewee" ? getBarYearHint(targetBarYear) : null;

  return (
    <Dialog
      open={open}
      onClose={() => {}}
      dismissible={false}
      busy={saving}
      title="Set up your workbench"
      description={`Step ${step} of 3. You can change any of these later in Settings.`}
      icon={<GraduationCap size={18} />}
    >
      <div className="space-y-5">
        <div
          aria-hidden="true"
          className="grid grid-cols-3 gap-1.5"
        >
          {([1, 2, 3] as const).map((idx) => (
            <div
              key={idx}
              className={`h-1.5 rounded-full transition-colors ${
                idx <= step ? "bg-accent-primary" : "bg-track"
              }`}
            />
          ))}
        </div>

        {saveError && (
          <Notice
            tone="error"
            title="Could not save preferences"
            onRetry={handleRetry}
            retrying={saving}
          >
            {saveError.message}
          </Notice>
        )}

        {step === 1 && (
          <div className="space-y-4">
            <Segmented
              legend="Which track are you studying for?"
              name="onboarding-role"
              value={role}
              options={ROLE_OPTIONS}
              onChange={(next) => setRole(next)}
              disabled={saving}
            />

            {role === "law_student" ? (
              <div className="space-y-2">
                <Segmented
                  legend="Year level"
                  name="onboarding-year-level"
                  value={yearLevel}
                  options={YEAR_LEVEL_OPTIONS}
                  onChange={(next) => setYearLevel(next)}
                  disabled={saving}
                />
                <p className="text-xs text-ink-secondary">
                  Sets your default grading mode to Law School.
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                <Segmented
                  legend="Target Bar examination year"
                  name="onboarding-bar-year"
                  value={targetBarYear}
                  options={barYears.map((y) => ({ value: y, label: String(y) }))}
                  onChange={(next) => setTargetBarYear(next)}
                  disabled={saving}
                />
                <p className="text-xs text-ink-secondary">
                  {barYearHint ??
                    "Sets your default grading mode to Supreme Court Bar (SPJI)."}
                </p>
              </div>
            )}
          </div>
        )}

        {step === 2 && (
          <div className="space-y-3">
            <Segmented
              legend="Daily essay goal"
              name="onboarding-daily-goal"
              value={dailyGoal}
              options={DAILY_GOAL_OPTIONS}
              onChange={(next) => setDailyGoal(next)}
              disabled={saving}
            />
            <p className="text-xs leading-relaxed text-ink-secondary">
              {DAILY_GOAL_NOTES[dailyGoal]}
            </p>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-3">
            <TextField
              label="Name (optional)"
              name="displayName"
              autoComplete="name"
              maxLength={LIMITS.nameChars}
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={saving}
              placeholder="e.g., Maria"
              hint="Shown in your account menu. Leave blank if you prefer."
              data-autofocus
            />
          </div>
        )}

        <div className="flex flex-col-reverse gap-2 border-t border-border-default pt-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center justify-between gap-2 sm:justify-start">
            {step > 1 && (
              <button
                type="button"
                disabled={saving}
                onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
                className="apple-btn-secondary inline-flex min-h-[44px] items-center justify-center gap-1.5 px-3.5 text-[13px] font-medium disabled:opacity-60 sm:h-9 sm:min-h-0"
              >
                <ArrowLeft size={14} />
                Back
              </button>
            )}
            <button
              type="button"
              disabled={saving}
              onClick={handleSkip}
              className="min-h-[44px] px-2 text-xs font-medium text-ink-secondary hover:text-ink hover:underline disabled:opacity-60 sm:h-9 sm:min-h-0"
            >
              Skip for now
            </button>
          </div>

          {step < 3 ? (
            <button
              type="button"
              disabled={saving}
              onClick={() => setStep((s) => (s === 1 ? 2 : 3))}
              className="apple-btn-primary inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 px-4 text-[13px] font-semibold disabled:opacity-60 sm:h-9 sm:min-h-0 sm:w-auto"
            >
              Continue
              <ArrowRight size={14} />
            </button>
          ) : (
            <button
              type="button"
              disabled={saving}
              onClick={handleComplete}
              className="apple-btn-primary inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 px-4 text-[13px] font-semibold disabled:opacity-60 sm:h-9 sm:min-h-0 sm:w-auto"
            >
              {saving ? (
                <>
                  <Loader2 size={14} className="animate-spin" />
                  Saving…
                </>
              ) : (
                "Save preferences"
              )}
            </button>
          )}
        </div>
      </div>
    </Dialog>
  );
}
