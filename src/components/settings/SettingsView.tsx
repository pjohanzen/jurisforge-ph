"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { LogOut } from "lucide-react";
import { useAppFeedback } from "@/components/AppShell";
import { ThemeToggle } from "@/components/ThemeProvider";
import { UsageMeters } from "@/components/billing/UsageMeters";
import {
  formatManilaDate,
  formatManilaDateTime,
  getPlanDisplayName,
} from "@/components/billing/upgrade-copy";
import { getBarYearHint, getBarYearOptions } from "@/components/onboarding/onboarding-logic";
import { SupportContact } from "@/components/legal/LegalPage";
import { useSession } from "@/components/session/SessionProvider";
import { ClearDeviceData, DeleteAccount } from "@/components/settings/DangerActions";
import { PageShell } from "@/components/ui/PageShell";
import { Segmented } from "@/components/ui/Segmented";
import { Skeleton, SkeletonGroup } from "@/components/ui/Skeleton";
import { Switch } from "@/components/ui/Switch";
import { TextField } from "@/components/ui/TextField";
import { LIMITS } from "@/lib/contracts/api";
import { clearStudyDataOnSignOut, useStudyStore } from "@/lib/store";

export function SettingsView() {
  const { status, me, isDemo } = useSession();
  const { notify } = useAppFeedback();
  const hasHydrated = useStudyStore((s) => s.hasHydrated);
  const profile = useStudyStore((s) => s.profile);
  const updateProfile = useStudyStore((s) => s.updateProfile);
  const loadSampleData = useStudyStore((s) => s.loadSampleData);

  return (
    <PageShell
      width="reading"
      eyebrow="Account"
      title="Settings"
      description="Changes save as you make them."
    >
      {!hasHydrated ? (
        status !== "error" && (
          <SkeletonGroup label="Loading your settings" className="space-y-4">
            <Skeleton className="h-64 rounded-[14px]" />
            <Skeleton className="h-52 rounded-[14px]" />
            <Skeleton className="h-36 rounded-[14px]" />
          </SkeletonGroup>
        )
      ) : (
        <div className="space-y-4">
          <Section title="Profile">
            <NameField />
            <Segmented
              legend="I am a"
              name="settings-role"
              value={profile.role}
              options={[
                { value: "bar_reviewee", label: "Bar reviewee" },
                { value: "law_student", label: "Law student" },
              ]}
              onChange={(role) => updateProfile({ role })}
            />
            {profile.role === "law_student" ? (
              <Segmented
                legend="Year level"
                name="settings-year"
                value={profile.yearLevel}
                options={(["1L", "2L", "3L", "4L"] as const).map((value) => ({
                  value,
                  label: value,
                }))}
                onChange={(yearLevel) => updateProfile({ yearLevel })}
              />
            ) : (
              <BarYearField />
            )}
          </Section>

          <Section title="Study">
            <Segmented
              legend="Default track"
              name="settings-track"
              value={profile.defaultMode}
              options={[
                { value: "SC_BAR", label: "SC Bar" },
                { value: "LAW_SCHOOL", label: "Law School" },
              ]}
              onChange={(defaultMode) => updateProfile({ defaultMode })}
            />
            <Segmented
              legend="Time per essay"
              name="settings-timer"
              value={profile.timerMinutes}
              options={[8, 12, 15].map((value) => ({ value, label: `${value} min` }))}
              onChange={(timerMinutes) => updateProfile({ timerMinutes })}
            />
            <Segmented
              legend="Daily goal"
              name="settings-goal"
              value={profile.dailyGoal}
              options={([1, 3, 5] as const).map((value) => ({
                value,
                label: value === 1 ? "1 essay" : `${value} essays`,
              }))}
              onChange={(dailyGoal) => updateProfile({ dailyGoal })}
            />
          </Section>

          <Section title="Appearance">
            <div className="flex min-h-[44px] items-center justify-between gap-4">
              <p className="text-[13px] font-medium text-ink">Theme</p>
              <ThemeToggle layoutGroup="settings" />
            </div>
            <Switch
              label="Codal Cat"
              description="Your study companion. Always hidden during timed exams."
              checked={profile.showCompanion}
              onChange={(showCompanion) => updateProfile({ showCompanion })}
            />
          </Section>

          {me && !isDemo && (
            <Section title="Plan and usage">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-[13px] font-medium text-ink">
                    {getPlanDisplayName(me.plan.tier)}
                  </p>
                  <p className="mt-0.5 text-xs text-ink-secondary">
                    {me.plan.expiresAt && me.plan.tier === "pro"
                      ? `Active until ${formatManilaDate(me.plan.expiresAt)}.`
                      : `Limits reset ${formatManilaDateTime(me.usage.resetAt)}.`}
                  </p>
                </div>
                <Link
                  href="/upgrade"
                  className="apple-btn-secondary inline-flex min-h-[44px] items-center px-4 text-[13px] font-medium sm:min-h-[36px]"
                >
                  See plans
                </Link>
              </div>
              <UsageMeters usage={me.usage} />
            </Section>
          )}

          {isDemo ? (
            <Section
              title="Data on this device"
              description="Demo mode has no account. Everything you write is saved only in this browser."
            >
              <div className="flex flex-col gap-2 sm:flex-row">
                <button
                  type="button"
                  onClick={() => {
                    loadSampleData();
                    notify("Sample essays added");
                  }}
                  className="apple-btn-secondary min-h-[44px] px-4 text-[13px] font-medium sm:min-h-[36px]"
                >
                  Add sample essays
                </button>
                <ClearDeviceData />
              </div>
            </Section>
          ) : (
            me?.user && (
              <Section title="Account" description={me.user.email ?? undefined}>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <form
                    action="/auth/signout"
                    method="post"
                    className="contents"
                    onSubmit={() => clearStudyDataOnSignOut()}
                  >
                    <button
                      type="submit"
                      className="apple-btn-secondary inline-flex min-h-[44px] items-center justify-center gap-2 px-4 text-[13px] font-medium sm:min-h-[36px]"
                    >
                      <LogOut size={14} aria-hidden="true" />
                      Sign out
                    </button>
                  </form>
                  <DeleteAccount />
                </div>
                <p className="text-[13px] leading-relaxed text-ink-secondary">
                  Need help or cannot sign in to delete your account? Write to{" "}
                  <SupportContact />.
                </p>
              </Section>
            )
          )}

          <p className="flex flex-wrap gap-x-4 px-1 text-xs text-ink-secondary">
            <Link href="/privacy" className="inline-flex min-h-[44px] items-center hover:underline">
              Privacy policy
            </Link>
            <Link href="/terms" className="inline-flex min-h-[44px] items-center hover:underline">
              Terms of service
            </Link>
          </p>
        </div>
      )}
    </PageShell>
  );
}

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="apple-card space-y-5 p-5">
      <div>
        <h2 className="text-[15px] font-semibold text-ink">{title}</h2>
        {description && (
          <p className="mt-0.5 break-words text-[13px] text-ink-secondary">{description}</p>
        )}
      </div>
      {children}
    </section>
  );
}

