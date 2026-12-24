"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  Command,
  CreditCard,
  FilePlus2,
  FileSignature,
  Gavel,
  History,
  Info,
  Layers,
  LayoutDashboard,
  Loader2,
  LogIn,
  LogOut,
  Scale,
  Search,
  Settings,
  TrendingUp,
  User,
  X,
} from "lucide-react";
import { ThemeCycleButton, ThemeToggle } from "@/components/ThemeProvider";
import { QuestionGeneratorModal } from "@/components/QuestionGeneratorModal";
import { useUpgrade } from "@/components/billing/UpgradeProvider";
import { useSession } from "@/components/session/SessionProvider";
import { ApiError, api } from "@/lib/api/client";
import { modalBackdrop, modalSurface, springs } from "@/lib/motion";
import { useIsPlayStoreApp } from "@/lib/platform";
import { useStudyStore } from "@/lib/store";
import { createBrowserSupabase } from "@/lib/supabase/client";
import {
  getAllBankQuestions,
  spjiBarSubjects,
} from "@/lib/syllabus/ph-subjects";
import type { SpjiSubjectId } from "@/lib/types/domain";

type ToastTone = "success" | "info";

interface ToastItem {
  id: number;
  message: string;
  tone: ToastTone;
  actionLabel?: string;
  onAction?: () => void;
}

interface ToastContextValue {
  notify: (
    message: string,
    options?: { tone?: ToastTone; actionLabel?: string; onAction?: () => void }
  ) => void;
  openSearch: () => void;
  openGenerator: (subjectId?: SpjiSubjectId) => void;
}

const ToastContext = createContext<ToastContextValue>({
  notify: () => {},
  openSearch: () => {},
  openGenerator: () => {},
});

export function useAppFeedback() {
  return useContext(ToastContext);
}

const PUBLIC_NAV_HIDDEN_EXACT = new Set([
  "/login",
  "/signup",
  "/reset-password",
  "/privacy",
  "/terms",
]);

function isPublicRoute(pathname: string): boolean {
  if (PUBLIC_NAV_HIDDEN_EXACT.has(pathname)) return true;
  return pathname === "/auth" || pathname.startsWith("/auth/");
}

