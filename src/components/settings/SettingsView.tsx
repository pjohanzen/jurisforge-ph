"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Database,
  Loader2,
  LogOut,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { ApiError, api } from "@/lib/api/client";
import { PLAN_LIMITS, type UsageKind } from "@/lib/billing/plans";
import { LIMITS, type UpdateProfileRequest } from "@/lib/contracts/api";
import { useIsPlayStoreApp } from "@/lib/platform";
import { useStudyStore } from "@/lib/store";
import { createBrowserSupabase } from "@/lib/supabase/client";
import type {
  DailyGoal,
  ExamMode,
  StudentRole,
  YearLevel,
} from "@/lib/types/domain";
import { useAppFeedback } from "@/components/AppShell";
import { useTheme, type ThemePreference } from "@/components/ThemeProvider";
import {
  USAGE_KIND_LABELS,
  formatManilaDate,
  formatManilaDateTime,
  getPlanDisplayName,
} from "@/components/billing/upgrade-copy";
import { useMascot } from "@/components/mascot/MascotProvider";
import {
  getBarYearHint,
  getBarYearOptions,
  getDefaultTargetBarYear,
} from "@/components/onboarding/onboarding-logic";
import { useSession } from "@/components/session/SessionProvider";
import { Dialog } from "@/components/ui/Dialog";
import { Notice } from "@/components/ui/Notice";
import { PageShell } from "@/components/ui/PageShell";
import { Segmented } from "@/components/ui/Segmented";
import { Skeleton, SkeletonGroup } from "@/components/ui/Skeleton";
import { Switch } from "@/components/ui/Switch";
import { TextField } from "@/components/ui/TextField";
import { DeleteAccountDialog } from "./DeleteAccountDialog";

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

const MODE_OPTIONS: { value: ExamMode; label: string }[] = [
  { value: "SC_BAR", label: "SC Bar" },
  { value: "LAW_SCHOOL", label: "Law School" },
];

const TIMER_OPTIONS: { value: 8 | 12 | 15; label: string }[] = [
  { value: 8, label: "8 min" },
  { value: 12, label: "12 min" },
  { value: 15, label: "15 min" },
];

const DAILY_GOAL_OPTIONS: { value: DailyGoal; label: string }[] = [
  { value: 1, label: "1 essay" },
  { value: 3, label: "3 essays" },
  { value: 5, label: "5 essays" },
];

const THEME_OPTIONS: { value: ThemePreference; label: string }[] = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
  { value: "system", label: "System" },
];

function clearAllDraftKeys() {
  try {
    const keys: string[] = [];
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i);
      if (key && key.startsWith("jurisforge-draft:")) {
        keys.push(key);
      }
    }
    keys.forEach((key) => window.localStorage.removeItem(key));
  } catch {
    // Ignore storage restrictions
  }
}

