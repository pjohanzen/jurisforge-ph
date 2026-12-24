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
  barBasis?: string;
  factPattern: string;
  questionPrompt: string;
  suggestedAnswer: string;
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

export interface AlacEvaluation {
  total_score: number;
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
  submittedAt?: string;
  createdAt: string;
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

export interface StudyPack {
  id: string;
  createdAt: string;
  subject: string;
  spjiSubjectId: SpjiSubjectId;
  coverage: string;
  doctrines: StudyPackDoctrine[];
  flashcards: StudyPackFlashcard[];
  practiceQuestions: StudyPackQuestion[];
}

export interface StudyProfile {
  name: string;
  defaultMode: ExamMode;
  timerMinutes: number;
  targetScore: number;
  dailyGoal: number;
  streakDays: number;
}
