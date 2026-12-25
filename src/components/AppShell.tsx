"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import {
  BookOpen,
  CheckCircle2,
  FileSignature,
  History,
  Info,
  LayoutDashboard,
  Scale,
  Search,
  TrendingUp,
  X,
} from "lucide-react";
import { ThemeCycleButton, ThemeToggle } from "@/components/ThemeProvider";
import { QuestionGeneratorModal } from "@/components/QuestionGeneratorModal";
import { UpgradeProvider } from "@/components/billing/UpgradeProvider";
import { MascotProvider } from "@/components/mascot/MascotProvider";
import { OnboardingGate } from "@/components/onboarding/OnboardingGate";
import { AccountUnavailableNotice } from "@/components/session/AccountUnavailableNotice";
import { SessionProvider, useSession } from "@/components/session/SessionProvider";
import { StudyDataSync } from "@/components/session/StudyDataSync";
import { AccountMenu } from "@/components/shell/AccountMenu";
import { CommandPalette } from "@/components/shell/CommandPalette";
import { springs } from "@/lib/motion";
import type { SpjiSubjectId } from "@/lib/types/domain";

type ToastTone = "success" | "info";

interface NotifyOptions {
  tone?: ToastTone;
  actionLabel?: string;
  onAction?: () => void;
}

interface ToastItem extends NotifyOptions {
  id: number;
  message: string;
  tone: ToastTone;
}

interface AppFeedbackValue {
  notify: (message: string, options?: NotifyOptions) => void;
  openSearch: () => void;
  openGenerator: (subjectId?: SpjiSubjectId) => void;
}

const AppFeedbackContext = createContext<AppFeedbackValue>({
  notify: () => {},
  openSearch: () => {},
  openGenerator: () => {},
});

export function useAppFeedback() {
  return useContext(AppFeedbackContext);
}

const AUTH_PATHS = ["/login", "/signup", "/reset-password"];

const isTimedExam = (pathname: string) =>
  pathname.startsWith("/exam/") ||
  (pathname.startsWith("/sprint/") && !pathname.endsWith("/review"));

/** Visitors who still need to sign in. Always false in demo mode and while loading. */
function useSignedOut() {
  const { status, me } = useSession();
  return status === "ready" && me === null;
}

export function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
      <SessionProvider>
        <MascotProvider>
          <UpgradeProvider>
            <FeedbackProvider>
              <StudyDataSync />
              {children}
              <OnboardingGate />
            </FeedbackProvider>
          </UpgradeProvider>
        </MascotProvider>
      </SessionProvider>
    </MotionConfig>
  );
}

function FeedbackProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() ?? "/";
  const signedOut = useSignedOut();
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const [generatorOpen, setGeneratorOpen] = useState(false);
  const [generatorSubject, setGeneratorSubject] = useState<SpjiSubjectId>("civil");
  // Search would give away answers mid-exam, and there is nothing to search before sign-in.
  const searchAllowed = !signedOut && !isTimedExam(pathname) && !AUTH_PATHS.includes(pathname);

  const dismiss = useCallback((id: number) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const notify = useCallback(
    (message: string, options?: NotifyOptions) => {
      const id = Date.now() + Math.floor(Math.random() * 1000);
      setToasts((prev) => [
        ...prev.slice(-2),
        { ...options, id, message, tone: options?.tone ?? "success" },
      ]);
      setTimeout(() => dismiss(id), options?.actionLabel ? 8000 : 4000);
    },
    [dismiss]
  );

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k" && searchAllowed) {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
      if (e.key === "Escape") setSearchOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [searchAllowed]);

  const openGenerator = useCallback((subjectId?: SpjiSubjectId) => {
    setGeneratorSubject(subjectId ?? "civil");
    setGeneratorOpen(true);
  }, []);

  const value = useMemo(
    () => ({ notify, openSearch: () => setSearchOpen(true), openGenerator }),
    [notify, openGenerator]
  );

  return (
    <AppFeedbackContext.Provider value={value}>
      {children}
      <CommandPalette
        open={searchOpen && searchAllowed}
        onClose={() => setSearchOpen(false)}
        onOpenGenerator={() => openGenerator()}
      />
      <QuestionGeneratorModal
        open={generatorOpen}
        onClose={() => setGeneratorOpen(false)}
        defaultSubjectId={generatorSubject}
      />
      <MobileBottomNav />
      <div
        aria-live="polite"
        className="pointer-events-none fixed bottom-20 right-3 z-[90] flex max-w-[calc(100vw-1.5rem)] flex-col items-end gap-2 md:bottom-5 md:right-5 md:max-w-md"
      >
        <AnimatePresence initial={false}>
          {toasts.map((toast) => (
            <motion.div
              key={toast.id}
              layout
              initial={{ opacity: 0, y: 16, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.95 }}
              transition={springs.snappy}
              className="apple-chrome pointer-events-auto flex items-center gap-2.5 rounded-[12px] border border-border-strong py-1 pl-4 pr-1 text-xs font-medium text-ink shadow-md"
            >
              {toast.tone === "success" ? (
                <CheckCircle2 size={15} className="shrink-0 text-status-pass" aria-hidden="true" />
              ) : (
                <Info size={15} className="shrink-0 text-accent-primary" aria-hidden="true" />
              )}
              <span className="py-1.5">{toast.message}</span>
              {toast.actionLabel && toast.onAction && (
                <button
                  type="button"
                  onClick={() => {
                    toast.onAction?.();
                    dismiss(toast.id);
                  }}
                  className="min-h-[44px] shrink-0 rounded-[8px] px-2 text-xs font-semibold text-accent-primary hover:underline sm:min-h-[32px]"
                >
                  {toast.actionLabel}
                </button>
              )}
              <button
                type="button"
                onClick={() => dismiss(toast.id)}
                aria-label="Dismiss notification"
                className="grid h-11 w-11 shrink-0 place-items-center rounded-[8px] text-ink-muted transition hover:text-ink sm:h-8 sm:w-8"
              >
                <X size={14} />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </AppFeedbackContext.Provider>
  );
}

const NAV_ITEMS = [
  { href: "/", label: "Overview", mobileLabel: "Overview", icon: LayoutDashboard },
  { href: "/subjects", label: "Subjects", mobileLabel: "Subjects", icon: BookOpen },
  { href: "/practice-lab", label: "Practice Lab", mobileLabel: "Practice", icon: FileSignature },
  { href: "/progress", label: "Progress", mobileLabel: "Progress", icon: TrendingUp },
  { href: "/history", label: "History", mobileLabel: "History", icon: History },
] as const;

const isActivePath = (pathname: string, href: string) =>
  href === "/" ? pathname === "/" : pathname.startsWith(href);

function MobileBottomNav() {
  const pathname = usePathname() ?? "/";
  const signedOut = useSignedOut();
  if (signedOut || isTimedExam(pathname) || AUTH_PATHS.includes(pathname)) return null;

  return (
    <nav
      aria-label="Mobile navigation"
      className="apple-chrome safe-pb fixed inset-x-0 bottom-0 z-30 border-t border-border-default md:hidden"
    >
      <div className="mx-auto grid h-16 max-w-lg grid-cols-5 items-center px-1">
        {NAV_ITEMS.map(({ href, mobileLabel, icon: Icon }) => {
          const active = isActivePath(pathname, href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-[10px] px-1 py-1 text-[11px] transition-colors active:scale-95 ${
                active
                  ? "font-semibold text-accent-primary"
                  : "font-medium text-ink-secondary hover:text-ink"
              }`}
            >
              <Icon size={19} strokeWidth={active ? 2.2 : 1.8} aria-hidden="true" />
              <span className="truncate">{mobileLabel}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

export function StudyHeader() {
  const pathname = usePathname() ?? "/";
  const { openSearch } = useAppFeedback();
  const signedOut = useSignedOut();

  return (
    <>
      <header className="apple-chrome safe-pt sticky top-0 z-30 w-full max-w-full border-b border-border-default">
        <div className="mx-auto flex h-14 w-full max-w-[1320px] items-center justify-between gap-2 px-3.5 sm:px-5 lg:gap-4 lg:px-8">
          <Link href="/" className="flex min-h-[44px] min-w-0 shrink-0 items-center gap-2">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[8px] bg-accent-primary text-white shadow-sm">
              <Scale size={16} strokeWidth={2} aria-hidden="true" />
            </span>
            <span className="whitespace-nowrap text-[15px] font-semibold tracking-[-0.02em] text-ink">
              JurisForge{" "}
              <span className="hidden font-mono text-xs font-medium text-ink-muted lg:inline">
                PH
              </span>
            </span>
          </Link>

          {!signedOut && (
            <nav
              aria-label="Primary navigation"
              className="apple-segmented hidden min-w-0 shrink items-center gap-0.5 md:flex"
            >
              {NAV_ITEMS.map(({ href, label }) => {
                const active = isActivePath(pathname, href);
                return (
                  <Link
                    key={href}
                    href={href}
                    aria-current={active ? "page" : undefined}
                    className={`relative inline-flex items-center justify-center whitespace-nowrap rounded-[7px] px-2.5 py-1.5 text-[12.5px] transition-colors active:scale-[0.98] lg:px-3.5 lg:text-[13px] ${
                      active
                        ? "font-semibold text-ink"
                        : "font-medium text-ink-secondary hover:text-ink"
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="apple-nav-pill"
                        transition={springs.snappy}
                        className="apple-segmented-thumb absolute inset-0"
                      />
                    )}
                    <span className="relative z-10">{label}</span>
                  </Link>
                );
              })}
            </nav>
          )}

          <div className="relative flex shrink-0 items-center gap-1.5 lg:gap-2">
            {!signedOut && (
              <button
                type="button"
                onClick={openSearch}
                className="apple-btn-secondary flex h-11 w-11 shrink-0 items-center justify-center gap-2 text-xs font-medium text-ink-secondary sm:h-9 sm:w-9 lg:h-8 lg:w-auto lg:px-2.5"
              >
                <Search size={14} strokeWidth={2} className="text-ink-muted" aria-hidden="true" />
                <span className="sr-only lg:not-sr-only">Search</span>
                <span className="sr-only">subjects, questions and essays</span>
                <kbd aria-hidden="true" className="hidden rounded-[5px] bg-track px-1.5 py-0.5 font-mono text-[10px] text-ink-muted xl:inline">
                  ⌘K
                </kbd>
              </button>
            )}
            <div className="lg:hidden">
              <ThemeCycleButton />
            </div>
            <div className="hidden lg:block">
              <ThemeToggle compact layoutGroup="header" />
            </div>
            {signedOut ? (
              <Link
                href="/login"
                className="apple-btn-primary inline-flex h-11 items-center px-4 text-[13px] font-semibold sm:h-9"
              >
                Sign in
              </Link>
            ) : (
              <AccountMenu />
            )}
          </div>
        </div>
      </header>
      <AccountUnavailableNotice className="mx-auto w-full max-w-[1320px] px-4 pt-4 sm:px-6 lg:px-8" />
    </>
  );
}
