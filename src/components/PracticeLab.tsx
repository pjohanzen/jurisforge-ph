"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Eye,
  FileText,
  FolderOpen,
  Layers,
  Loader2,
  RotateCcw,
  Trash2,
  XCircle,
} from "lucide-react";
import { StudyHeader, useAppFeedback } from "@/components/AppShell";
import { CodalCat } from "@/components/mascot/CodalCat";
import { useMascot } from "@/components/mascot/MascotProvider";
import {
  fadeUpItem,
  springs,
  staggerContainer,
  tapScale,
} from "@/lib/motion";
import { useStudyStore } from "@/lib/store";
import { SC_BAR_CUTOFF_LABEL } from "@/lib/syllabus/ph-subjects";
import type {
  ExamQuestion,
  SpjiSubjectId,
  StudyPack,
  StudyPackQuestion,
} from "@/types/exam";

const STORAGE_KEY = "jurisforge-practice-lab-v1";

const GENERATING_STATUS_LINES = [
  "Cross-checking QuAMTO doctrines...",
  "Structuring flashcards & distinctions...",
  "Drafting SC Bar-style essays...",
];

type WorkspaceTab = "doctrines" | "flashcards" | "questions";
type DoctrineStatus = "remembered" | "missed";

interface PackProgress {
  doctrineStatus: Record<string, DoctrineStatus>;
  masteredCardIds: string[];
}

interface PersistedLabState {
  packs: StudyPack[];
  activePackId: string | null;
  progressByPack: Record<string, PackProgress>;
}

const LAW_SUBJECT_GROUPS: { label: string; subjects: string[] }[] = [
  {
    label: "Civil & Family Law",
    subjects: [
      "Persons and Family Relations",
      "Obligations and Contracts",
      "Property",
      "Sales",
      "Succession",
      "Torts and Damages",
      "Credit Transactions",
      "Land Titles and Deeds",
      "Conflict of Laws",
    ],
  },
  {
    label: "Political & Constitutional Law",
    subjects: [
      "Constitutional Law I",
      "Constitutional Law II",
      "Administrative Law",
      "Election Law",
      "Public International Law",
      "Statutory Construction",
    ],
  },
  {
    label: "Criminal Law",
    subjects: ["Criminal Law I", "Criminal Law II", "Special Penal Laws"],
  },
  {
    label: "Commercial & Taxation Law",
    subjects: [
      "Corporation Law (RCC)",
      "Negotiable Instruments",
      "Insurance Law",
      "Intellectual Property Law",
      "Transportation Law",
      "Taxation I (Income & Transfer)",
      "Taxation II (Remedies & Local Tax)",
    ],
  },
  {
    label: "Labor & Social Legislation",
    subjects: ["Labor Standards", "Labor Relations"],
  },
  {
    label: "Remedial Law & Legal Ethics",
    subjects: [
      "Civil Procedure",
      "Criminal Procedure",
      "Evidence",
      "Special Proceedings",
      "Legal and Judicial Ethics (CPRA)",
    ],
  },
];

const ALL_LAW_SUBJECTS = LAW_SUBJECT_GROUPS.flatMap((g) => g.subjects);

function inferSubjectBucket(subject: string): SpjiSubjectId {
  const lower = subject.toLowerCase();
  if (
    /consti|polit|admin|election|international|statutory|public/.test(lower)
  ) {
    return "political";
  }
  if (/corp|comm|negot|insur|ip|intellect|transport|tax|nirc/.test(lower)) {
    return "commercial-tax";
  }
  if (/labor|employ|social|agrarian/.test(lower)) {
    return "labor";
  }
  if (/crim|penal|rpc|drugs|vawc/.test(lower)) {
    return "criminal";
  }
  if (/remed|proc|evid|special proc|ethic|cpra|notar/.test(lower)) {
    return "remedial-ethics";
  }
  return "civil";
}

const QUICK_FILL_CHIPS: Record<SpjiSubjectId, string[]> = {
  political: [
    "Bill of Rights: Prior Restraint, Warrantless Searches & Custodial Rights",
    "Separation of Powers: Legislative Inquiries & Contempt Power",
    "Judicial Review, Standing & Condonation Doctrine",
    "State Immunity & Archipelagic / EEZ Sovereign Rights",
  ],
  "commercial-tax": [
    "Revised Corporation Code: Piercing the Veil & One Person Corporations",
    "IP Code Trademark Infringement (Dominancy Test) & Insurance Incontestability",
    "NIRC Donor's Tax (Sec. 100 TRAIN) & BIR Assessment Due Process (LOA/PAN)",
    "CTA Jurisdiction, Prescription of Assessments & Local RPT Exemptions",
  ],
  civil: [
    "Persons & Family: Foreign Divorce (Art. 26[2]) & Psychological Incapacity (Art. 36)",
    "Obligations & Sales: Fortuitous Event, Statute of Frauds & Double Sale (Art. 1544)",
    "Property & Succession: Builder in Good Faith (Art. 448) & Preterition (Art. 854)",
    "Torts & Land Titles: Vicarious Liability, Res Ipsa Loquitur & Torrens IPV",
  ],
  labor: [
    "Employer-Employee Relationship (Four-Fold Test) & Labor-Only Contracting",
    "Illegal Dismissal, Twin-Notice Due Process & Constructive Dismissal",
    "Probationary Standards, Project Employment & Floating Status (>6 Months)",
    "Authorized Causes (Retrenchment), Non-Diminution & Quitclaims",
  ],
  criminal: [
    "Book I: Self-Defense, Mistake of Fact, Impossible Crime & Aberratio Ictus",
    "Stages of Execution, Implied Conspiracy & Minority (R.A. 9344)",
    "Book II: Treachery in Murder, Robbery with Homicide & Qualified Theft vs. Estafa",
    "Special Penal Laws: R.A. 9165 Chain of Custody & R.A. 9262 Anti-VAWC",
  ],
  "remedial-ethics": [
    "Civil Procedure: Jurisdiction, Substituted Service (2019 Rules) & Forum Shopping",
    "Rule 65 Certiorari, Hierarchy of Courts & Civil vs. Criminal Demurrer",
    "Criminal Procedure & Evidence: Warrantless Arrests, Dying Declaration & Amparo",
    "CPRA Legal Ethics: Conflict of Interest, Client Funds, Social Media & Notarial Rules",
  ],
};

