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
  Check,
  CheckCircle2,
  Clock3,
  Command,
  FilePlus2,
  FileSignature,
  Gavel,
  History,
  Info,
  Layers,
  LayoutDashboard,
  RotateCcw,
  Scale,
  Search,
  SlidersHorizontal,
  TrendingUp,
  X,
} from "lucide-react";
import { ThemeCycleButton, ThemeToggle } from "@/components/ThemeProvider";
import { QuestionGeneratorModal } from "@/components/QuestionGeneratorModal";
import { useMascot } from "@/components/mascot/MascotProvider";
import type { SpjiSubjectId } from "@/types/exam";
import { modalBackdrop, modalSurface, springs } from "@/lib/motion";
import { useStudyStore } from "@/lib/store";
import {
  getAllBankQuestions,
  getQuestion,
  spjiBarSubjects,
} from "@/lib/syllabus/ph-subjects";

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
  const router = useRouter();
  const attempts = useStudyStore((s) => s.attempts);
  const customQuestions = useStudyStore((s) => s.customQuestions);
  const createSprintSession = useStudyStore((s) => s.createSprintSession);

  useEffect(() => {
    if (open) setQuery("");
  }, [open]);

  const allQuestions = useMemo(
    () => getAllBankQuestions(customQuestions),
    [customQuestions]
  );

  const filteredQuestions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return allQuestions.slice(0, 8);
    return allQuestions.filter(
      (item) =>
        item.subject.toLowerCase().includes(q) ||
        item.topic.toLowerCase().includes(q) ||
        item.questionPrompt.toLowerCase().includes(q)
    );
  }, [query, allQuestions]);

  const filteredAttempts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return attempts
      .filter((a) => {
        if (!q) return true;
        const question = getQuestion(a.questionId, customQuestions);
        return (
          question.subject.toLowerCase().includes(q) ||
          question.topic.toLowerCase().includes(q) ||
          a.answer.toLowerCase().includes(q)
        );
      })
      .slice(0, 3);
  }, [attempts, query, customQuestions]);

  function navigate(href: string) {
    onClose();
    router.push(href);
  }

  function launchSprint(kind: "SPRINT_3" | "MOCK_BAR_6") {
    const session = createSprintSession(kind);
    onClose();
    router.push(`/sprint/${session.id}`);
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          variants={modalBackdrop}
          initial="hidden"
          animate="visible"
          exit="exit"
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/35 sm:items-start sm:px-4 sm:pt-[10vh] backdrop-blur-sm"
        >
          <motion.div
            variants={modalSurface}
            initial="hidden"
            animate="visible"
            exit="exit"
            onClick={(e) => e.stopPropagation()}
            className="apple-card safe-pb max-h-[85dvh] w-full max-w-xl overflow-hidden rounded-b-none rounded-t-[20px] shadow-xl sm:max-h-[80vh] sm:rounded-[14px]"
          >
        <div className="flex items-center gap-3 border-b border-border-default px-4 py-3.5">
          <Search size={16} className="text-accent-primary" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search Bar subjects, legal topics, or past essays..."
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
            <div className="mb-3 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => launchSprint("SPRINT_3")}
                className="flex items-center gap-2.5 rounded-[10px] border border-border-default bg-subtle p-3 text-left transition duration-200 ease-apple hover:border-border-strong active:scale-[0.99]"
              >
                <span
                  className="grid h-8 w-8 shrink-0 place-items-center rounded-[8px]"
                  style={{
                    background: "var(--tint-blue-bg)",
                    color: "var(--tint-blue-fg)",
                  }}
                >
                  <Layers size={15} />
                </span>
                <div>
                  <p className="text-xs font-semibold text-ink">
                    3-Question Bar Sprint
                  </p>
                  <p className="font-mono-tabular text-[11px] text-ink-muted">
                    36 min
                  </p>
                </div>
              </button>
              <button
                type="button"
                onClick={() => launchSprint("MOCK_BAR_6")}
                className="flex items-center gap-2.5 rounded-[10px] border border-border-default bg-subtle p-3 text-left transition duration-200 ease-apple hover:border-border-strong active:scale-[0.99]"
              >
                <span
                  className="grid h-8 w-8 shrink-0 place-items-center rounded-[8px]"
                  style={{
                    background: "var(--tint-slate-bg)",
                    color: "var(--tint-slate-fg)",
                  }}
                >
                  <Gavel size={15} />
                </span>
                <div>
                  <p className="text-xs font-semibold text-ink">
                    6-Subject Mini Mock Bar
                  </p>
                  <p className="font-mono-tabular text-[11px] text-ink-muted">
                    72 min · GWA
                  </p>
                </div>
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenGenerator();
                }}
                className="flex items-center gap-2.5 rounded-[10px] border border-border-default bg-subtle p-3 text-left transition duration-200 ease-apple hover:border-border-strong active:scale-[0.99]"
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
                <div>
                  <p className="text-xs font-semibold text-ink">
                    Generate Question
                  </p>
                  <p className="text-[11px] text-ink-muted">
                    SC Bar &amp; QuAMTO problem
                  </p>
                </div>
              </button>
              <button
                type="button"
                onClick={() => navigate("/practice-lab")}
                className="flex items-center justify-between gap-2.5 rounded-[10px] border border-border-default bg-subtle p-3 text-left transition duration-200 ease-apple hover:border-border-strong active:scale-[0.99]"
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className="grid h-8 w-8 shrink-0 place-items-center rounded-[8px]"
                    style={{
                      background: "var(--status-pass-bg)",
                      color: "var(--status-pass)",
                    }}
                  >
                    <BookOpen size={15} />
                  </span>
                  <div>
                    <p className="text-xs font-semibold text-ink">
                      Practice Lab
                    </p>
                    <p className="text-[11px] text-ink-muted">
                      Doctrines &amp; flashcards
                    </p>
                  </div>
                </div>
                <ArrowRight size={14} className="text-ink-muted" />
              </button>
            </div>
          )}

          <p className="px-2.5 pb-1.5 pt-1 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
            Timed Questions ({filteredQuestions.length})
          </p>
          <div className="space-y-0.5">
            {filteredQuestions.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(`/exam/${item.id}`)}
                className="group flex w-full items-center justify-between rounded-[10px] px-2.5 py-2 text-left transition duration-200 ease-apple hover:bg-subtle"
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

          {filteredAttempts.length > 0 && (
            <>
              <p className="mt-3 px-2.5 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                Recent Reviews
              </p>
              <div className="space-y-0.5">
                {filteredAttempts.map((attempt) => {
                  const q = getQuestion(attempt.questionId, customQuestions);
                  return (
                    <button
                      key={attempt.id}
                      type="button"
                      onClick={() => navigate(`/review/${attempt.id}`)}
                      className="group flex w-full items-center justify-between rounded-[10px] px-2.5 py-2 text-left transition duration-200 ease-apple hover:bg-subtle"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <History size={14} className="shrink-0 text-ink-muted" />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-ink">
                            {q.topic}
                          </p>
                          <p className="truncate text-xs text-ink-muted">
                            {q.subject}
                          </p>
                        </div>
                      </div>
                      <span className="font-mono-tabular shrink-0 rounded-full bg-subtle px-2.5 py-0.5 text-xs font-medium text-ink-secondary">
                        {attempt.evaluation?.total_score ?? "—"} / 10
                      </span>
                    </button>
                  );
                })}
              </div>
            </>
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
  const isActiveExam =
    pathname.startsWith("/exam/") ||
    (pathname.startsWith("/sprint/") && !pathname.endsWith("/review"));

  if (isActiveExam) return null;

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
  const pathname = usePathname();
  const { notify, openSearch } = useAppFeedback();
  const { showCompanion, setShowCompanion } = useMascot();
  const profile = useStudyStore((s) => s.profile);
  const updateProfile = useStudyStore((s) => s.updateProfile);
  const resetDemoData = useStudyStore((s) => s.resetDemoData);
  const [prefsOpen, setPrefsOpen] = useState(false);
  const [nameInput, setNameInput] = useState(profile.name);

  useEffect(() => {
    setNameInput(profile.name);
  }, [profile.name]);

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
      : "overview";

  const initial = (profile.name.trim()[0] ?? "P").toUpperCase();

  function saveName() {
    const cleaned = nameInput.trim() || "Patrick";
    updateProfile({ name: cleaned });
    notify(`Profile updated for ${cleaned}`);
  }

  return (
    <header className="apple-chrome safe-pt sticky top-0 z-30 w-full max-w-full overflow-x-clip border-b border-border-default">
      <div className="mx-auto flex h-14 w-full max-w-[1320px] items-center justify-between gap-2 px-3.5 sm:px-5 lg:gap-4 lg:px-8">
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
                className={`relative whitespace-nowrap rounded-[7px] px-2.5 py-1.5 text-[12.5px] transition-colors active:scale-[0.98] lg:px-3.5 lg:text-[13px] ${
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
            <Search size={14} strokeWidth={2} className="text-ink-muted lg:h-[13px] lg:w-[13px]" />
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
            onClick={() => setPrefsOpen((v) => !v)}
            aria-expanded={prefsOpen}
            aria-label="Study preferences and profile"
            className="apple-btn-secondary flex h-9 w-9 shrink-0 items-center justify-center gap-1.5 text-xs font-medium text-ink lg:h-8 lg:w-auto lg:gap-2 lg:px-2"
          >
            <span
              className="grid h-6 w-6 place-items-center rounded-[6px] font-mono text-[11px] font-semibold lg:h-5 lg:w-5"
              style={{
                background: "var(--accent-soft)",
                color: "var(--accent-primary)",
              }}
            >
              {initial}
            </span>
            <span className="hidden max-w-[90px] truncate xl:inline">
              {profile.name}
            </span>
            <SlidersHorizontal size={12} className="hidden text-ink-muted lg:inline" />
          </button>

          <AnimatePresence>
            {prefsOpen && (
              <>
                <div
                  className="fixed inset-0 z-30"
                  onClick={() => setPrefsOpen(false)}
                />
                <motion.div
                  initial={{ opacity: 0, y: -6, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -6, scale: 0.96 }}
                  transition={springs.snappy}
                  className="apple-card absolute right-0 top-[48px] z-40 w-[308px] max-w-[calc(100vw-1.5rem)] origin-top-right p-4 shadow-xl md:top-[44px]"
                >
                <div className="flex items-center justify-between border-b border-border-default pb-3">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-secondary">
                    Workbench Preferences
                  </h3>
                  <button
                    type="button"
                    onClick={() => setPrefsOpen(false)}
                    className="rounded-[6px] p-1 text-ink-muted transition hover:bg-subtle hover:text-ink"
                  >
                    <X size={14} />
                  </button>
                </div>

                <div className="mt-4 space-y-4">
                  <div>
                    <label className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                      Appearance
                    </label>
                    <div className="mt-1.5">
                      <ThemeToggle layoutGroup="prefs" />
                    </div>
                  </div>

                  <div>
                    <label className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                      Candidate Name
                    </label>
                    <div className="mt-1.5 flex gap-1.5">
                      <input
                        value={nameInput}
                        onChange={(e) => setNameInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") saveName();
                        }}
                        className="w-full rounded-[8px] border border-border-default bg-subtle px-2.5 py-1.5 text-xs text-ink focus:border-accent-primary focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={saveName}
                        className="apple-btn-primary grid h-8 w-8 shrink-0 place-items-center"
                        aria-label="Save name"
                      >
                        <Check size={14} />
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                      Default Exam Track
                    </label>
                    <div className="apple-segmented mt-1.5 grid grid-cols-2 gap-0.5">
                      {(
                        [
                          { id: "SC_BAR", label: "SC Bar", icon: Gavel },
                          { id: "LAW_SCHOOL", label: "Law School", icon: BookOpen },
                        ] as const
                      ).map((opt) => {
                        const active = profile.defaultMode === opt.id;
                        const Icon = opt.icon;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              updateProfile({ defaultMode: opt.id });
                              notify(`Switched default track to ${opt.label}`);
                            }}
                            className={`flex items-center justify-center gap-1.5 py-1.5 text-xs font-medium transition-all duration-200 ease-apple ${
                              active
                                ? "apple-segmented-thumb font-semibold"
                                : "rounded-[7px] text-ink-muted hover:text-ink"
                            }`}
                          >
                            <Icon size={12} />
                            <span>{opt.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between">
                      <label className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                        Essay Timer
                      </label>
                      <span className="font-mono-tabular flex items-center gap-1 text-xs font-semibold text-ink">
                        <Clock3 size={12} className="text-ink-muted" />{" "}
                        {profile.timerMinutes} min
                      </span>
                    </div>
                    <div className="apple-segmented mt-1.5 grid grid-cols-3 gap-0.5">
                      {[8, 12, 15].map((mins) => {
                        const active = profile.timerMinutes === mins;
                        return (
                          <button
                            key={mins}
                            type="button"
                            onClick={() => {
                              updateProfile({ timerMinutes: mins });
                              notify(`Default timer set to ${mins} minutes`);
                            }}
                            className={`py-1.5 font-mono text-xs font-medium transition-all duration-200 ease-apple ${
                              active
                                ? "apple-segmented-thumb font-semibold"
                                : "rounded-[7px] text-ink-muted hover:text-ink"
                            }`}
                          >
                            {mins}m
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-3 border-t border-border-default pt-3">
                    <div>
                      <p className="text-xs font-medium text-ink">
                        Codal Cat Companion
                      </p>
                      <p className="text-[11px] text-ink-muted">
                        Embedded ALAC coach &amp; Practice Lab buddy
                      </p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={showCompanion}
                      aria-label="Toggle Codal Cat companion"
                      onClick={() => {
                        const next = !showCompanion;
                        setShowCompanion(next);
                        notify(
                          next
                            ? "Codal Cat companion enabled"
                            : "Codal Cat companion hidden",
                          { tone: "info" }
                        );
                      }}
                      className={`relative inline-flex h-6 w-10 shrink-0 items-center rounded-full transition-colors duration-200 ${
                        showCompanion ? "bg-accent-primary" : "bg-track"
                      }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 rounded-full bg-white shadow-sm transition-transform duration-200 ${
                          showCompanion ? "translate-x-5" : "translate-x-1"
                        }`}
                      />
                    </button>
                  </div>

                  <div className="border-t border-border-default pt-3">
                    <button
                      type="button"
                      onClick={() => {
                        resetDemoData();
                        setPrefsOpen(false);
                        notify("Sample progress and essays restored", {
                          tone: "info",
                        });
                      }}
                      className="apple-btn-secondary flex w-full items-center justify-center gap-1.5 py-2 text-xs font-medium text-ink-secondary"
                    >
                      <RotateCcw size={12} /> Reset sample data
                    </button>
                  </div>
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
