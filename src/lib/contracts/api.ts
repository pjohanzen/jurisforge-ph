import { z } from "zod";
import type { PlanTier } from "@/lib/types/domain";
import type {
  ExamAttempt,
  ExamQuestion,
  ExamSprintSession,
  SourceType,
  SpjiSubjectId,
  StudyPack,
  StudyProfile,
} from "@/lib/types/domain";
import type { UsageKind } from "@/lib/billing/plans";

/**
 * OWNER: Lead. The single definition of every HTTP request, response and error in the app.
 * Route handlers parse with these schemas; the browser client is typed from them.
 */

export const LIMITS = {
  answerChars: 12_000,
  scratchpadChars: 8_000,
  coverageMinChars: 3,
  coverageChars: 400,
  topicChars: 140,
  nameChars: 60,
  highlights: 200,
  factPatternChars: 8_000,
  questionPromptChars: 2_000,
  suggestedAnswerChars: 8_000,
  bodyBytes: 256_000,
} as const;

// ---------- errors ----------

export const API_ERROR_STATUS = {
  invalid_request: 400,
  unauthenticated: 401,
  forbidden: 403,
  not_found: 404,
  conflict: 409,
  payload_too_large: 413,
  quota_exceeded: 429,
  rate_limited: 429,
  internal: 500,
  ai_unavailable: 502,
  not_configured: 503,
  ai_timeout: 504,
} as const;

export type ApiErrorCode = keyof typeof API_ERROR_STATUS;

export interface ApiErrorBody {
  error: {
    code: ApiErrorCode;
    /** Safe to show to a student. Never a stack trace, SQL, key or provider message. */
    message: string;
    /** True when sending the same request again may succeed. */
    retryable: boolean;
    /** ISO time. Present on quota_exceeded and rate_limited. */
    resetAt?: string;
    kind?: UsageKind;
    used?: number;
    limit?: number;
    fieldErrors?: Record<string, string>;
  };
}

// ---------- shared pieces ----------

export const spjiSubjectIdSchema = z.enum([
  "political",
  "commercial-tax",
  "civil",
  "labor",
  "criminal",
  "remedial-ethics",
]);
export const examModeSchema = z.enum(["LAW_SCHOOL", "SC_BAR"]);
export const difficultySchema = z.enum(["1L_FOUNDATION", "BAR_STANDARD", "CURVEBALL"]);
export const sourceTypeSchema = z.enum(["SC_BAR", "QUAMTO", "PRACTICE_LAB"]);
export const sessionKindSchema = z.enum(["SPRINT_3", "MOCK_BAR_6"]);

export const highlightSchema = z.object({
  start: z.number().int().min(0),
  end: z.number().int().min(0),
  color: z.enum(["yellow", "green", "pink"]),
  text: z.string().max(LIMITS.factPatternChars),
});

export const questionIdSchema = z.string().min(1).max(100).regex(/^[A-Za-z0-9_-]+$/);

/**
 * Accepted only for questions the server cannot look up (Practice Lab items, or generated
 * questions in demo mode). The server always forces sourceType to PRACTICE_LAB and treats every
 * string as untrusted data inside the prompt.
 */
export const clientQuestionSchema = z.object({
  id: questionIdSchema,
  spjiSubjectId: spjiSubjectIdSchema,
  subject: z.string().max(200),
  topic: z.string().max(300),
  factPattern: z.string().min(1).max(LIMITS.factPatternChars),
  questionPrompt: z.string().max(LIMITS.questionPromptChars),
  suggestedAnswer: z.string().max(LIMITS.suggestedAnswerChars).optional(),
  materialFacts: z.array(z.string().max(600)).max(20).default([]),
});

// ---------- POST /api/exam/grade ----------

