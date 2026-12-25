"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  BookOpen,
  FilePlus2,
  FileText,
  Gavel,
  History,
  Layers,
  Loader2,
  Search,
  type LucideIcon,
} from "lucide-react";
import { MiniMockQuotaDialog, useSessionLauncher } from "@/components/study/SessionLauncher";
import { Notice } from "@/components/ui/Notice";
import { api } from "@/lib/api/client";
import type { QuestionSummary } from "@/lib/contracts/api";
import { filterVisibleQuestions } from "@/lib/corpus/content-flags";
import { modalBackdrop, modalSurface } from "@/lib/motion";
import { useStudyStore } from "@/lib/store";
import { getAllBankQuestions } from "@/lib/syllabus/ph-subjects";

const MIN_REMOTE_QUERY = 3;

export function CommandPalette({
  open,
  onClose,
  onOpenGenerator,
}: {
  open: boolean;
  onClose: () => void;
  onOpenGenerator: () => void;
}) {
  return (
    <AnimatePresence>
      {open && <Palette onClose={onClose} onOpenGenerator={onOpenGenerator} />}
    </AnimatePresence>
  );
}

function Palette({ onClose, onOpenGenerator }: { onClose: () => void; onOpenGenerator: () => void }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [pastBar, setPastBar] = useState<QuestionSummary[]>([]);
  const attempts = useStudyStore((s) => s.attempts);
  const customQuestions = useStudyStore((s) => s.customQuestions);
  const resolveQuestion = useStudyStore((s) => s.resolveQuestion);
  const {
    launchSession,
    launchingKey,
    error,
    pendingMiniMock,
    cancelMiniMock,
    openUpgrade,
  } = useSessionLauncher();
  const closedRef = useRef(false);
  const closePalette = useCallback(() => {
    if (closedRef.current) return;
    closedRef.current = true;
    onClose();
  }, [onClose]);

  // A new session opens its own page, so the search box must not stay behind it.
  const pathname = usePathname();
  const openedOn = useRef(pathname);
  useEffect(() => {
    if (pathname !== openedOn.current) closePalette();
  }, [pathname, closePalette]);

  function sessionIds() {
    return new Set(useStudyStore.getState().sprints.map((sprint) => sprint.id));
  }

  // Close only once a session actually exists, so a failed launch keeps the
  // palette open to show its error and a quota prompt keeps it behind the dialog.
  async function launchFromPalette(kind: "SPRINT_3" | "MOCK_BAR_6") {
    const before = sessionIds();
    await launchSession(kind);
    const started = useStudyStore.getState().sprints.some(
      (sprint) => !before.has(sprint.id)
    );
    if (started) closePalette();
  }

  async function confirmPendingMiniMock() {
    if (!pendingMiniMock) return;
    const before = sessionIds();
    await launchSession("MOCK_BAR_6", {
      ...pendingMiniMock.options,
      bypassQuotaPrompt: true,
    });
    const started = useStudyStore.getState().sprints.some(
      (sprint) => !before.has(sprint.id)
    );
    if (started) closePalette();
  }


  const needle = query.trim().toLowerCase();

  // Official questions live on the server. A failed lookup just leaves local results.
  useEffect(() => {
    setPastBar([]);
    if (needle.length < MIN_REMOTE_QUERY) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      api
        .questions({ source: "SC_BAR", q: needle, limit: 5 }, controller.signal)
        .then((res) => setPastBar(filterVisibleQuestions(res.questions)))
        .catch(() => undefined);
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [needle]);

  const originals = useMemo(() => {
    const all = getAllBankQuestions(customQuestions);
    if (!needle) return all.slice(0, 6);
    return all
      .filter((q) =>
        [q.subject, q.topic, q.questionPrompt].some((text) => text.toLowerCase().includes(needle))
      )
      .slice(0, 12);
  }, [needle, customQuestions]);

  const reviews = useMemo(
    () =>
      attempts
        .map((attempt) => ({ attempt, question: resolveQuestion(attempt.questionId) }))
        .filter(
          ({ attempt, question }) =>
            !needle ||
            [question?.subject, question?.topic, attempt.answer].some((text) =>
              text?.toLowerCase().includes(needle)
            )
        )
        .slice(0, 3),
    [attempts, needle, resolveQuestion]
  );

  function navigate(href: string) {
    closePalette();
    router.push(href);
  }

  const nothing = needle && !originals.length && !reviews.length && !pastBar.length;

  return (
    <>
      <motion.div
        variants={modalBackdrop}
        initial="hidden"
        animate="visible"
        exit="exit"
        onClick={onClose}
        className="fixed inset-0 z-[75] flex items-end justify-center bg-black/35 backdrop-blur-sm sm:items-start sm:px-4 sm:pt-[10vh]"
      >
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="Search"
          variants={modalSurface}
          initial="hidden"
          animate="visible"
          exit="exit"
          onClick={(e) => e.stopPropagation()}
          className="apple-card safe-pb flex max-h-[85dvh] w-full max-w-xl flex-col overflow-hidden rounded-b-none rounded-t-[20px] shadow-xl sm:max-h-[80vh] sm:rounded-[14px]"
        >
          <div className="flex items-center gap-3 border-b border-border-default pl-4 pr-2">
            <Search size={16} className="shrink-0 text-accent-primary" aria-hidden="true" />
            <input
              autoFocus
              type="search"
              aria-label="Search subjects, questions and essays"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Subject, topic, or words from an essay"
              className="h-14 w-full min-w-0 bg-transparent text-base text-ink placeholder:text-ink-muted focus:outline-none sm:text-sm"
            />
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] shrink-0 rounded-[8px] px-3 text-xs font-medium text-ink-secondary hover:text-ink"
            >
              Close
            </button>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto p-3">
            {error && (
              <div className="mb-3">
                <Notice>{error.message}</Notice>
              </div>
            )}

            {!needle && (
              <div className="mb-3 grid grid-cols-2 gap-2">
                <QuickAction
                  icon={Layers}
                  title="3-Question Bar Sprint"
                  detail="36 min"
                  busy={launchingKey === "SPRINT_3"}
                  disabled={launchingKey !== null}
                  onClick={() => void launchFromPalette("SPRINT_3")}
                />
                <QuickAction
                  icon={Gavel}
                  title="6-Subject Mini Mock"
                  detail="72 min"
                  busy={launchingKey === "MOCK_BAR_6"}
                  disabled={launchingKey !== null}
                  onClick={() => void launchFromPalette("MOCK_BAR_6")}
                />
                <QuickAction
                  icon={FilePlus2}
                  title="Generate Question"
                  detail="AI-written practice problem"
                  onClick={() => {
                    closePalette();
                    onOpenGenerator();
                  }}
                />
                <QuickAction
                  icon={BookOpen}
                  title="Practice Lab"
                  detail="Doctrines and flashcards"
                  onClick={() => navigate("/practice-lab")}
                />
              </div>
            )}

            <ResultGroup title="Past Bar questions" show={pastBar.length > 0}>
              {pastBar.map((item) => (
                <ResultRow
                  key={item.id}
                  icon={FileText}
                  title={item.sourceLabel}
                  detail={item.preview}
                  onClick={() => navigate(`/exam/${item.id}`)}
                />
              ))}
            </ResultGroup>

            <ResultGroup title="Practice problems" show={originals.length > 0}>
              {originals.map((item) => (
                <ResultRow
                  key={item.id}
                  icon={Gavel}
                  title={item.topic}
                  detail={item.subject}
                  onClick={() => navigate(`/exam/${item.id}`)}
                />
              ))}
            </ResultGroup>

            <ResultGroup title="Your essays" show={reviews.length > 0}>
              {reviews.map(({ attempt, question }) => (
                <ResultRow
                  key={attempt.id}
                  icon={History}
                  title={question?.topic ?? "Essay"}
                  detail={question?.subject ?? "The question is no longer available"}
                  trailing={
                    attempt.evaluation ? `${attempt.evaluation.total_score} / 10` : "Not graded"
                  }
                  onClick={() => navigate(`/review/${attempt.id}`)}
                />
              ))}
            </ResultGroup>

            {nothing && (
              <p className="px-2.5 py-6 text-center text-[13px] text-ink-secondary">
                Nothing matches “{query.trim()}”. Try a subject, a code article, or a doctrine.
              </p>
            )}
          </div>
        </motion.div>
      </motion.div>
      <MiniMockQuotaDialog
        pending={pendingMiniMock}
        busy={launchingKey === "MOCK_BAR_6"}
        onConfirm={() => void confirmPendingMiniMock()}
        onCancel={cancelMiniMock}
        onUpgrade={() => openUpgrade()}
      />
    </>
  );
}