function NameField() {
  const { notify } = useAppFeedback();
  const savedName = useStudyStore((s) => s.profile.name);
  const updateProfile = useStudyStore((s) => s.updateProfile);
  const [name, setName] = useState(savedName);

  useEffect(() => setName(savedName), [savedName]);

  function save() {
    const next = name.trim();
    if (next === savedName) return;
    updateProfile({ name: next });
    notify("Name saved");
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        save();
      }}
    >
      <TextField
        label="Name"
        name="name"
        autoComplete="name"
        maxLength={LIMITS.nameChars}
        value={name}
        onChange={(event) => setName(event.target.value)}
        onBlur={save}
        hint="Optional. Shown on your Overview and account menu."
      />
    </form>
  );
}

function BarYearField() {
  const saved = useStudyStore((s) => s.profile.targetBarYear);
  const updateProfile = useStudyStore((s) => s.updateProfile);
  // The list depends on today's date, so it is filled in after the server-rendered page loads.
  const [years, setYears] = useState<number[]>([]);
  useEffect(() => setYears(getBarYearOptions()), []);

  const options = saved && !years.includes(saved) ? [saved, ...years] : years;
  if (!options.length) return <Skeleton className="h-[68px]" />;
  return (
    <div>
      <Segmented
        legend="Bar exam year"
        name="settings-bar-year"
        value={saved}
        options={options.map((value) => ({ value, label: String(value) }))}
        onChange={(targetBarYear) => updateProfile({ targetBarYear })}
      />
      {saved && getBarYearHint(saved) && (
        <p className="mt-1.5 text-xs text-ink-secondary">{getBarYearHint(saved)}</p>
      )}
    </div>
  );
}