export const gradeRequestSchema = z.object({
  /** Client-generated and stable across retries: a repeat never charges quota or grades twice. */
  attemptId: z.uuid(),
  questionId: questionIdSchema,
  question: clientQuestionSchema.optional(),
  /** Blank is allowed (a skipped sprint item). It scores 0 with no AI call and no quota use. */
  answer: z.string().max(LIMITS.answerChars),
  scratchpad: z.string().max(LIMITS.scratchpadChars).default(""),
  highlights: z.array(highlightSchema).max(LIMITS.highlights).default([]),
  timeSpentSeconds: z.number().int().min(0).max(6 * 3600),
  mode: examModeSchema,
  /** Set on "Rewrite & Re-grade": the attempt this one revises. */
  parentAttemptId: z.uuid().nullish(),
  sessionId: z.uuid().nullish(),
});
export type GradeRequest = z.input<typeof gradeRequestSchema>;
export interface GradeResponse {
  attempt: ExamAttempt;
  usage: UsageSnapshot;
}

// ---------- POST /api/exam/generate ----------

export const generateQuestionRequestSchema = z.object({
  spjiSubjectId: spjiSubjectIdSchema,
  topic: z.string().trim().max(LIMITS.topicChars).default(""),
  difficulty: difficultySchema.default("BAR_STANDARD"),
  mode: examModeSchema.default("SC_BAR"),
  timerMinutes: z.number().int().min(5).max(30).default(12),
});
export type GenerateQuestionRequest = z.input<typeof generateQuestionRequestSchema>;
export interface GenerateQuestionResponse {
  question: ExamQuestion;
  usage: UsageSnapshot;
}

// ---------- POST /api/practice-lab/generate ----------

export const studyPackRequestSchema = z.object({
  /** An SPJI id or a free-text law subject such as "Evidence". */
  subject: z.string().trim().min(1).max(120),
  coverage: z.string().trim().min(LIMITS.coverageMinChars).max(LIMITS.coverageChars),
  questionCount: z.number().int().min(1).max(5).default(3),
});
export type StudyPackRequest = z.input<typeof studyPackRequestSchema>;
export interface StudyPackResponse {
  pack: StudyPack;
  usage: UsageSnapshot;
}

// ---------- questions ----------

export const questionListQuerySchema = z.object({
  subject: spjiSubjectIdSchema.optional(),
  source: sourceTypeSchema.optional(),
  year: z.coerce.number().int().min(1990).max(2100).optional(),
  q: z.string().trim().max(120).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  offset: z.coerce.number().int().min(0).max(5000).default(0),
});
export type QuestionListQuery = z.input<typeof questionListQuerySchema>;

export interface QuestionSummary {
  id: string;
  sourceType: SourceType;
  sourceLabel: string;
  spjiSubjectId: SpjiSubjectId;
  subject: string;
  topic: string;
  barYear: number | null;
  questionNumber: number | null;
  /** First ~160 characters of the fact pattern. */
  preview: string;
}
/** GET /api/questions */
export interface QuestionListResponse {
  questions: QuestionSummary[];
  total: number;
  /** Bar years available for the current subject/source filter, newest first. */
  years: number[];
}
/** GET /api/questions/[id] */
export interface QuestionResponse {
  question: ExamQuestion;
}

// ---------- sessions ----------

/** POST /api/sessions */
export const createSessionRequestSchema = z.object({
  kind: sessionKindSchema,
  mode: examModeSchema.default("SC_BAR"),
  focusSubjectId: spjiSubjectIdSchema.optional(),
});
export type CreateSessionRequest = z.input<typeof createSessionRequestSchema>;

const draftSchema = z.object({
  questionId: questionIdSchema,
  answer: z.string().max(LIMITS.answerChars),
  scratchpad: z.string().max(LIMITS.scratchpadChars),
  highlights: z.array(highlightSchema).max(LIMITS.highlights),
  flagged: z.boolean(),
  attemptId: z.uuid().optional(),
  /** The `rev` the client last saw from the server. Never sent back in a stored draft. */
  baseRev: z.number().int().min(0).optional(),
});

/** PATCH /api/sessions/[id]. The server computes `report` itself when status becomes SUBMITTED. */
export const updateSessionRequestSchema = z.object({
  drafts: z.record(questionIdSchema, draftSchema).optional(),
  remainingSeconds: z.number().int().min(0).max(6 * 3600).optional(),
  status: z.literal("SUBMITTED").optional(),
});
export type UpdateSessionRequest = z.input<typeof updateSessionRequestSchema>;
export interface SessionResponse {
  session: ExamSprintSession;
  /** Question ids whose draft was NOT saved because the server copy changed since baseRev. The server copy is in session.drafts. */
  conflicts?: string[];
}