function QuickAction({
  icon: Icon,
  title,
  detail,
  busy = false,
  disabled = false,
  onClick,
}: {
  icon: LucideIcon;
  title: string;
  detail: string;
  busy?: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="flex min-h-[56px] items-center gap-2.5 rounded-[10px] bg-subtle p-3 text-left transition duration-200 ease-apple hover:bg-track active:scale-[0.99] disabled:opacity-60"
    >
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[8px] bg-accent-soft text-accent-primary">
        {busy ? (
          <Loader2 size={15} className="animate-spin" aria-hidden="true" />
        ) : (
          <Icon size={15} aria-hidden="true" />
        )}
      </span>
      <span className="min-w-0">
        <span className="block text-xs font-semibold text-ink">{title}</span>
        <span className="block text-[11px] text-ink-secondary">{busy ? "Starting…" : detail}</span>
      </span>
    </button>
  );
}

function ResultGroup({
  title,
  show,
  children,
}: {
  title: string;
  show: boolean;
  children: React.ReactNode;
}) {
  if (!show) return null;
  return (
    <section className="mb-3">
      <h2 className="px-2.5 pb-1 text-xs font-semibold text-ink-secondary">{title}</h2>
      {children}
    </section>
  );
}

function ResultRow({
  icon: Icon,
  title,
  detail,
  trailing,
  onClick,
}: {
  icon: LucideIcon;
  title: string;
  detail: string;
  trailing?: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex min-h-[48px] w-full items-center justify-between gap-3 rounded-[10px] px-2.5 py-2 text-left transition duration-200 ease-apple hover:bg-subtle"
    >
      <span className="flex min-w-0 items-center gap-2.5">
        <Icon size={14} className="shrink-0 text-ink-muted" aria-hidden="true" />
        <span className="min-w-0">
          <span className="block truncate text-sm font-medium text-ink">{title}</span>
          <span className="block truncate text-xs text-ink-secondary">{detail}</span>
        </span>
      </span>
      {trailing ? (
        <span className="font-mono-tabular shrink-0 text-xs font-medium text-ink-secondary">
          {trailing}
        </span>
      ) : (
        <ArrowRight
          size={13}
          className="shrink-0 text-ink-muted transition group-hover:translate-x-0.5"
          aria-hidden="true"
        />
      )}
    </button>
  );
}