export function SettingsView() {
  const router = useRouter();
  const { notify } = useAppFeedback();
  const { status, me, isDemo, isPro, error: sessionError, refresh, setMe } =
    useSession();
  const { theme, setTheme } = useTheme();
  const { showCompanion, setShowCompanion } = useMascot();
  const isPlayStore = useIsPlayStoreApp();

  const storeProfile = useStudyStore((s) => s.profile);
  const updateProfile = useStudyStore((s) => s.updateProfile);
  const applyServerProfile = useStudyStore((s) => s.applyServerProfile);
  const loadSampleData = useStudyStore((s) => s.loadSampleData);
  const clearLocalData = useStudyStore((s) => s.clearLocalData);

  const activeProfile =
    me?.mode === "live" && me.profile ? me.profile : storeProfile;

  const [barYears, setBarYears] = useState<number[]>([2026, 2027, 2028, 2029]);
  const [defaultBarYear, setDefaultBarYear] = useState<number>(2027);

  const [name, setName] = useState(activeProfile.name);
  const [role, setRole] = useState<StudentRole>(activeProfile.role);
  const [yearLevel, setYearLevel] = useState<YearLevel>(
    activeProfile.yearLevel ?? "3L"
  );
  const [targetBarYear, setTargetBarYear] = useState<number>(
    activeProfile.targetBarYear ?? 2027
  );

  const [savingProfile, setSavingProfile] = useState(false);
  const [profileError, setProfileError] = useState<ApiError | null>(null);
  const [savingPref, setSavingPref] = useState(false);
  const [prefError, setPrefError] = useState<ApiError | null>(null);
  const [signingOut, setSigningOut] = useState(false);

  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [clearDialogOpen, setClearDialogOpen] = useState(false);

  useEffect(() => {
    const now = new Date();
    const years = getBarYearOptions(now);
    const nextYear = getDefaultTargetBarYear(now);
    setBarYears(years);
    setDefaultBarYear(nextYear);
  }, []);

  useEffect(() => {
    setName(activeProfile.name);
    setRole(activeProfile.role);
    setYearLevel(activeProfile.yearLevel ?? "3L");
    setTargetBarYear(activeProfile.targetBarYear ?? defaultBarYear);
  }, [
    activeProfile.name,
    activeProfile.role,
    activeProfile.yearLevel,
    activeProfile.targetBarYear,
    defaultBarYear,
  ]);

  const barYearOptions = barYears.includes(targetBarYear)
    ? barYears
    : [...barYears.slice(0, 3), targetBarYear].sort((a, b) => a - b);

  const profileDirty =
    name.trim() !== activeProfile.name.trim() ||
    role !== activeProfile.role ||
    (role === "law_student"
      ? yearLevel !== activeProfile.yearLevel
      : targetBarYear !== activeProfile.targetBarYear);

  async function savePatch(
    patch: UpdateProfileRequest,
    successMessage: string,
    onError: (err: ApiError) => void
  ): Promise<boolean> {
    if (isDemo || me?.mode === "demo") {
      updateProfile(patch);
      notify(successMessage);
      return true;
    }

    try {
      const updated = await api.updateMe(patch);
      setMe(updated);
      if (updated.profile) {
        applyServerProfile(updated.profile);
      }
      notify(successMessage);
      return true;
    } catch (cause) {
      onError(
        cause instanceof ApiError
          ? cause
          : new ApiError({
              code: "internal",
              message: "Could not save your changes. Please try again.",
              status: 0,
              retryable: true,
            })
      );
      return false;
    }
  }

  async function handleSaveProfile(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (savingProfile) return;
    setSavingProfile(true);
    setProfileError(null);

    const patch: UpdateProfileRequest = {
      name: name.trim().slice(0, LIMITS.nameChars),
      role,
      yearLevel: role === "law_student" ? yearLevel : null,
      targetBarYear: role === "bar_reviewee" ? targetBarYear : null,
    };

    await savePatch(patch, "Profile updated", setProfileError);
    setSavingProfile(false);
  }

  async function handleUpdatePreference(
    patch: UpdateProfileRequest,
    successMessage: string
  ) {
    if (savingPref) return;
    setSavingPref(true);
    setPrefError(null);
    await savePatch(patch, successMessage, setPrefError);
    setSavingPref(false);
  }

  async function handleToggleCompanion(next: boolean) {
    if (savingPref) return;
    const previous = showCompanion;
    setShowCompanion(next, { syncProfile: false });
    setSavingPref(true);
    setPrefError(null);
    const ok = await savePatch(
      { showCompanion: next },
      next ? "Codal Cat shown" : "Codal Cat hidden",
      setPrefError
    );
    if (!ok) {
      setShowCompanion(previous, { syncProfile: false });
    }
    setSavingPref(false);
  }

  async function handleSignOut() {
    if (signingOut) return;
    setSigningOut(true);
    try {
      const supabase = createBrowserSupabase();
      await supabase.auth.signOut();
      await useStudyStore.getState().switchUser(null);
      await refresh();
      notify("Signed out");
      router.replace("/login");
      router.refresh();
    } catch {
      notify("Could not sign out. Try again.", { tone: "info" });
    } finally {
      setSigningOut(false);
    }
  }

  const tier = me?.plan.tier ?? "free";
  const expiresLabel = formatManilaDate(me?.plan.expiresAt);
  const resetAtLabel = formatManilaDateTime(me?.usage.resetAt);
  const isSignedInLive = me?.mode === "live" && Boolean(me.user);
  const timerValue: 8 | 12 | 15 =
    activeProfile.timerMinutes === 8 || activeProfile.timerMinutes === 15
      ? activeProfile.timerMinutes
      : 12;

  return (
    <PageShell
      width="reading"
      eyebrow="Account"
      title="Settings"
      description="Manage your profile, study defaults, appearance, plan, and data."
    >
      {status === "loading" ? (
        <SkeletonGroup label="Loading settings" className="space-y-8">
          <div className="space-y-3">
            <Skeleton className="h-5 w-28" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
          <div className="space-y-3 border-t border-border-default pt-6">
            <Skeleton className="h-5 w-24" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
          <div className="space-y-3 border-t border-border-default pt-6">
            <Skeleton className="h-5 w-36" />
            <Skeleton className="h-20 w-full" />
          </div>
        </SkeletonGroup>
      ) : sessionError ? (
        <Notice
          tone="error"
          title="Could not load settings"
          onRetry={() => void refresh()}
        >
          {sessionError.message}
        </Notice>
      ) : (
        <div className="space-y-8">
          {/* 1. Profile */}
          <section aria-labelledby="settings-profile-heading">
            <h2
              id="settings-profile-heading"
              className="text-[16px] font-semibold tracking-[-0.015em] text-ink"
            >
              Profile
            </h2>
            <p className="mt-1 text-xs text-ink-secondary">
              Used to personalize your account menu and Bar review track.
            </p>

            <form
              onSubmit={(e) => void handleSaveProfile(e)}
              className="mt-4 space-y-4"
            >
              {profileError && (
                <Notice tone="error">{profileError.message}</Notice>
              )}

              <TextField
                label="Display name"
                name="name"
                autoComplete="name"
                maxLength={LIMITS.nameChars}
                value={name}
                onChange={(e) => setName(e.target.value)}
                disabled={savingProfile}
                placeholder="Optional"
              />

              <Segmented
                legend="Track"
                name="settings-track"
                value={role}
                options={ROLE_OPTIONS}
                onChange={(next) => setRole(next)}
                disabled={savingProfile}
              />

              {role === "law_student" ? (
                <Segmented
                  legend="Year level"
                  name="settings-year-level"
                  value={yearLevel}
                  options={YEAR_LEVEL_OPTIONS}
                  onChange={(next) => setYearLevel(next)}
                  disabled={savingProfile}
                />
              ) : (
                <div className="space-y-1.5">
                  <Segmented
                    legend="Target Bar year"
                    name="settings-bar-year"
                    value={targetBarYear}
                    options={barYearOptions.map((y) => ({
                      value: y,
                      label: String(y),
                    }))}
                    onChange={(next) => setTargetBarYear(next)}
                    disabled={savingProfile}
                  />
                  {getBarYearHint(targetBarYear) && (
                    <p className="text-xs text-ink-muted">
                      {getBarYearHint(targetBarYear)}
                    </p>
                  )}
                </div>
              )}

              <div className="pt-1">
                <button
                  type="submit"
                  disabled={!profileDirty || savingProfile}
                  className="apple-btn-primary inline-flex min-h-[44px] w-full items-center justify-center gap-2 px-4 text-[13px] font-semibold disabled:opacity-50 sm:h-9 sm:min-h-0 sm:w-auto"
                >
                  {savingProfile ? (
                    <>
                      <Loader2 size={14} className="animate-spin" />
                      Saving…
                    </>
                  ) : (
                    "Save profile"
                  )}
                </button>
              </div>
            </form>
          </section>

          {/* 2. Study */}
          <section
            aria-labelledby="settings-study-heading"
            className="border-t border-border-default pt-7"
          >
            <h2
              id="settings-study-heading"
              className="text-[16px] font-semibold tracking-[-0.015em] text-ink"
            >
              Study
            </h2>
            <p className="mt-1 text-xs text-ink-secondary">
              Defaults for new essay drills and daily pace tracking.
            </p>

            {prefError && (
              <div className="mt-4">
                <Notice tone="error">{prefError.message}</Notice>
              </div>
            )}

            <div className="mt-4 space-y-4">
              <Segmented
                legend="Default grading mode"
                name="settings-default-mode"
                value={activeProfile.defaultMode}
                options={MODE_OPTIONS}
                disabled={savingPref}
                onChange={(next) =>
                  void handleUpdatePreference(
                    { defaultMode: next },
                    `Default mode set to ${next === "SC_BAR" ? "SC Bar" : "Law School"}`
                  )
                }
              />

              <Segmented
                legend="Essay timer"
                name="settings-timer"
                value={timerValue}
                options={TIMER_OPTIONS}
                disabled={savingPref}
                onChange={(next) =>
                  void handleUpdatePreference(
                    { timerMinutes: next },
                    `Essay timer set to ${next} minutes`
                  )
                }
              />

              <Segmented
                legend="Daily essay goal"
                name="settings-daily-goal"
                value={activeProfile.dailyGoal}
                options={DAILY_GOAL_OPTIONS}
                disabled={savingPref}
                onChange={(next) =>
                  void handleUpdatePreference(
                    { dailyGoal: next },
                    `Daily goal set to ${next} ${next === 1 ? "essay" : "essays"}`
                  )
                }
              />
            </div>
          </section>

          {/* 3. Appearance */}
          <section
            aria-labelledby="settings-appearance-heading"
            className="border-t border-border-default pt-7"
          >
            <h2
              id="settings-appearance-heading"
              className="text-[16px] font-semibold tracking-[-0.015em] text-ink"
            >
              Appearance
            </h2>
            <p className="mt-1 text-xs text-ink-secondary">
              Color mode and companion visibility across your workbench.
            </p>

            <div className="mt-4 space-y-4">
              <Segmented
                legend="Theme"
                name="settings-theme"
                value={theme}
                options={THEME_OPTIONS}
                onChange={(next) => {
                  setTheme(next);
                  notify(
                    `Theme set to ${
                      next === "light"
                        ? "Light"
                        : next === "dark"
                        ? "Dark"
                        : "System"
                    }`,
                    { tone: "info" }
                  );
                }}
              />

              <Switch
                label="Codal Cat companion"
                description="Show the ALAC study coach and Quick Recit buddy outside timed exams."
                checked={showCompanion}
                disabled={savingPref}
                onChange={(next) => void handleToggleCompanion(next)}
              />
            </div>
          </section>

          {/* 4. Plan and usage */}
          <section
            aria-labelledby="settings-plan-heading"
            className="border-t border-border-default pt-7"
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <h2
                  id="settings-plan-heading"
                  className="text-[16px] font-semibold tracking-[-0.015em] text-ink"
                >
                  Plan and usage
                </h2>
                <p className="mt-1 text-xs text-ink-secondary">
                  Current tier:{" "}
                  <span className="font-semibold text-ink">
                    {getPlanDisplayName(tier)}
                  </span>
                  {isPro && expiresLabel ? ` · Active until ${expiresLabel}` : ""}
                </p>
              </div>

              {!isPlayStore && isSignedInLive && me?.features.billing && (
                <Link
                  href="/upgrade"
                  className="apple-btn-secondary inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 px-3.5 text-xs font-semibold text-accent-primary sm:h-9 sm:min-h-0"
                >
                  {isPro ? "Extend Pro pass" : "Upgrade"}
                  <ArrowRight size={13} />
                </Link>
              )}
            </div>

            <div className="mt-4 space-y-3.5">
              {(["grade", "question", "study_pack"] as UsageKind[]).map((kind) => {
                const meter = me?.usage.meters[kind];
                const limit = meter?.limit ?? PLAN_LIMITS[tier].daily[kind];
                const used = meter?.used ?? 0;
                const pct =
                  limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0;
                const atLimit = limit > 0 && used >= limit;
                return (
                  <div key={kind}>
                    <div className="flex items-center justify-between gap-3 text-xs">
                      <span className="font-medium text-ink">
                        {USAGE_KIND_LABELS[kind]}
                      </span>
                      <span className="font-mono-tabular font-semibold text-ink-secondary">
                        {used} / {limit} today
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-track">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          atLimit ? "bg-status-alert" : "bg-accent-primary"
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}

              <p className="text-xs text-ink-muted">
                Daily counters reset at {resetAtLabel}.
              </p>

              {!isPlayStore && isSignedInLive && !me?.features.billing && (
                <p className="text-xs text-ink-muted">
                  Pro upgrades are not open yet on this deployment.
                </p>
              )}
            </div>
          </section>

          {/* 5. Account (live) or Data on this device (demo) */}
          {isDemo ? (
            <section
              aria-labelledby="settings-device-data-heading"
              className="border-t border-border-default pt-7"
            >
              <h2
                id="settings-device-data-heading"
                className="text-[16px] font-semibold tracking-[-0.015em] text-ink"
              >
                Data on this device
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                Demo mode stores essays, study packs, and preferences only in this browser.
              </p>

              <div className="mt-4 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap">
                <button
                  type="button"
                  onClick={() => {
                    loadSampleData();
                    notify("Sample essays loaded");
                  }}
                  className="apple-btn-secondary inline-flex min-h-[44px] items-center justify-center gap-2 px-4 text-[13px] font-medium text-ink sm:h-9 sm:min-h-0"
                >
                  <Database size={14} className="text-accent-primary" />
                  Load sample data
                </button>

                <button
                  type="button"
                  onClick={() => setClearDialogOpen(true)}
                  className="apple-btn-secondary inline-flex min-h-[44px] items-center justify-center gap-2 px-4 text-[13px] font-medium text-status-alert sm:h-9 sm:min-h-0"
                >
                  <RotateCcw size={14} />
                  Clear data on this device
                </button>
              </div>
            </section>
          ) : (
            <section
              aria-labelledby="settings-account-heading"
              className="border-t border-border-default pt-7"
            >
              <h2
                id="settings-account-heading"
                className="text-[16px] font-semibold tracking-[-0.015em] text-ink"
              >
                Account
              </h2>

              <div className="mt-3 space-y-4">
                <div>
                  <p className="text-xs text-ink-muted">Email</p>
                  <p className="mt-0.5 break-all text-[13.5px] font-medium text-ink">
                    {me?.user?.email ?? "Not signed in"}
                  </p>
                </div>

                {isSignedInLive ? (
                  <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap">
                    <button
                      type="button"
                      disabled={signingOut}
                      onClick={() => void handleSignOut()}
                      className="apple-btn-secondary inline-flex min-h-[44px] items-center justify-center gap-2 px-4 text-[13px] font-medium text-ink disabled:opacity-60 sm:h-9 sm:min-h-0"
                    >
                      {signingOut ? (
                        <>
                          <Loader2 size={14} className="animate-spin" />
                          Signing out…
                        </>
                      ) : (
                        <>
                          <LogOut size={14} />
                          Sign out
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => setDeleteDialogOpen(true)}
                      className="apple-btn-secondary inline-flex min-h-[44px] items-center justify-center gap-2 px-4 text-[13px] font-medium text-status-alert sm:h-9 sm:min-h-0"
                    >
                      <Trash2 size={14} />
                      Delete account
                    </button>
                  </div>
                ) : (
                  <Link
                    href="/login?next=/settings"
                    className="apple-btn-primary inline-flex min-h-[44px] items-center justify-center px-4 text-[13px] font-semibold sm:h-9 sm:min-h-0"
                  >
                    Sign in
                  </Link>
                )}
              </div>
            </section>
          )}

          {/* Legal links */}
          <footer className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-border-default pt-5 text-xs text-ink-muted">
            <Link href="/privacy" className="py-1 hover:text-ink hover:underline">
              Privacy policy
            </Link>
            <span aria-hidden="true">&middot;</span>
            <Link href="/terms" className="py-1 hover:text-ink hover:underline">
              Terms of service
            </Link>
          </footer>
        </div>
      )}

      <DeleteAccountDialog
        open={deleteDialogOpen}
        onClose={() => setDeleteDialogOpen(false)}
      />

      <Dialog
        open={clearDialogOpen}
        onClose={() => setClearDialogOpen(false)}
        title="Clear data on this device"
        description="This removes all saved essays, study packs, drafts, and preferences stored in this browser."
        icon={<Trash2 size={18} className="text-status-alert" />}
      >
        <div className="space-y-4">
          <p className="text-xs leading-relaxed text-ink-secondary">
            Cleared local records cannot be recovered. You can load sample essays again at any time in demo mode.
          </p>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={() => setClearDialogOpen(false)}
              className="apple-btn-secondary min-h-[44px] w-full px-4 text-[13px] font-medium sm:h-9 sm:min-h-0 sm:w-auto"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                clearLocalData();
                clearAllDraftKeys();
                setClearDialogOpen(false);
                notify("Local data cleared");
              }}
              className="inline-flex min-h-[44px] w-full items-center justify-center rounded-[10px] bg-status-alert px-4 text-[13px] font-semibold text-white transition hover:opacity-90 active:scale-[0.98] sm:h-9 sm:min-h-0 sm:w-auto"
            >
              Clear data on this device
            </button>
          </div>
        </div>
      </Dialog>
    </PageShell>
  );
}