function splitPromptForExamRoom(fullPrompt: string): {
  factPattern: string;
  questionPrompt: string;
} {
  const cleaned = fullPrompt.trim();
  const sentences = cleaned.match(/[^.?!]+[.?!]+/g) ?? [cleaned];
  if (sentences.length <= 1) {
    return { factPattern: cleaned, questionPrompt: "Explain your answer." };
  }
  const last = sentences[sentences.length - 1].trim();
  const secondLast =
    sentences.length >= 2 ? sentences[sentences.length - 2].trim() : "";

  if (
    /^(explain|briefly explain|discuss|reason|justify)/i.test(last) &&
    secondLast.endsWith("?")
  ) {
    return {
      factPattern: sentences.slice(0, -2).join(" ").trim(),
      questionPrompt: `${secondLast} ${last}`.trim(),
    };
  }
  return {
    factPattern: sentences.slice(0, -1).join(" ").trim(),
    questionPrompt: last,
  };
}

function emptyProgress(): PackProgress {
  return { doctrineStatus: {}, masteredCardIds: [] };
}

export function PracticeLab() {
  const router = useRouter();
  const { notify } = useAppFeedback();
  const {
    setMascotState,
    react,
    setInlineVisible,
    addEnergy,
    showCompanion,
    hydrated: mascotHydrated,
  } = useMascot();
  const showCat = !mascotHydrated || showCompanion;
  const addCustomQuestion = useStudyStore((s) => s.addCustomQuestion);

  const [subject, setSubject] = useState<string>("Obligations and Contracts");
  const [subjectMenuOpen, setSubjectMenuOpen] = useState(false);
  const subjectBoxRef = useRef<HTMLDivElement>(null);
  const [coverage, setCoverage] = useState("");
  const [questionCount, setQuestionCount] = useState<number>(3);
  const [generating, setGenerating] = useState(false);
  const [genStatusIndex, setGenStatusIndex] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const celebratedDoctrinesRef = useRef<string | null>(null);
  const celebratedFlashcardsRef = useRef<string | null>(null);

  const [packs, setPacks] = useState<StudyPack[]>([]);
  const [activePackId, setActivePackId] = useState<string | null>(null);
  const [progressByPack, setProgressByPack] = useState<
    Record<string, PackProgress>
  >({});
  const [hydrated, setHydrated] = useState(false);

  const [activeTab, setActiveTab] = useState<WorkspaceTab>("doctrines");
  const [savedDrawerOpen, setSavedDrawerOpen] = useState(false);

  // Tab 1: Doctrines & Recall state
  const [doctrineMode, setDoctrineMode] = useState<"study" | "test">("study");
  const [revealedDoctrineIds, setRevealedDoctrineIds] = useState<
    Record<string, boolean>
  >({});
  const [prioritizeMissed, setPrioritizeMissed] = useState(false);

  // Tab 2: Flashcards session state
  const [cardQueue, setCardQueue] = useState<string[]>([]);
  const [cardFlipped, setCardFlipped] = useState(false);
  const [sessionDoneCount, setSessionDoneCount] = useState(0);

  // Tab 3: Practice Questions collapsible outlines
  const [openOutlineIds, setOpenOutlineIds] = useState<Record<string, boolean>>(
    {}
  );

  // Load persisted packs & progress from localStorage
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<PersistedLabState>;
        if (Array.isArray(parsed.packs)) {
          setPacks(parsed.packs);
          setActivePackId(
            parsed.activePackId &&
              parsed.packs.some((p) => p.id === parsed.activePackId)
              ? parsed.activePackId
              : parsed.packs[0]?.id ?? null
          );
        }
        if (parsed.progressByPack && typeof parsed.progressByPack === "object") {
          setProgressByPack(parsed.progressByPack);
        }
      }
    } catch {
      // Ignore malformed storage
    }
    setHydrated(true);
  }, []);

  // Persist packs & progress to localStorage
  useEffect(() => {
    if (!hydrated) return;
    try {
      const payload: PersistedLabState = {
        packs,
        activePackId,
        progressByPack,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }, [packs, activePackId, progressByPack, hydrated]);

  const activePack = useMemo(
    () => packs.find((p) => p.id === activePackId) ?? packs[0] ?? null,
    [packs, activePackId]
  );

  const activeProgress: PackProgress = useMemo(() => {
    if (!activePack) return emptyProgress();
    return progressByPack[activePack.id] ?? emptyProgress();
  }, [activePack, progressByPack]);

  // Reset per-pack interactive states when switching active pack
  useEffect(() => {
    if (!activePack) {
      setCardQueue([]);
      setCardFlipped(false);
      setSessionDoneCount(0);
      return;
    }
    setCardQueue(activePack.flashcards.map((c) => c.id));
    setCardFlipped(false);
    setSessionDoneCount(0);
    setRevealedDoctrineIds({});
    setOpenOutlineIds({});
  }, [activePack]);

  const currentCard = useMemo(() => {
    if (!activePack || cardQueue.length === 0) return null;
    return activePack.flashcards.find((c) => c.id === cardQueue[0]) ?? null;
  }, [activePack, cardQueue]);

  const handleRateCard = useCallback(
    (rating: "again" | "hard" | "got_it") => {
      if (!activePack || !currentCard) return;
      const currentId = currentCard.id;

      setCardQueue((prev) => {
        const rest = prev.slice(1);
        if (rating === "got_it") {
          return rest;
        }
        if (rating === "again") {
          // Re-queue soon (2 cards ahead or end)
          const insertAt = Math.min(2, rest.length);
          return [...rest.slice(0, insertAt), currentId, ...rest.slice(insertAt)];
        }
        // Hard: re-queue at end of active session
        return [...rest, currentId];
      });
      setCardFlipped(false);

      if (rating === "got_it") {
        setSessionDoneCount((c) => c + 1);
        addEnergy(1, false);
        react(
          "passed",
          "Sharp recall! One card closer to clearing the deck.",
          2800
        );
        setProgressByPack((prev) => {
          const current = prev[activePack.id] ?? emptyProgress();
          const set = new Set(current.masteredCardIds);
          set.add(currentId);
          return {
            ...prev,
            [activePack.id]: {
              ...current,
              masteredCardIds: Array.from(set),
            },
          };
        });
      } else if (rating === "again") {
        react(
          "analyzing",
          "Re-queued soon—nail the codal requisites on the next pass.",
          3000
        );
      }
    },
    [activePack, currentCard, addEnergy, react]
  );

  // Flashcard keyboard shortcuts (Space, 1, 2, 3) — strictly ignored in form fields
  useEffect(() => {
    if (activeTab !== "flashcards" || !currentCard) return;

    function onKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.code === "Space") {
        e.preventDefault();
        setCardFlipped((f) => !f);
      } else if (e.key === "1") {
        e.preventDefault();
        handleRateCard("again");
      } else if (e.key === "2") {
        e.preventDefault();
        handleRateCard("hard");
      } else if (e.key === "3") {
        e.preventDefault();
        handleRateCard("got_it");
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeTab, currentCard, handleRateCard]);

  async function handleGeneratePack(e?: React.FormEvent) {
    e?.preventDefault();
    const cleanSubject = subject.trim();
    const trimmed = coverage.trim();
    if (cleanSubject.length < 2) {
      setErrorMsg("Enter or choose a law subject first.");
      return;
    }
    if (trimmed.length < 3) {
      setErrorMsg("Enter your topic coverage or click a quick-fill chip below.");
      return;
    }

    setGenerating(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/practice-lab/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subject: cleanSubject,
          coverage: trimmed,
          questionCount,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "Unable to generate study pack.");
      }

      const pack = data as StudyPack;
      setPacks((prev) => [pack, ...prev]);
      setActivePackId(pack.id);
      setActiveTab("doctrines");
      setDoctrineMode("study");
      notify(
        `Study pack ready: ${pack.doctrines.length} doctrines, ${pack.flashcards.length} flashcards, ${pack.practiceQuestions.length} questions`
      );
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Failed to generate study pack.";
      setErrorMsg(msg);
    } finally {
      setGenerating(false);
    }
  }

  function handleDeletePack(packId: string) {
    setPacks((prev) => {
      const next = prev.filter((p) => p.id !== packId);
      if (activePackId === packId) {
        setActivePackId(next[0]?.id ?? null);
      }
      return next;
    });
    setProgressByPack((prev) => {
      const copy = { ...prev };
      delete copy[packId];
      return copy;
    });
    notify("Study pack removed", { tone: "info" });
  }

  function setDoctrineMark(doctrineId: string, status: DoctrineStatus) {
    if (!activePack) return;
    if (status === "remembered") {
      addEnergy(1, false);
      react("passed", "Locked in! Strong doctrinal recall.", 3000);
    } else {
      react("analyzing", "Flagged for review—re-test this one next.", 3600);
    }
    setProgressByPack((prev) => {
      const current = prev[activePack.id] ?? emptyProgress();
      return {
        ...prev,
        [activePack.id]: {
          ...current,
          doctrineStatus: {
            ...current.doctrineStatus,
            [doctrineId]: status,
          },
        },
      };
    });
  }

  function handleOpenInExamRoom(q: StudyPackQuestion) {
    if (!activePack) return;
    const { factPattern, questionPrompt } = splitPromptForExamRoom(q.prompt);
    const examQuestion: ExamQuestion = {
      id: q.id,
      spjiSubjectId: activePack.spjiSubjectId,
      subject: activePack.subject,
      topic: q.topic,
      yearLevel: "BAR",
      mode: "SC_BAR",
      difficulty: "BAR_STANDARD",
      cutOffLabel: SC_BAR_CUTOFF_LABEL,
      factPattern,
      questionPrompt,
      suggestedAnswer: q.suggestedAlacSummary,
      controllingDoctrines: q.keyIssues.map((issue) => ({
        citation: activePack.subject,
        summary: issue,
      })),
      materialFacts: q.keyIssues.slice(0, 4),
      timeLimitSeconds: 720,
      isGenerated: true,
    };
    addCustomQuestion(examQuestion);
    router.push(`/exam/${examQuestion.id}`);
  }

  const orderedDoctrines = useMemo(() => {
    if (!activePack) return [];
    if (!prioritizeMissed) return activePack.doctrines;
    return [...activePack.doctrines].sort((a, b) => {
      const sa = activeProgress.doctrineStatus[a.id];
      const sb = activeProgress.doctrineStatus[b.id];
      const rank = (s?: DoctrineStatus) =>
        s === "missed" ? 0 : s === undefined ? 1 : 2;
      return rank(sa) - rank(sb);
    });
  }, [activePack, activeProgress.doctrineStatus, prioritizeMissed]);

  const masteredDoctrineCount = useMemo(() => {
    if (!activePack) return 0;
    return activePack.doctrines.filter(
      (d) => activeProgress.doctrineStatus[d.id] === "remembered"
    ).length;
  }, [activePack, activeProgress.doctrineStatus]);

  const missedDoctrineCount = useMemo(() => {
    if (!activePack) return 0;
    return activePack.doctrines.filter(
      (d) => activeProgress.doctrineStatus[d.id] === "missed"
    ).length;
  }, [activePack, activeProgress.doctrineStatus]);

  // Rotate PH law status lines & sync Codal Cat during study-pack generation
  useEffect(() => {
    if (!generating) return;
    setGenStatusIndex(0);
    setMascotState("generating", { message: GENERATING_STATUS_LINES[0] });
    const id = window.setInterval(() => {
      setGenStatusIndex((prev) => {
        const next = (prev + 1) % GENERATING_STATUS_LINES.length;
        setMascotState("generating", { message: GENERATING_STATUS_LINES[next] });
        return next;
      });
    }, 1500);
    return () => {
      window.clearInterval(id);
      setMascotState(null);
    };
  }, [generating, setMascotState]);

  const allDoctrinesMastered = Boolean(
    activePack &&
      doctrineMode === "test" &&
      activePack.doctrines.length > 0 &&
      masteredDoctrineCount === activePack.doctrines.length
  );

  const hasInlinePracticeCat = Boolean(
    showCat &&
      (generating ||
        !activePack ||
        (activeTab === "flashcards" && !currentCard) ||
        (activeTab === "doctrines" && allDoctrinesMastered))
  );

  useEffect(() => {
    setInlineVisible("practice-lab-inline", hasInlinePracticeCat);
    return () => setInlineVisible("practice-lab-inline", false);
  }, [hasInlinePracticeCat, setInlineVisible]);

  useEffect(() => {
    if (!activePack || !allDoctrinesMastered) return;
    if (celebratedDoctrinesRef.current === activePack.id) return;
    celebratedDoctrinesRef.current = activePack.id;
    setMascotState("passed", {
      message: `All ${activePack.doctrines.length} doctrines mastered!`,
      durationMs: 4500,
    });
  }, [activePack, allDoctrinesMastered, setMascotState]);

  useEffect(() => {
    if (
      !activePack ||
      activeTab !== "flashcards" ||
      activePack.flashcards.length === 0 ||
      cardQueue.length > 0
    ) {
      return;
    }
    const key = `${activePack.id}:${sessionDoneCount}`;
    if (celebratedFlashcardsRef.current === key) return;
    celebratedFlashcardsRef.current = key;
    setMascotState("passed", {
      message: "Deck cleared! Solid doctrinal recall.",
      durationMs: 4500,
    });
  }, [activePack, activeTab, cardQueue.length, sessionDoneCount, setMascotState]);

  // Close Apple subject popover on outside click or Escape
  useEffect(() => {
    if (!subjectMenuOpen) return;
    function onPointerDown(e: MouseEvent) {
      if (
        subjectBoxRef.current &&
        !subjectBoxRef.current.contains(e.target as Node)
      ) {
        setSubjectMenuOpen(false);
      }
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setSubjectMenuOpen(false);
    }
    document.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [subjectMenuOpen]);

  const filteredSubjectGroups = useMemo(() => {
    const q = subject.trim().toLowerCase();
    // If input exactly matches a known subject, show the full catalog so user can easily switch
    if (!q || ALL_LAW_SUBJECTS.some((s) => s.toLowerCase() === q)) {
      return LAW_SUBJECT_GROUPS;
    }
    return LAW_SUBJECT_GROUPS.map((group) => ({
      ...group,
      subjects: group.subjects.filter(
        (s) =>
          s.toLowerCase().includes(q) || group.label.toLowerCase().includes(q)
      ),
    })).filter((group) => group.subjects.length > 0);
  }, [subject]);

  const isExactCustomSubject = useMemo(() => {
    const q = subject.trim();
    if (!q) return false;
    return !ALL_LAW_SUBJECTS.some((s) => s.toLowerCase() === q.toLowerCase());
  }, [subject]);

  const quickChips = QUICK_FILL_CHIPS[inferSubjectBucket(subject)];

  return (
    <main className="min-h-screen w-full max-w-full overflow-x-clip bg-canvas text-ink">
      <StudyHeader />

      <motion.div
        variants={staggerContainer}
        initial="hidden"
        animate="visible"
        className="mx-auto max-w-[1160px] space-y-6 px-4 pb-24 pt-6 sm:px-6 md:pb-16 md:pt-8 lg:px-8"
      >
        {/* Page Header */}
        <motion.section
          variants={fadeUpItem}
          className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between"
        >
          <div>
            <h1 className="text-[28px] font-semibold leading-tight tracking-[-0.025em] text-ink">
              Practice Lab
            </h1>
            <p className="mt-1 text-[13.5px] text-ink-secondary">
              Turn your syllabus or recit coverage into doctrines, active-recall
              flashcards, and Bar-style essay drills.
            </p>
          </div>

          {packs.length > 0 && (
            <button
              type="button"
              onClick={() => setSavedDrawerOpen((v) => !v)}
              className="apple-btn-secondary inline-flex h-9 shrink-0 items-center gap-2 self-start px-3.5 text-xs font-medium text-ink sm:self-auto"
            >
              <FolderOpen size={14} className="text-accent-primary" />
              Saved Packs ({packs.length})
              {savedDrawerOpen ? (
                <ChevronUp size={13} />
              ) : (
                <ChevronDown size={13} />
              )}
            </button>
          )}
        </motion.section>

        {/* Collapsible Saved Packs Switcher */}
        <AnimatePresence initial={false}>
          {savedDrawerOpen && packs.length > 0 && (
            <motion.section
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={springs.smooth}
              className="overflow-hidden"
            >
              <div className="apple-card divide-y divide-border-default">
                {packs.map((pack) => {
                  const isActive = activePack?.id === pack.id;
                  const prog = progressByPack[pack.id] ?? emptyProgress();
                  const docDone = pack.doctrines.filter(
                    (d) => prog.doctrineStatus[d.id] === "remembered"
                  ).length;
                  return (
                    <div
                      key={pack.id}
                      className={`flex items-center justify-between gap-3 px-4 py-3 transition-colors ${
                        isActive ? "bg-accent-soft/50" : "hover:bg-subtle/60"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setActivePackId(pack.id);
                          setSavedDrawerOpen(false);
                        }}
                        className="min-w-0 flex-1 text-left"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[13px] font-semibold text-ink">
                            {pack.subject}
                          </span>
                          <span className="font-mono text-[11px] text-ink-muted">
                            {docDone}/{pack.doctrines.length} doctrines ·{" "}
                            {prog.masteredCardIds.length}/
                            {pack.flashcards.length} cards
                          </span>
                        </div>
                        <p className="mt-0.5 truncate text-xs text-ink-secondary">
                          {pack.coverage}
                        </p>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDeletePack(pack.id)}
                        aria-label="Delete study pack"
                        className="rounded-[7px] p-1.5 text-ink-muted transition hover:bg-[var(--status-alert-bg)] hover:text-status-alert"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  );
                })}
              </div>
            </motion.section>
          )}
        </AnimatePresence>

        {/* Compact Coverage Bar (Container 1) */}
        <motion.form
          variants={fadeUpItem}
          onSubmit={handleGeneratePack}
          className="apple-card p-5"
        >
          <div className="grid gap-3 sm:grid-cols-12">
            <div ref={subjectBoxRef} className="relative sm:col-span-5">
              <label
                htmlFor="practice-lab-subject"
                className="text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-muted"
              >
                Law Subject
              </label>
              <div className="relative mt-1.5">
                <input
                  id="practice-lab-subject"
                  type="text"
                  autoComplete="off"
                  value={subject}
                  onFocus={() => setSubjectMenuOpen(true)}
                  onChange={(e) => {
                    setSubject(e.target.value);
                    setSubjectMenuOpen(true);
                    if (errorMsg) setErrorMsg(null);
                  }}
                  placeholder="Search or type any law subject..."
                  className="h-11 w-full rounded-[10px] border border-border-default bg-subtle pl-3.5 pr-9 text-base font-medium text-ink placeholder:text-ink-muted transition focus:border-accent-primary focus:bg-surface focus:outline-none sm:h-10 sm:text-[13px]"
                />
                <button
                  type="button"
                  tabIndex={-1}
                  aria-label="Toggle law subject menu"
                  onClick={() => setSubjectMenuOpen((v) => !v)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-[6px] p-1 text-ink-muted transition hover:text-ink"
                >
                  {subjectMenuOpen ? (
                    <ChevronUp size={15} />
                  ) : (
                    <ChevronDown size={15} />
                  )}
                </button>
              </div>

              <AnimatePresence>
                {subjectMenuOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: -6, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -4, scale: 0.98 }}
                    transition={springs.snappy}
                    className="apple-chrome absolute left-0 right-0 top-[calc(100%+6px)] z-30 max-h-72 overflow-y-auto rounded-[12px] border border-border-strong p-1.5 shadow-xl"
                  >
                    {isExactCustomSubject && (
                      <button
                        type="button"
                        onClick={() => setSubjectMenuOpen(false)}
                        className="mb-1 flex w-full items-center justify-between rounded-[8px] bg-accent-soft px-2.5 py-2 text-left text-xs font-semibold text-accent-primary"
                      >
                        <span>Use &ldquo;{subject.trim()}&rdquo;</span>
                        <Check size={13} />
                      </button>
                    )}

                    {filteredSubjectGroups.map((group, gIdx) => (
                      <div
                        key={group.label}
                        className={gIdx > 0 ? "mt-1.5 border-t border-border-default pt-1.5" : ""}
                      >
                        <p className="px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-ink-muted">
                          {group.label}
                        </p>
                        {group.subjects.map((item) => {
                          const selected =
                            item.toLowerCase() === subject.trim().toLowerCase();
                          return (
                            <button
                              key={item}
                              type="button"
                              onClick={() => {
                                setSubject(item);
                                setSubjectMenuOpen(false);
                                if (errorMsg) setErrorMsg(null);
                              }}
                              className={`flex w-full items-center justify-between rounded-[8px] px-2.5 py-1.5 text-left text-[13px] transition-colors ${
                                selected
                                  ? "bg-accent-primary font-semibold text-white"
                                  : "text-ink hover:bg-subtle"
                              }`}
                            >
                              <span>{item}</span>
                              {selected && <Check size={13} />}
                            </button>
                          );
                        })}
                      </div>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <div className="sm:col-span-3">
              <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-muted">
                Practice Questions
              </span>
              <div className="apple-segmented mt-1.5 grid h-10 grid-cols-5 items-center">
                {[1, 2, 3, 4, 5].map((n) => {
                  const active = questionCount === n;
                  return (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setQuestionCount(n)}
                      className={`relative flex h-full items-center justify-center rounded-[7px] font-mono text-xs transition-colors ${
                        active
                          ? "font-semibold text-ink"
                          : "font-medium text-ink-secondary hover:text-ink"
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="practice-count-thumb"
                          transition={springs.snappy}
                          className="apple-segmented-thumb absolute inset-0"
                        />
                      )}
                      <span className="relative z-10">{n}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-end sm:col-span-4">
              <motion.button
                type="submit"
                disabled={generating}
                whileTap={tapScale}
                transition={springs.snappy}
                className="apple-btn-primary inline-flex min-h-[44px] w-full items-center justify-center gap-2 px-4 text-[13px] font-semibold disabled:opacity-60 sm:h-10 sm:min-h-0"
              >
                {generating ? (
                  <>
                    <Loader2 size={14} className="animate-spin" />
                    Building Study Pack…
                  </>
                ) : (
                  <>
                    <Layers size={14} />
                    Generate Study Pack
                  </>
                )}
              </motion.button>
            </div>
          </div>

          <div className="mt-3.5">
            <label
              htmlFor="practice-lab-coverage"
              className="text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-muted"
            >
              Topic / Recit Coverage
            </label>
            <textarea
              id="practice-lab-coverage"
              rows={2}
              value={coverage}
              onChange={(e) => {
                setCoverage(e.target.value);
                if (errorMsg) setErrorMsg(null);
              }}
              placeholder="Paste your syllabus topics, codal articles, or recit coverage..."
              className="mt-1.5 w-full resize-none rounded-[10px] border border-border-default bg-subtle px-3.5 py-2.5 text-base leading-relaxed text-ink placeholder:text-ink-muted focus:border-accent-primary focus:bg-surface focus:outline-none sm:text-[13px]"
            />
          </div>

          {/* Quick-Fill Syllabus Chips — horizontal scroll rail on phones */}
          <div className="no-scrollbar mt-3 flex flex-nowrap items-center gap-1.5 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0">
            <span className="mr-1 shrink-0 text-[11px] font-medium text-ink-muted">
              Quick fill:
            </span>
            {quickChips.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => {
                  setCoverage(chip);
                  setErrorMsg(null);
                }}
                className="shrink-0 whitespace-nowrap rounded-full border border-border-default bg-subtle px-3 py-1.5 text-[11.5px] font-medium text-ink-secondary transition hover:border-border-strong hover:bg-surface hover:text-ink active:scale-[0.98] sm:whitespace-normal sm:px-2.5 sm:py-1"
              >
                {chip}
              </button>
            ))}
          </div>

          {errorMsg && (
            <p className="mt-3 text-xs font-medium text-status-alert">
              {errorMsg}
            </p>
          )}
        </motion.form>

        {/* Single Elevated 3-Tab Study Workspace (Container 2) */}
        {generating ? (
          <motion.section
            variants={fadeUpItem}
            className="apple-card flex flex-col items-center justify-center px-6 py-12 text-center"
          >
            {showCat ? (
              <CodalCat
                state="generating"
                size={124}
                sizeClassName="h-[88px] w-[88px] sm:h-[108px] sm:w-[108px] lg:h-[124px] lg:w-[124px]"
                autoLateNight={false}
              />
            ) : (
              <Loader2 size={28} className="animate-spin text-accent-primary" />
            )}
            <h2 className="mt-3 text-base font-semibold text-ink">
              Building Your {subject.trim() || "Law"} Study Pack
            </h2>
            <p className="mt-1.5 text-xs font-medium text-ink-secondary">
              {GENERATING_STATUS_LINES[genStatusIndex]}
            </p>
          </motion.section>
        ) : activePack ? (
          <motion.section
            variants={fadeUpItem}
            className="apple-card overflow-hidden"
          >
            {/* Workspace Header + 3 macOS Segmented Tabs */}
            <div className="flex flex-col gap-3 border-b border-border-default px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-accent-soft px-2.5 py-0.5 font-mono text-[10.5px] font-semibold text-accent-primary">
                    Practice Lab · Generated from Coverage
                  </span>
                  <span className="text-xs font-semibold text-ink">
                    {activePack.subject}
                  </span>
                </div>
                <p className="mt-1 truncate text-xs text-ink-secondary">
                  {activePack.coverage}
                </p>
              </div>

              <div className="apple-segmented grid w-full grid-cols-3 sm:inline-flex sm:w-auto sm:shrink-0 sm:self-start">
                {(
                  [
                    {
                      id: "doctrines",
                      label: `Doctrines & Recall (${activePack.doctrines.length})`,
                      shortLabel: `Doctrines (${activePack.doctrines.length})`,
                      Icon: BookOpen,
                    },
                    {
                      id: "flashcards",
                      label: `Flashcards (${activePack.flashcards.length})`,
                      shortLabel: `Cards (${activePack.flashcards.length})`,
                      Icon: Layers,
                    },
                    {
                      id: "questions",
                      label: `Practice Questions (${activePack.practiceQuestions.length})`,
                      shortLabel: `Essays (${activePack.practiceQuestions.length})`,
                      Icon: FileText,
                    },
                  ] as const
                ).map(({ id, label, shortLabel, Icon }) => {
                  const active = activeTab === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setActiveTab(id)}
                      className={`relative inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-[7px] px-2 py-1.5 text-[11.5px] transition-colors active:scale-[0.98] sm:px-3 sm:text-xs ${
                        active
                          ? "font-semibold text-ink"
                          : "font-medium text-ink-secondary hover:text-ink"
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="practice-lab-tab"
                          transition={springs.snappy}
                          className="apple-segmented-thumb absolute inset-0"
                        />
                      )}
                      <Icon size={13} className="relative z-10 hidden sm:inline" />
                      <span className="relative z-10 sm:hidden">{shortLabel}</span>
                      <span className="relative z-10 hidden sm:inline">{label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* TAB 1: DOCTRINES & RECALL */}
            {activeTab === "doctrines" && (
              <div>
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-default bg-subtle/40 px-5 py-3">
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="apple-segmented inline-flex">
                      {(
                        [
                          { id: "study", label: "Study" },
                          { id: "test", label: "Test Mode" },
                        ] as const
                      ).map((m) => {
                        const active = doctrineMode === m.id;
                        return (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => setDoctrineMode(m.id)}
                            className={`relative rounded-[7px] px-3 py-1 text-xs transition-colors ${
                              active
                                ? "font-semibold text-ink"
                                : "font-medium text-ink-secondary hover:text-ink"
                            }`}
                          >
                            {active && (
                              <motion.span
                                layoutId="doctrine-mode-thumb"
                                transition={springs.snappy}
                                className="apple-segmented-thumb absolute inset-0"
                              />
                            )}
                            <span className="relative z-10">{m.label}</span>
                          </button>
                        );
                      })}
                    </div>

                    <span className="font-mono-tabular text-xs font-medium text-ink-secondary">
                      <strong className="text-ink">
                        {masteredDoctrineCount} / {activePack.doctrines.length}
                      </strong>{" "}
                      mastered
                    </span>
                  </div>

                  {missedDoctrineCount > 0 && (
                    <button
                      type="button"
                      onClick={() => setPrioritizeMissed((v) => !v)}
                      className={`rounded-[8px] border px-2.5 py-1 text-xs font-medium transition ${
                        prioritizeMissed
                          ? "border-status-alert/40 bg-[var(--status-alert-bg)] text-status-alert"
                          : "border-border-default bg-surface text-ink-secondary hover:text-ink"
                      }`}
                    >
                      {prioritizeMissed
                        ? `Showing Missed First (${missedDoctrineCount})`
                        : `Sort Missed First (${missedDoctrineCount})`}
                    </button>
                  )}
                </div>

                {allDoctrinesMastered && (
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-default bg-[var(--status-pass-bg)]/40 px-5 py-4">
                    <div className="flex items-center gap-3.5">
                      {showCat && (
                        <CodalCat
                          state="passed"
                          size={96}
                          sizeClassName="h-[68px] w-[68px] sm:h-[84px] sm:w-[84px] lg:h-[96px] lg:w-[96px]"
                          autoLateNight={false}
                          ariaLabel="Codal Cat celebrating mastered doctrines"
                        />
                      )}
                      <div>
                        <p className="text-sm font-semibold text-status-pass">
                          All {activePack.doctrines.length} Doctrines Mastered
                        </p>
                        <p className="mt-0.5 text-xs text-ink-secondary">
                          Strong recall! Move to Flashcards or timed Practice
                          Questions to lock it in.
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab("flashcards")}
                      className="apple-btn-primary inline-flex h-9 items-center gap-1.5 px-3.5 text-xs font-semibold"
                    >
                      Drills &amp; Flashcards <ArrowRight size={12} />
                    </button>
                  </div>
                )}

                <div className="divide-y divide-border-default">
                  {orderedDoctrines.map((doc) => {
                    const status = activeProgress.doctrineStatus[doc.id];
                    const isRevealed = Boolean(revealedDoctrineIds[doc.id]);

                    return (
                      <div key={doc.id} className="px-5 py-5">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <h3 className="text-[15px] font-semibold text-ink">
                              {doc.title}
                            </h3>
                            <span className="mt-1 inline-block font-mono text-[11px] font-semibold text-accent-primary">
                              {doc.legalBasis}
                            </span>
                          </div>

                          {status && (
                            <span
                              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                status === "remembered"
                                  ? "bg-[var(--status-pass-bg)] text-status-pass"
                                  : "bg-[var(--status-alert-bg)] text-status-alert"
                              }`}
                            >
                              {status === "remembered" ? (
                                <>
                                  <Check size={11} /> Remembered
                                </>
                              ) : (
                                <>
                                  <XCircle size={11} /> Missed
                                </>
                              )}
                            </span>
                          )}
                        </div>

                        {doctrineMode === "study" ? (
                          <div className="mt-3 space-y-2.5">
                            <p className="serif text-[15px] leading-relaxed text-ink">
                              {doc.coreRule}
                            </p>
                            {doc.elements.length > 0 && (
                              <ul className="list-disc space-y-1 pl-5 text-[13px] text-ink-secondary">
                                {doc.elements.map((el, i) => (
                                  <li key={i}>{el}</li>
                                ))}
                              </ul>
                            )}
                            {doc.exception && (
                              <p className="text-[12.5px] leading-relaxed text-ink-secondary">
                                <strong className="font-semibold text-ink">
                                  Exception:{" "}
                                </strong>
                                {doc.exception}
                              </p>
                            )}
                          </div>
                        ) : (
                          <div className="mt-3 space-y-3">
                            <p className="serif text-[15px] font-medium leading-relaxed text-ink">
                              {doc.testPrompt}
                            </p>

                            {!isRevealed ? (
                              <button
                                type="button"
                                onClick={() =>
                                  setRevealedDoctrineIds((prev) => ({
                                    ...prev,
                                    [doc.id]: true,
                                  }))
                                }
                                className="apple-btn-secondary inline-flex h-8 items-center gap-1.5 px-3 text-xs font-semibold text-ink"
                              >
                                <Eye size={13} /> Reveal Answer
                              </button>
                            ) : (
                              <div className="space-y-3 border-l-2 border-accent-primary/40 pl-4">
                                <p className="serif text-[14.5px] leading-relaxed text-ink">
                                  {doc.testAnswer}
                                </p>
                                {doc.elements.length > 0 && (
                                  <ul className="list-disc space-y-1 pl-5 text-[12.5px] text-ink-secondary">
                                    {doc.elements.map((el, i) => (
                                      <li key={i}>{el}</li>
                                    ))}
                                  </ul>
                                )}
                                <div className="flex flex-wrap items-center gap-2 pt-1">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setDoctrineMark(doc.id, "remembered")
                                    }
                                    className="inline-flex h-8 items-center gap-1.5 rounded-[8px] border border-status-pass/40 bg-[var(--status-pass-bg)] px-3 text-xs font-semibold text-status-pass transition active:scale-[0.98]"
                                  >
                                    <CheckCircle2 size={13} /> Remembered
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setDoctrineMark(doc.id, "missed")
                                    }
                                    className="inline-flex h-8 items-center gap-1.5 rounded-[8px] border border-status-alert/40 bg-[var(--status-alert-bg)] px-3 text-xs font-semibold text-status-alert transition active:scale-[0.98]"
                                  >
                                    <XCircle size={13} /> Missed
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* TAB 2: FLASHCARDS */}
            {activeTab === "flashcards" && (
              <div className="px-5 py-8">
                {currentCard ? (
                  <div className="mx-auto max-w-xl space-y-5">
                    <div className="flex items-center justify-between text-xs text-ink-secondary">
                      <span className="font-mono-tabular font-semibold text-ink">
                        Card{" "}
                        {Math.min(
                          sessionDoneCount + 1,
                          activePack.flashcards.length
                        )}{" "}
                        of {activePack.flashcards.length}
                      </span>
                      <span className="font-mono text-[11px] text-ink-muted">
                        {cardQueue.length} remaining
                        <span className="hidden sm:inline"> in session · Space to flip</span>
                      </span>
                    </div>

                    <motion.button
                      key={`${currentCard.id}-${cardFlipped ? "back" : "front"}`}
                      type="button"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={springs.snappy}
                      onClick={() => setCardFlipped((f) => !f)}
                      className="flex min-h-[250px] w-full flex-col justify-between rounded-[14px] border border-border-strong bg-subtle/50 p-6 text-left transition hover:bg-subtle active:scale-[0.99]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-full bg-accent-soft px-2.5 py-0.5 font-mono text-[11px] font-semibold text-accent-primary">
                          {currentCard.category}
                        </span>
                        <span className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
                          {cardFlipped ? "Answer" : "Prompt"}
                        </span>
                      </div>

                      <div className="my-5">
                        {!cardFlipped ? (
                          <p className="serif text-[19px] font-medium leading-relaxed text-ink">
                            {currentCard.front}
                          </p>
                        ) : (
                          <div className="space-y-3">
                            <p className="serif text-[16px] leading-relaxed text-ink">
                              {currentCard.back}
                            </p>
                            <p className="font-mono text-xs font-semibold text-accent-primary">
                              Basis: {currentCard.legalBasis}
                            </p>
                          </div>
                        )}
                      </div>

                      <p className="text-[11px] text-ink-muted">
                        {cardFlipped
                          ? "Rate your recall below"
                          : "Tap card to reveal answer"}
                      </p>
                    </motion.button>

                    <div className="grid grid-cols-3 gap-2.5">
                      <button
                        type="button"
                        onClick={() => handleRateCard("again")}
                        className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-[10px] border border-status-alert/35 bg-[var(--status-alert-bg)] text-xs font-semibold text-status-alert transition active:scale-[0.98]"
                      >
                        Again <kbd className="hidden font-mono opacity-75 sm:inline">(1)</kbd>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRateCard("hard")}
                        className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-[10px] border border-status-caution/35 bg-[var(--status-caution-bg)] text-xs font-semibold text-status-caution transition active:scale-[0.98]"
                      >
                        Hard <kbd className="hidden font-mono opacity-75 sm:inline">(2)</kbd>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRateCard("got_it")}
                        className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-[10px] border border-status-pass/35 bg-[var(--status-pass-bg)] text-xs font-semibold text-status-pass transition active:scale-[0.98]"
                      >
                        Got it <kbd className="hidden font-mono opacity-75 sm:inline">(3)</kbd>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="mx-auto max-w-md py-8 text-center">
                    <div className="flex justify-center">
                      {showCat ? (
                        <CodalCat
                          state="passed"
                          size={124}
                          sizeClassName="h-[88px] w-[88px] sm:h-[108px] sm:w-[108px] lg:h-[124px] lg:w-[124px]"
                          autoLateNight={false}
                          ariaLabel="Codal Cat celebrating completed flashcard deck"
                        />
                      ) : (
                        <div className="grid h-11 w-11 place-items-center rounded-[12px] bg-[var(--status-pass-bg)] text-status-pass">
                          <CheckCircle2 size={22} />
                        </div>
                      )}
                    </div>
                    <h3 className="mt-3 text-base font-semibold text-ink">
                      All {activePack.flashcards.length} Flashcards Mastered
                    </h3>
                    <p className="mt-1 text-xs text-ink-secondary">
                      You cleared every card in this coverage deck. Ready to
                      apply these doctrines in timed Bar essays?
                    </p>
                    <div className="mt-5 flex items-center justify-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          setCardQueue(activePack.flashcards.map((c) => c.id));
                          setSessionDoneCount(0);
                          setCardFlipped(false);
                        }}
                        className="apple-btn-secondary inline-flex h-9 items-center gap-1.5 px-3.5 text-xs font-semibold text-ink"
                      >
                        <RotateCcw size={13} /> Restart Deck
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveTab("questions")}
                        className="apple-btn-primary inline-flex h-9 items-center gap-1.5 px-4 text-xs font-semibold"
                      >
                        Practice Questions <ArrowRight size={13} />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* TAB 3: PRACTICE QUESTIONS */}
            {activeTab === "questions" && (
              <div className="divide-y divide-border-default">
                {activePack.practiceQuestions.map((q, idx) => {
                  const outlineOpen = Boolean(openOutlineIds[q.id]);
                  return (
                    <div key={q.id} className="px-5 py-5">
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs font-semibold text-accent-primary">
                              Question {idx + 1}
                            </span>
                            <span className="text-xs font-medium text-ink-muted">
                              &middot; {q.topic}
                            </span>
                          </div>
                          <p className="serif mt-2.5 text-[15.5px] leading-[1.78] text-ink">
                            {q.prompt}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleOpenInExamRoom(q)}
                          className="apple-btn-primary inline-flex h-9 shrink-0 items-center justify-center gap-1.5 px-4 text-xs font-semibold"
                        >
                          Answer in Exam Room <ArrowRight size={13} />
                        </button>
                      </div>

                      <div className="mt-3.5">
                        <button
                          type="button"
                          onClick={() =>
                            setOpenOutlineIds((prev) => ({
                              ...prev,
                              [q.id]: !prev[q.id],
                            }))
                          }
                          className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-secondary transition hover:text-ink"
                        >
                          {outlineOpen ? (
                            <ChevronUp size={14} />
                          ) : (
                            <ChevronDown size={14} />
                          )}
                          {outlineOpen
                            ? "Hide Key Issues & ALAC Outline"
                            : "Key Issues & ALAC Outline"}
                        </button>

                        <AnimatePresence initial={false}>
                          {outlineOpen && (
                            <motion.div
                              initial={{ height: 0, opacity: 0 }}
                              animate={{ height: "auto", opacity: 1 }}
                              exit={{ height: 0, opacity: 0 }}
                              transition={springs.smooth}
                              className="overflow-hidden"
                            >
                              <div className="mt-3 space-y-3 border-l-2 border-border-strong pl-4">
                                <div>
                                  <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                                    Key Issues
                                  </p>
                                  <ul className="mt-1 list-disc space-y-1 pl-4 text-xs text-ink-secondary">
                                    {q.keyIssues.map((issue, i) => (
                                      <li key={i}>{issue}</li>
                                    ))}
                                  </ul>
                                </div>
                                <div>
                                  <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                                    Suggested ALAC Summary
                                  </p>
                                  <p className="serif mt-1 text-[14px] leading-relaxed text-ink">
                                    {q.suggestedAlacSummary}
                                  </p>
                                </div>
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </motion.section>
        ) : (
          <motion.section
            variants={fadeUpItem}
            className="apple-card p-10 text-center"
          >
            <div className="flex justify-center">
              {showCat ? (
                <CodalCat
                  state="idle"
                  size={108}
                  sizeClassName="h-[88px] w-[88px] sm:h-[104px] sm:w-[104px] lg:h-[112px] lg:w-[112px]"
                />
              ) : (
                <div className="grid h-11 w-11 place-items-center rounded-[12px] bg-accent-soft text-accent-primary">
                  <BookOpen size={20} />
                </div>
              )}
            </div>
            <h2 className="mt-3.5 text-base font-semibold text-ink">
              Build a Custom Study Pack
            </h2>
            <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-ink-secondary">
              Paste your coverage above and I&apos;ll build your doctrines,
              flashcards, and Bar drills.
            </p>
          </motion.section>
        )}
      </motion.div>
    </main>
  );
}