export function AppProviders({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const [generatorOpen, setGeneratorOpen] = useState(false);
  const [generatorSubject, setGeneratorSubject] =
    useState<SpjiSubjectId>("civil");

  const dismiss = useCallback((id: number) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const notify = useCallback(
    (
      message: string,
      options?: { tone?: ToastTone; actionLabel?: string; onAction?: () => void }
    ) => {
      const id = Date.now() + Math.floor(Math.random() * 1000);
      setToasts((prev) => [
        ...prev.slice(-2),
        {
          id,
          message,
          tone: options?.tone ?? "success",
          actionLabel: options?.actionLabel,
          onAction: options?.onAction,
        },
      ]);
      setTimeout(() => dismiss(id), 3400);
    },
    [dismiss]
  );

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
      if (e.key === "Escape") {
        setSearchOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const openGenerator = useCallback((subjectId?: SpjiSubjectId) => {
    setGeneratorSubject(subjectId ?? "civil");
    setGeneratorOpen(true);
  }, []);

  const value = useMemo(
    () => ({ notify, openSearch: () => setSearchOpen(true), openGenerator }),
    [notify, openGenerator]
  );

  return (
    <MotionConfig reducedMotion="user">
      <ToastContext.Provider value={value}>
        {children}
        <CommandPalette
          open={searchOpen}
          onClose={() => setSearchOpen(false)}
          onOpenGenerator={() => openGenerator("civil")}
        />
        <QuestionGeneratorModal
          open={generatorOpen}
          onClose={() => setGeneratorOpen(false)}
          defaultSubjectId={generatorSubject}
        />
        <MobileBottomNav />
        <div
          aria-live="polite"
          className="pointer-events-none fixed bottom-20 right-3 z-50 flex flex-col items-end gap-2 md:bottom-5 md:right-5"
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
                className="apple-chrome pointer-events-auto flex items-center gap-2.5 rounded-[12px] border border-border-strong px-4 py-2.5 text-xs font-medium text-ink shadow-md"
              >
                {toast.tone === "success" ? (
                  <CheckCircle2 size={15} className="shrink-0 text-status-pass" />
                ) : (
                  <Info size={15} className="shrink-0 text-accent-primary" />
                )}
                <span>{toast.message}</span>
                {toast.actionLabel && toast.onAction && (
                  <button
                    type="button"
                    onClick={() => {
                      toast.onAction?.();
                      dismiss(toast.id);
                    }}
                    className="rounded-[6px] bg-accent-soft px-2 py-0.5 text-[11px] font-semibold text-accent-primary transition hover:opacity-80"
                  >
                    {toast.actionLabel}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => dismiss(toast.id)}
                  aria-label="Dismiss notification"
                  className="ml-0.5 rounded-[6px] p-0.5 text-ink-muted transition hover:text-ink"
                >
                  <X size={13} />
                </button>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </ToastContext.Provider>
    </MotionConfig>
  );
}

interface PalettePageItem {
  href: string;
  label: string;
  subtitle: string;
  keywords: string;
  icon: typeof Settings;
}

function CommandPalette({
  open,
  onClose,
  onOpenGenerator,
}: {
  open: boolean;
  onClose: () => void;
  onOpenGenerator: () => void;
}) {
  const [query, setQuery] = useState("");
  const [launchingKind, setLaunchingKind] = useState<"SPRINT_3" | "MOCK_BAR_6" | null>(null);
  const router = useRouter();
  const { notify } = useAppFeedback();
  const { me, isDemo } = useSession();
  const { openUpgrade } = useUpgrade();
  const isPlayStore = useIsPlayStoreApp();

  const profile = useStudyStore((s) => s.profile);
  const attempts = useStudyStore((s) => s.attempts);
  const customQuestions = useStudyStore((s) => s.customQuestions);
  const addSession = useStudyStore((s) => s.addSession);
  const resolveQuestion = useStudyStore((s) => s.resolveQuestion);

  useEffect(() => {
    if (open) {
      setQuery("");
      setLaunchingKind(null);
    }
  }, [open]);

  const allQuestions = useMemo(
    () => getAllBankQuestions(customQuestions),
    [customQuestions]
  );

  const pageItems = useMemo<PalettePageItem[]>(() => {
    const items: PalettePageItem[] = [
      {
        href: "/",
        label: "Overview",
        subtitle: "Dashboard and GWA summary",
        keywords: "home dashboard workbench overview",
        icon: LayoutDashboard,
      },
      {
        href: "/subjects",
        label: "Subjects",
        subtitle: "SPJI Bar syllabus and question bank",
        keywords: "subjects syllabus bar questions corpus",
        icon: BookOpen,
      },
      {
        href: "/practice-lab",
        label: "Practice Lab",
        subtitle: "Doctrines, flashcards, and practice drills",
        keywords: "practice lab doctrines flashcards study packs",
        icon: FileSignature,
      },
      {
        href: "/progress",
        label: "Progress",
        subtitle: "ALAC pillar breakdown and GWA analytics",
        keywords: "progress analytics scores gwa streak",
        icon: TrendingUp,
      },
      {
        href: "/history",
        label: "History",
        subtitle: "Graded essays and bookmarks",
        keywords: "history essays reviews bookmarks",
        icon: History,
      },
      {
        href: "/settings",
        label: "Settings",
        subtitle: "Profile, timer, theme, Codal Cat, and account",
        keywords: "settings preferences profile theme timer account delete companion",
        icon: Settings,
      },
    ];

    if (!isPlayStore && !isDemo && me?.features.billing) {
      items.push({
        href: "/upgrade",
        label: "Upgrade",
        subtitle: "Compare Free and Pro daily limits",
        keywords: "upgrade pro plan billing limits",
        icon: CreditCard,
      });
    }

    return items;
  }, [isPlayStore, isDemo, me?.features.billing]);

  const filteredPages = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return pageItems.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q) ||
        item.keywords.includes(q)
    );
  }, [query, pageItems]);

  const filteredQuestions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return allQuestions.slice(0, 8);
    return allQuestions
      .filter(
        (item) =>
          item.subject.toLowerCase().includes(q) ||
          item.topic.toLowerCase().includes(q) ||
          item.questionPrompt.toLowerCase().includes(q)
      )
      .slice(0, 12);
  }, [query, allQuestions]);

  const filteredAttempts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return attempts
      .map((attempt) => ({
        attempt,
        question: resolveQuestion(attempt.questionId),
      }))
      .filter(({ attempt, question }) => {
        if (!q) return true;
        if (question) {
          return (
            question.subject.toLowerCase().includes(q) ||
            question.topic.toLowerCase().includes(q) ||
            attempt.answer.toLowerCase().includes(q)
          );
        }
        return (
          "saved essay".includes(q) ||
          attempt.answer.toLowerCase().includes(q)
        );
      })
      .slice(0, 3);
  }, [attempts, query, resolveQuestion]);

  function navigate(href: string) {
    onClose();
    router.push(href);
  }

  async function launchSprint(kind: "SPRINT_3" | "MOCK_BAR_6") {
    if (launchingKind) return;
    setLaunchingKind(kind);
    try {
      const { session } = await api.createSession({
        kind,
        mode: profile.defaultMode,
      });
      addSession(session);
      onClose();
      router.push(`/sprint/${session.id}`);
    } catch (cause) {
      setLaunchingKind(null);
      if (cause instanceof ApiError && cause.code === "quota_exceeded") {
        onClose();
        openUpgrade(cause);
        return;
      }
      notify(
        cause instanceof Error
          ? cause.message
          : "Could not start the session. Try again.",
        { tone: "info" }
      );
    }
  }

  const hasAnyResults =
    !query.trim() ||
    filteredPages.length > 0 ||
    filteredQuestions.length > 0 ||
    filteredAttempts.length > 0;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          variants={modalBackdrop}
          initial="hidden"
          animate="visible"
          exit="exit"
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/35 backdrop-blur-sm sm:items-start sm:px-4 sm:pt-[10vh]"
        >
          <motion.div
            variants={modalSurface}
            initial="hidden"
            animate="visible"
            exit="exit"
            role="dialog"
            aria-modal="true"
            aria-label="Quick search"
            onClick={(e) => e.stopPropagation()}
            className="apple-card safe-pb max-h-[85dvh] w-full max-w-xl overflow-hidden rounded-b-none rounded-t-[20px] shadow-xl sm:max-h-[80vh] sm:rounded-[14px]"
          >
            <div className="flex items-center gap-3 border-b border-border-default px-4 py-3.5">
              <Search size={16} className="shrink-0 text-accent-primary" />
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label="Search pages, subjects, questions, or essays"
                placeholder="Search pages, subjects, questions, or essays..."
                className="w-full bg-transparent text-base text-ink placeholder:text-ink-muted focus:outline-none sm:text-sm"
              />
              <button
                type="button"
                onClick={onClose}
                className="rounded-[6px] border border-border-default bg-subtle px-2 py-0.5 font-mono text-[11px] text-ink-muted hover:text-ink"
              >
                ESC
              </button>
            </div>

            <div className="max-h-[60vh] overflow-y-auto p-3">
              {!query.trim() && (
                <div className="mb-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <button
                    type="button"
                    disabled={launchingKind !== null}
                    onClick={() => void launchSprint("SPRINT_3")}
                    className="flex min-h-[44px] items-center gap-2.5 rounded-[10px] border border-border-default bg-subtle p-3 text-left transition duration-200 ease-apple hover:border-border-strong active:scale-[0.99] disabled:opacity-60"
                  >
                    <span
                      className="grid h-8 w-8 shrink-0 place-items-center rounded-[8px]"
                      style={{
                        background: "var(--tint-blue-bg)",
                        color: "var(--tint-blue-fg)",
                      }}
                    >
                      {launchingKind === "SPRINT_3" ? (
                        <Loader2 size={15} className="animate-spin" />
                      ) : (
                        <Layers size={15} />
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-ink">
                        3-Question Bar Sprint
                      </p>
                      <p className="font-mono-tabular text-[11px] text-ink-muted">
                        36 min
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    disabled={launchingKind !== null}
                    onClick={() => void launchSprint("MOCK_BAR_6")}
                    className="flex min-h-[44px] items-center gap-2.5 rounded-[10px] border border-border-default bg-subtle p-3 text-left transition duration-200 ease-apple hover:border-border-strong active:scale-[0.99] disabled:opacity-60"
                  >
                    <span
                      className="grid h-8 w-8 shrink-0 place-items-center rounded-[8px]"
                      style={{
                        background: "var(--tint-slate-bg)",
                        color: "var(--tint-slate-fg)",
                      }}
                    >
                      {launchingKind === "MOCK_BAR_6" ? (
                        <Loader2 size={15} className="animate-spin" />
                      ) : (
                        <Gavel size={15} />
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-ink">
                        6-Subject Mini Mock Bar
                      </p>
                      <p className="font-mono-tabular text-[11px] text-ink-muted">
                        72 min · GWA
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    disabled={launchingKind !== null}
                    onClick={() => {
                      onClose();
                      onOpenGenerator();
                    }}
                    className="flex min-h-[44px] items-center gap-2.5 rounded-[10px] border border-border-default bg-subtle p-3 text-left transition duration-200 ease-apple hover:border-border-strong active:scale-[0.99] disabled:opacity-60"
                  >
                    <span
                      className="grid h-8 w-8 shrink-0 place-items-center rounded-[8px]"
                      style={{
                        background: "var(--tint-blue-bg)",
                        color: "var(--tint-blue-fg)",
                      }}
                    >
                      <FilePlus2 size={15} />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-ink">
                        Generate Question
                      </p>
                      <p className="truncate text-[11px] text-ink-muted">
                        Original practice problem
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    disabled={launchingKind !== null}
                    onClick={() => navigate("/settings")}
                    className="flex min-h-[44px] items-center justify-between gap-2.5 rounded-[10px] border border-border-default bg-subtle p-3 text-left transition duration-200 ease-apple hover:border-border-strong active:scale-[0.99] disabled:opacity-60"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className="grid h-8 w-8 shrink-0 place-items-center rounded-[8px]"
                        style={{
                          background: "var(--status-pass-bg)",
                          color: "var(--status-pass)",
                        }}
                      >
                        <Settings size={15} />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-ink">
                          Settings
                        </p>
                        <p className="truncate text-[11px] text-ink-muted">
                          Profile, timer, theme
                        </p>
                      </div>
                    </div>
                    <ArrowRight size={14} className="shrink-0 text-ink-muted" />
                  </button>
                </div>
              )}

              {filteredPages.length > 0 && (
                <>
                  <p className="px-2.5 pb-1.5 pt-1 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                    Pages ({filteredPages.length})
                  </p>
                  <div className="mb-3 space-y-0.5">
                    {filteredPages.map((item) => {
                      const Icon = item.icon;
                      return (
                        <button
                          key={item.href}
                          type="button"
                          onClick={() => navigate(item.href)}
                          className="group flex min-h-[44px] w-full items-center justify-between rounded-[10px] px-2.5 py-2 text-left transition duration-200 ease-apple hover:bg-subtle sm:min-h-0"
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <Icon size={14} className="shrink-0 text-ink-muted" />
                            <div className="min-w-0">
                              <p className="truncate text-sm font-medium text-ink">
                                {item.label}
                              </p>
                              <p className="truncate text-xs text-ink-muted">
                                {item.subtitle}
                              </p>
                            </div>
                          </div>
                          <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-accent-primary opacity-0 transition group-hover:translate-x-0.5 group-hover:opacity-100">
                            Open <ArrowRight size={12} />
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </>
              )}

              {filteredQuestions.length > 0 && (
                <>
                  <p className="px-2.5 pb-1.5 pt-1 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                    Timed Questions ({filteredQuestions.length})
                  </p>
                  <div className="space-y-0.5">
                    {filteredQuestions.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => navigate(`/exam/${item.id}`)}
                        className="group flex min-h-[44px] w-full items-center justify-between rounded-[10px] px-2.5 py-2 text-left transition duration-200 ease-apple hover:bg-subtle sm:min-h-0"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <Gavel size={14} className="shrink-0 text-ink-muted" />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-ink">
                              {item.subject}
                              {item.isGenerated && (
                                <span className="ml-2 rounded-full bg-accent-soft px-2 py-0.5 text-[10px] font-semibold text-accent-primary">
                                  Generated
                                </span>
                              )}
                            </p>
                            <p className="truncate text-xs text-ink-muted">
                              {item.topic}
                            </p>
                          </div>
                        </div>
                        <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-accent-primary opacity-0 transition group-hover:translate-x-0.5 group-hover:opacity-100">
                          Open <ArrowRight size={12} />
                        </span>
                      </button>
                    ))}
                  </div>
                </>
              )}

              {filteredAttempts.length > 0 && (
                <>
                  <p className="mt-3 px-2.5 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                    Recent Reviews
                  </p>
                  <div className="space-y-0.5">
                    {filteredAttempts.map(({ attempt, question }) => (
                      <button
                        key={attempt.id}
                        type="button"
                        onClick={() => navigate(`/review/${attempt.id}`)}
                        className="group flex min-h-[44px] w-full items-center justify-between rounded-[10px] px-2.5 py-2 text-left transition duration-200 ease-apple hover:bg-subtle sm:min-h-0"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <History size={14} className="shrink-0 text-ink-muted" />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-ink">
                              {question?.topic ?? "Saved essay"}
                            </p>
                            <p className="truncate text-xs text-ink-muted">
                              {question?.subject ?? "Review attempt"}
                            </p>
                          </div>
                        </div>
                        <span className="font-mono-tabular shrink-0 rounded-full bg-subtle px-2.5 py-0.5 text-xs font-medium text-ink-secondary">
                          {attempt.evaluation
                            ? `${attempt.evaluation.total_score} / 10`
                            : "Ungraded"}
                        </span>
                      </button>
                    ))}
                  </div>
                </>
              )}

              {!hasAnyResults && (
                <p className="px-3 py-8 text-center text-xs text-ink-muted">
                  No matching pages, questions, or essays.
                </p>
              )}
            </div>

            <div className="flex items-center justify-between border-t border-border-default bg-subtle px-4 py-2 text-[11px] text-ink-muted">
              <span>
                {spjiBarSubjects.length} SPJI Bar subjects · Practice Lab &amp; Mock Bar
              </span>
              <span className="inline-flex items-center gap-1 font-mono">
                <Command size={11} />K
              </span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

const NAV_ITEMS = [
  {
    href: "/",
    label: "Overview",
    mobileLabel: "Overview",
    key: "overview" as const,
    icon: LayoutDashboard,
  },
  {
    href: "/subjects",
    label: "Subjects",
    mobileLabel: "Subjects",
    key: "subjects" as const,
    icon: BookOpen,
  },
  {
    href: "/practice-lab",
    label: "Practice Lab",
    mobileLabel: "Practice",
    key: "practice-lab" as const,
    icon: FileSignature,
  },
  {
    href: "/progress",
    label: "Progress",
    mobileLabel: "Progress",
    key: "progress" as const,
    icon: TrendingUp,
  },
  {
    href: "/history",
    label: "History",
    mobileLabel: "History",
    key: "history" as const,
    icon: History,
  },
];

function MobileBottomNav() {
  const pathname = usePathname() ?? "/";
  const isExamOrSprint =
    pathname === "/exam" ||
    pathname.startsWith("/exam/") ||
    pathname === "/sprint" ||
    (pathname.startsWith("/sprint/") && !pathname.endsWith("/review"));

  if (isExamOrSprint || isPublicRoute(pathname)) return null;

  const activeKey =
    pathname === "/"
      ? "overview"
      : pathname.startsWith("/subjects")
      ? "subjects"
      : pathname.startsWith("/practice-lab")
      ? "practice-lab"
      : pathname.startsWith("/progress")
      ? "progress"
      : pathname.startsWith("/history")
      ? "history"
      : "";

  return (
    <nav
      aria-label="Mobile navigation"
      className="apple-chrome safe-pb fixed inset-x-0 bottom-0 z-30 border-t border-border-default md:hidden"
    >
      <div className="mx-auto grid h-16 max-w-lg grid-cols-5 items-center px-1">
        {NAV_ITEMS.map((item) => {
          const isActive = activeKey === item.key;
          const Icon = item.icon;
          return (
            <Link
              key={item.key}
              href={item.href}
              aria-current={isActive ? "page" : undefined}
              className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-[10px] px-1 py-1 text-[10.5px] transition-colors active:scale-95 ${
                isActive
                  ? "font-semibold text-accent-primary"
                  : "font-medium text-ink-secondary hover:text-ink"
              }`}
            >
              <Icon size={19} strokeWidth={isActive ? 2.2 : 1.8} />
              <span className="truncate">{item.mobileLabel}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

export function StudyHeader() {
  const pathname = usePathname() ?? "/";
  const router = useRouter();
  const { notify, openSearch } = useAppFeedback();
  const { me, isDemo, isPro, refresh } = useSession();
  const isPlayStore = useIsPlayStoreApp();
  const profile = useStudyStore((s) => s.profile);
  const [menuOpen, setMenuOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setMenuOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [menuOpen]);

  const activeKey =
    pathname === "/"
      ? "overview"
      : pathname.startsWith("/subjects")
      ? "subjects"
      : pathname.startsWith("/practice-lab")
      ? "practice-lab"
      : pathname.startsWith("/progress")
      ? "progress"
      : pathname.startsWith("/history")
      ? "history"
      : "";

  const displayName = (me?.profile?.name ?? profile.name).trim();
  const email = me?.user?.email?.trim() ?? "";
  const initial = (displayName[0] ?? email[0] ?? "").toUpperCase() || null;
  const triggerLabel =
    displayName || (isDemo ? "Demo" : email ? email.split("@")[0] : "");

  const gradeMeter = me?.usage.meters.grade;
  const essaysLeft = gradeMeter
    ? Math.max(0, gradeMeter.limit - gradeMeter.used)
    : null;
  const isSignedInLive = me?.mode === "live" && Boolean(me.user);

  async function handleSignOut() {
    if (signingOut) return;
    setSigningOut(true);
    try {
      const supabase = createBrowserSupabase();
      await supabase.auth.signOut();
      await useStudyStore.getState().switchUser(null);
      await refresh();
      setMenuOpen(false);
      notify("Signed out");
      router.replace("/login");
      router.refresh();
    } catch {
      notify("Could not sign out. Try again.", { tone: "info" });
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <header className="apple-chrome safe-pt sticky top-0 z-30 w-full max-w-full border-b border-border-default">
      <div className="mx-auto flex h-14 w-full max-w-[1320px] items-center justify-between gap-1.5 px-3 sm:px-5 lg:gap-4 lg:px-8">
        {/* Left: Apple Squircle App Icon + Wordmark */}
        <Link href="/" className="flex min-w-0 shrink-0 items-center gap-2">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[8px] bg-accent-primary text-white shadow-sm">
            <Scale size={16} strokeWidth={2} />
          </span>
          <span className="whitespace-nowrap text-[15px] font-semibold tracking-[-0.02em] text-ink">
            JurisForge{" "}
            <span className="hidden font-mono text-xs font-medium text-ink-muted lg:inline">
              PH
            </span>
          </span>
        </Link>

        {/* Center: macOS Segmented Control Navigation (Tablet + Desktop) */}
        <nav
          aria-label="Primary navigation"
          className="apple-segmented hidden min-w-0 shrink items-center gap-0.5 md:flex"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeKey === item.key;
            return (
              <Link
                key={item.key}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={`relative shrink-0 whitespace-nowrap rounded-[7px] px-2.5 py-1.5 text-[12.5px] transition-colors active:scale-[0.98] lg:px-3.5 lg:text-[13px] ${
                  isActive
                    ? "font-semibold text-ink"
                    : "font-medium text-ink-secondary hover:text-ink"
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="apple-nav-pill"
                    transition={springs.snappy}
                    className="apple-segmented-thumb absolute inset-0"
                  />
                )}
                <span className="relative z-10">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Right: Search + Theme (Single cycle < lg, 3-way >= lg) + Profile */}
        <div className="relative flex shrink-0 items-center gap-1.5 lg:gap-2">
          <button
            type="button"
            onClick={openSearch}
            className="apple-btn-secondary flex h-9 w-9 shrink-0 items-center justify-center gap-2 text-xs font-medium text-ink-secondary lg:h-8 lg:w-auto lg:px-2.5"
            aria-label="Quick search subjects and essays"
          >
            <Search
              size={14}
              strokeWidth={2}
              className="text-ink-muted lg:h-[13px] lg:w-[13px]"
            />
            <span className="hidden lg:inline">Search</span>
            <kbd className="hidden rounded-[5px] bg-track px-1.5 py-0.5 font-mono text-[10px] text-ink-muted xl:inline">
              ⌘K
            </kbd>
          </button>

          <div className="lg:hidden">
            <ThemeCycleButton />
          </div>
          <div className="hidden lg:block">
            <ThemeToggle compact layoutGroup="header" />
          </div>

          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-expanded={menuOpen}
            aria-haspopup="menu"
            aria-label="Account menu"
            className="apple-btn-secondary flex h-9 w-9 shrink-0 items-center justify-center gap-1.5 text-xs font-medium text-ink lg:h-8 lg:w-auto lg:gap-1.5 lg:px-2"
          >
            <span
              className="grid h-6 w-6 place-items-center rounded-[6px] font-mono text-[11px] font-semibold lg:h-5 lg:w-5"
              style={{
                background: "var(--accent-soft)",
                color: "var(--accent-primary)",
              }}
            >
              {initial ?? <User size={13} strokeWidth={2} aria-hidden="true" />}
            </span>
            {triggerLabel && (
              <span className="hidden max-w-[96px] truncate xl:inline">
                {triggerLabel}
              </span>
            )}
            <ChevronDown size={12} className="hidden text-ink-muted lg:inline" />
          </button>

          <AnimatePresence>
            {menuOpen && (
              <>
                <div
                  className="fixed inset-0 z-30"
                  onClick={() => setMenuOpen(false)}
                />
                <motion.div
                  role="menu"
                  aria-label="Account and preferences"
                  initial={{ opacity: 0, y: -6, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -6, scale: 0.96 }}
                  transition={springs.snappy}
                  className="apple-card absolute right-0 top-[46px] z-40 w-[276px] max-w-[calc(100vw-1.5rem)] origin-top-right p-3.5 shadow-xl md:top-[42px]"
                >
                  {/* Identity + Plan + Daily Essays Left */}
                  <div className="border-b border-border-default pb-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-[13.5px] font-semibold text-ink">
                          {displayName ||
                            (isDemo
                              ? "Demo session"
                              : isSignedInLive
                              ? "Account"
                              : "Guest")}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-ink-secondary">
                          {isSignedInLive
                            ? email || "Signed in"
                            : isDemo
                            ? "Saved in this browser"
                            : "Not signed in"}
                        </p>
                      </div>
                      {me && (
                        <span
                          className={`shrink-0 rounded-full px-2 py-0.5 font-mono text-[10.5px] font-semibold ${
                            isPro
                              ? "bg-accent-soft text-accent-primary"
                              : "bg-subtle text-ink-secondary"
                          }`}
                        >
                          {isPro ? "Pro" : "Free"}
                        </span>
                      )}
                    </div>

                    {essaysLeft !== null && gradeMeter && (
                      <div className="mt-2.5 flex items-center justify-between gap-2 rounded-[8px] bg-subtle px-2.5 py-1.5 text-[11.5px]">
                        <span className="text-ink-secondary">Daily essays left</span>
                        <span className="font-mono-tabular font-semibold text-ink">
                          {essaysLeft} / {gradeMeter.limit}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Links & Theme */}
                  <div className="mt-2.5 space-y-2">
                    <Link
                      href="/settings"
                      role="menuitem"
                      onClick={() => setMenuOpen(false)}
                      className="flex min-h-[44px] w-full items-center justify-between rounded-[9px] px-2.5 text-[13px] font-medium text-ink transition hover:bg-subtle sm:min-h-[36px]"
                    >
                      <span className="inline-flex items-center gap-2">
                        <Settings size={14} className="text-ink-muted" />
                        Settings
                      </span>
                      <ArrowRight size={13} className="text-ink-muted" />
                    </Link>

                    {!isPlayStore &&
                      isSignedInLive &&
                      !isPro &&
                      me?.features.billing && (
                        <Link
                          href="/upgrade"
                          role="menuitem"
                          onClick={() => setMenuOpen(false)}
                          className="flex min-h-[44px] w-full items-center justify-between rounded-[9px] px-2.5 text-[13px] font-medium text-accent-primary transition hover:bg-accent-soft sm:min-h-[36px]"
                        >
                          <span className="inline-flex items-center gap-2">
                            <CreditCard size={14} />
                            Upgrade to Pro
                          </span>
                          <ArrowRight size={13} />
                        </Link>
                      )}

                    <div className="flex items-center justify-between gap-2 px-2.5 py-1">
                      <span className="text-xs font-medium text-ink-secondary">
                        Theme
                      </span>
                      <ThemeToggle compact layoutGroup="profile-menu" />
                    </div>
                  </div>

                  {/* Sign out (live) or Demo mode (demo) */}
                  <div className="mt-2.5 border-t border-border-default pt-2.5">
                    {isSignedInLive ? (
                      <button
                        type="button"
                        role="menuitem"
                        disabled={signingOut}
                        onClick={() => void handleSignOut()}
                        className="flex min-h-[44px] w-full items-center gap-2 rounded-[9px] px-2.5 text-[13px] font-medium text-ink-secondary transition hover:bg-subtle hover:text-ink disabled:opacity-60 sm:min-h-[36px]"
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
                    ) : isDemo ? (
                      <div className="flex items-center justify-between px-2.5 py-1.5 text-xs text-ink-muted">
                        <span className="font-medium text-ink-secondary">
                          Demo mode
                        </span>
                        <span>Local only</span>
                      </div>
                    ) : (
                      <Link
                        href="/login"
                        role="menuitem"
                        onClick={() => setMenuOpen(false)}
                        className="flex min-h-[44px] w-full items-center gap-2 rounded-[9px] px-2.5 text-[13px] font-medium text-accent-primary transition hover:bg-accent-soft sm:min-h-[36px]"
                      >
                        <LogIn size={14} />
                        Sign in
                      </Link>
                    )}
                  </div>
                </motion.div>
              </>
            )}
          </AnimatePresence>
        </div>
      </div>
    </header>
  );
}
