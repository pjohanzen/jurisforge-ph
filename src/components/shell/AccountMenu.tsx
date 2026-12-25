"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { CreditCard, LogOut, Settings, UserRound } from "lucide-react";
import { UsageMeters } from "@/components/billing/UsageMeters";
import { getPlanDisplayName } from "@/components/billing/upgrade-copy";
import { useSession } from "@/components/session/SessionProvider";
import { springs } from "@/lib/motion";
import { clearStudyDataOnSignOut, useStudyStore } from "@/lib/store";

const ROW =
  "flex min-h-[44px] w-full items-center gap-2.5 rounded-[8px] px-2.5 text-left text-[13px] font-medium text-ink transition hover:bg-subtle sm:min-h-[36px]";

export function AccountMenu() {
  const pathname = usePathname();
  const { me, isDemo } = useSession();
  const name = useStudyStore((s) => s.profile.name).trim();
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);

  const email = me?.user?.email ?? null;
  const initial = (name || email || "")[0]?.toUpperCase();

  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      setOpen(false);
      buttonRef.current?.focus();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls="account-menu"
        className="apple-btn-secondary flex h-11 w-11 shrink-0 items-center justify-center gap-2 text-xs font-medium text-ink sm:h-9 sm:w-9 lg:h-8 lg:w-auto lg:px-2"
      >
        <span aria-hidden="true" className="grid h-6 w-6 place-items-center rounded-[6px] bg-accent-soft font-mono text-[11px] font-semibold text-accent-primary lg:h-5 lg:w-5">
          {initial ?? <UserRound size={13} aria-hidden="true" />}
        </span>
        <span className="sr-only lg:not-sr-only lg:max-w-[110px] lg:truncate">{name || "Account"}</span>
        <span className="sr-only">account and settings</span>
      </button>

      <AnimatePresence>
        {open && (
          <>
            <div
              className="fixed inset-0 z-30 h-screen"
              onClick={() => setOpen(false)}
              aria-hidden="true"
            />
            <motion.div
              id="account-menu"
              initial={{ opacity: 0, y: -6, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.96 }}
              transition={springs.snappy}
              className="apple-card absolute right-0 top-[52px] z-40 w-[288px] max-w-[calc(100vw-1.75rem)] origin-top-right p-2 shadow-xl sm:top-[44px]"
            >
              <div className="px-2.5 pb-3 pt-2">
                <div className="flex items-center justify-between gap-3">
                  <p className="min-w-0 truncate text-[13.5px] font-semibold text-ink">
                    {name || (isDemo ? "Demo workspace" : "Your account")}
                  </p>
                  {me && !isDemo && (
                    <span className="shrink-0 rounded-full bg-accent-soft px-2 py-0.5 text-[11px] font-semibold text-accent-primary">
                      {getPlanDisplayName(me.plan.tier)}
                    </span>
                  )}
                </div>
                <p className="mt-0.5 truncate text-xs text-ink-secondary">
                  {isDemo ? "Your work stays in this browser." : (email ?? "")}
                </p>
                {me && !isDemo && <UsageMeters usage={me.usage} className="mt-3" />}
              </div>
              <div className="border-t border-border-default pt-1.5">
                <Link href="/settings" className={ROW}>
                  <Settings size={15} className="text-ink-muted" aria-hidden="true" />
                  Settings
                </Link>
                {!isDemo && (
                  <>
                    <Link href="/upgrade" className={ROW}>
                      <CreditCard size={15} className="text-ink-muted" aria-hidden="true" />
                      Plan and limits
                    </Link>
                    <form
                      action="/auth/signout"
                      method="post"
                      onSubmit={() => clearStudyDataOnSignOut()}
                    >
                      <button type="submit" className={ROW}>
                        <LogOut size={15} className="text-ink-muted" aria-hidden="true" />
                        Sign out
                      </button>
                    </form>
                  </>
                )}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