// ---------- account ----------

/** Plan fields are deliberately absent: a client can never set its own tier. */
export const updateProfileRequestSchema = z
  .object({
    name: z.string().trim().max(LIMITS.nameChars),
    role: z.enum(["law_student", "bar_reviewee"]),
    yearLevel: z.enum(["1L", "2L", "3L", "4L"]).nullable(),
    targetBarYear: z.number().int().min(2024).max(2100).nullable(),
    defaultMode: examModeSchema,
    timerMinutes: z.union([z.literal(8), z.literal(12), z.literal(15)]),
    targetScore: z.number().min(1).max(10),
    dailyGoal: z.union([z.literal(1), z.literal(3), z.literal(5)]),
    showCompanion: z.boolean(),
    onboardingCompleted: z.boolean(),
  })
  .partial()
  .strict();
export type UpdateProfileRequest = z.input<typeof updateProfileRequestSchema>;

export interface UsageMeter {
  used: number;
  limit: number;
}
export interface UsageSnapshot {
  meters: Record<UsageKind, UsageMeter>;
  /** Next midnight in Asia/Manila, ISO. */
  resetAt: string;
}

/** GET /api/me and PATCH /api/me */
export interface MeResponse {
  /** "demo" = Supabase is not configured: no accounts, data stays in this browser. */
  mode: "live" | "demo";
  user: { id: string; email: string | null } | null;
  /** Null in demo mode, where the browser store holds the profile. */
  profile: StudyProfile | null;
  plan: { tier: PlanTier; expiresAt: string | null };
  usage: UsageSnapshot;
  features: {
    /** False when no AI key is set. Demo mode then uses the local structural check. */
    ai: boolean;
    /** False when PayMongo is not configured. */
    billing: boolean;
  };
}

/**
 * GET /api/me/library. Live mode only; newest first. Without a parameter: the newest essays, every
 * pack and the newest sessions. With `?cursor=<nextCursor>`: older essays with their questions, and
 * empty `packs`. `sessions` is empty too, except for a student with more sessions than the first
 * page holds, so append it like `attempts`.
 */
export interface LibraryResponse {
  attempts: ExamAttempt[];
  /** Questions referenced by attempts that are not in the bundled bank. */
  questions: ExamQuestion[];
  packs: StudyPack[];
  sessions: ExamSprintSession[];
  /** Opaque. Send it back as `?cursor=` for the next page. Null on the last page. */
  nextCursor: string | null;
}

/** PATCH /api/essays/[id] */
export const updateEssayRequestSchema = z.object({ bookmarked: z.boolean() }).strict();
export type UpdateEssayRequest = z.input<typeof updateEssayRequestSchema>;

/** PATCH /api/study-packs/[id] */
export const updateStudyPackRequestSchema = z
  .object({
    progress: z.object({
      masteredDoctrineIds: z.array(z.string().max(80)).max(50),
      flashcardRatings: z
        .record(z.string().max(80), z.enum(["again", "hard", "good", "easy"]))
        .refine((ratings) => Object.keys(ratings).length <= 100, "Too many flashcard ratings."),
      completedQuestionIds: z.array(z.string().max(80)).max(50),
    }),
  })
  .strict();
export type UpdateStudyPackRequest = z.input<typeof updateStudyPackRequestSchema>;

/** DELETE /api/account */
export const deleteAccountRequestSchema = z.object({ confirm: z.literal("DELETE") }).strict();
export type DeleteAccountRequest = z.input<typeof deleteAccountRequestSchema>;

export interface OkResponse {
  ok: true;
}

// ---------- billing ----------

/** POST /api/billing/paymongo/checkout */
export const checkoutRequestSchema = z
  .object({ planKey: z.enum(["pro_monthly", "pro_bar_season"]) })
  .strict();
export type CheckoutRequest = z.input<typeof checkoutRequestSchema>;
export interface CheckoutResponse {
  checkoutUrl: string;
}
