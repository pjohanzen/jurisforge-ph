/**
 * Canonical domain types for JurisForge PH.
 * OWNER: Lead. Do not edit from a subagent; file a contract request instead.
 */

export type ExamMode = "LAW_SCHOOL" | "SC_BAR";
export type HighlightColor = "yellow" | "green" | "pink";
export type AlacStatus = "PASS" | "NEEDS_WORK" | "MISSING";
export type QuestionDifficulty = "1L_FOUNDATION" | "BAR_STANDARD" | "CURVEBALL";

export type SpjiSubjectId =
  | "political"
  | "commercial-tax"
  | "civil"
  | "labor"
  | "criminal"
  | "remedial-ethics";

/**
 * Where a question's text actually came from. This is a factual claim shown to students.
 * - SC_BAR: verbatim from an official Supreme Court questionnaire (has barYear, questionNumber, sourceUrl).
 * - QUAMTO: imported from a licensed QuAMTO copy the operator supplied. Never inferred, never generated.
 * - PRACTICE_LAB: everything else (original practice problems and AI-generated ones).
 */
export type SourceType = "SC_BAR" | "QUAMTO" | "PRACTICE_LAB";

export interface Highlight {
  start: number;
  end: number;
  color: HighlightColor;
  text: string;
}

export interface Doctrine {
  citation: string;
  summary: string;
}

export interface SpjiSubjectMeta {
  id: SpjiSubjectId;
  title: string;
  shortTitle: string;
  daySchedule: string;
  weight: number; // Percentage summing to 100
  subAreas: string[];
  topicHint: string;
  dot: string;
  accent: string;
  defaultQuestionId: string;
}

export interface ExamQuestion {
  id: string;
  spjiSubjectId: SpjiSubjectId;
  subject: string;
  topic: string;
  yearLevel: string;
  mode: ExamMode;
  difficulty: QuestionDifficulty;
  cutOffLabel: string;
  /** The controlling law the problem tests, e.g. "Civil Code Art. 1544". Never a provenance claim. */
  barBasis?: string;
  sourceType: SourceType;
  /** Human label, e.g. "2026 Bar · Civil Law · Q1" or "Original practice problem". */
  sourceLabel: string;
  /** Official PDF for SC_BAR questions. */
  sourceUrl?: string;
  barYear?: number;
  questionNumber?: number;
  factPattern: string;
  questionPrompt: string;
  /** Absent for SC_BAR questions: the Court does not publish official answers. */
  suggestedAnswer?: string;
  controllingDoctrines: Doctrine[];
  materialFacts: string[];
  codalIds?: string[];
  timeLimitSeconds: number;
  isGenerated?: boolean;
}

export interface CodalProvision {
  id: string;
  codeName: string;
  articleNumber: string;
  title: string;
  spjiSubjectId: SpjiSubjectId;
  subjectLabel: string;
  content: string;
  keyTakeaway: string;
  cutOffLabel: string;
}

export interface AlacPillar {
  score: number;
  status: AlacStatus;
  feedback: string;
}

/** "ai" = graded by the live model. "local_check" = demo-only structural check, not a real grade. */
export type EvaluationSource = "ai" | "local_check";

export interface AlacEvaluation {
  /** Always the server-computed sum of the four clamped pillar scores (2 + 3 + 4 + 1). */
  total_score: number;
  /** Missing only on attempts saved before this field existed. */
  source?: EvaluationSource;
  /** AI study answer for questions with no reference answer. Never an official Court answer. */
  model_answer?: string;
  categorical_answer: AlacPillar;
  legal_basis: AlacPillar & {
    cited_correctly: string[];
    missing_or_inaccurate: string[];
  };
  application: AlacPillar & {
    spotted_facts: string[];
    missed_material_facts: string[];
  };
  conclusion: AlacPillar;
  bar_examiner_overall_note: string;
  improved_version_preserving_voice: string;
}

export interface ExamAttempt {
  id: string;
  questionId: string;
  answer: string;
  scratchpad: string;
  highlights: Highlight[];
  timeSpentSeconds: number;
  evaluation?: AlacEvaluation;
  previousScore?: number;
  parentAttemptId?: string;
  bookmarked?: boolean;
  mode?: ExamMode;
  sprintId?: string;
  createdAt: string;
}

export interface SprintItemDraft {
  questionId: string;
  answer: string;
  scratchpad: string;
  highlights: Highlight[];
  flagged: boolean;
  attemptId?: string;
  /** Server-assigned save count for this question. Clients never set it. */
  rev?: number;
}

export interface ExamSprintSession {
  id: string;
  title: string;
  kind: "SPRINT_3" | "MOCK_BAR_6";
  mode: ExamMode;
  questionIds: string[];
  totalTimeSeconds: number;
  remainingSeconds: number;
  drafts: Record<string, SprintItemDraft>;
  status: "IN_PROGRESS" | "SUBMITTED";
  /** Questions pinned to this session so a refresh never depends on another fetch. */
  questions?: ExamQuestion[];
  report?: SessionReport;
  submittedAt?: string;
  createdAt: string;
}

export interface SessionReportItem {
  questionId: string;
  attemptId: string | null;
  spjiSubjectId: SpjiSubjectId;
  weight: number;
  scorePct: number | null;
}

export interface SessionReport {
  /** Weighted across graded items only, normalised by coveredWeight. Null when nothing is graded. */
  weightedPct: number | null;
  coveredWeight: number;
  passingLine: 75;
  items: SessionReportItem[];
}

export interface StudyPackDoctrine {
  id: string;
  title: string;
  legalBasis: string;
  coreRule: string;
  elements: string[];
  exception?: string;
  testPrompt: string;
  testAnswer: string;
}

export type FlashcardCategory =
  | "Doctrine"
  | "Codal"
  | "Distinction"
  | "Conundrum";

export interface StudyPackFlashcard {
  id: string;
  category: FlashcardCategory;
  front: string;
  back: string;
  legalBasis: string;
}

export interface StudyPackQuestion {
  id: string;
  topic: string;
  prompt: string;
  keyIssues: string[];
  suggestedAlacSummary: string;
}

export interface StudyPackProgress {
  masteredDoctrineIds: string[];
  /** flashcard id -> last self-rating */
  flashcardRatings: Record<string, "again" | "hard" | "good" | "easy">;
  completedQuestionIds: string[];
}

export interface StudyPack {
  id: string;
  createdAt: string;
  subject: string;
  spjiSubjectId: SpjiSubjectId;
  coverage: string;
  doctrines: StudyPackDoctrine[];
  flashcards: StudyPackFlashcard[];
  practiceQuestions: StudyPackQuestion[];
  /** "local_demo" packs are assembled from the bundled bank, not by the live model. */
  source?: "ai" | "local_demo";
  progress?: StudyPackProgress;
}

export type StudentRole = "law_student" | "bar_reviewee";
export type YearLevel = "1L" | "2L" | "3L" | "4L";
export type PlanTier = "free" | "pro";
export type DailyGoal = 1 | 3 | 5;

export interface StudyProfile {
  /** Empty until the user tells us. Never a placeholder person. */
  name: string;
  role: StudentRole;
  yearLevel: YearLevel | null;
  targetBarYear: number | null;
  defaultMode: ExamMode;
  timerMinutes: number;
  targetScore: number;
  dailyGoal: DailyGoal;
  showCompanion: boolean;
  onboardingCompleted: boolean;
  planTier: PlanTier;
  /** ISO timestamp when Pro access ends; null on Free. */
  planExpiresAt: string | null;
}

/** A stored corpus row, mirrored by data/bar-corpus/**.json and the bar_questions table. */
export interface BarCorpusEntry {
  /** Stable: "sc-2026-civil-01". */
  id: string;
  sourceType: SourceType;
  spjiSubjectId: SpjiSubjectId;
  /** Subject exactly as printed on the source document. */
  subject: string;
  barYear: number | null;
  questionNumber: number | null;
  syllabusTopic: string | null;
  /** Verbatim text, with PDF line wraps joined and paragraphs separated by a blank line. */
  promptText: string;
  sourceUrl: string | null;
  sourceLabel: string;
  /** sha256 hex of the whitespace-normalised promptText. */
  contentHash: string;
}
