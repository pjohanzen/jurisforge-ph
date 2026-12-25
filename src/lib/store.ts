"use client";

import { create } from "zustand";
import { api } from "@/lib/api/client";
import type {
  LibraryResponse,
  MeResponse,
  UpdateProfileRequest,
} from "@/lib/contracts/api";
import { buildSampleAttempts } from "@/lib/sample-data";
import { sampleQuestions, spjiBarSubjects } from "@/lib/syllabus/ph-subjects";
import type {
  AlacEvaluation,
  DailyGoal,
  ExamAttempt,
  ExamMode,
  ExamQuestion,
  ExamSprintSession,
  SpjiSubjectId,
  StudentRole,
  StudyPack,
  StudyPackProgress,
  StudyProfile,
  YearLevel,
} from "@/lib/types/domain";

export const STUDY_STORAGE_PREFIX = "jurisforge-study-v4:";
export const LEGACY_V3_STORAGE_KEY = "jurisforge-study-store-v3";

export const DEFAULT_PROFILE: StudyProfile = {
  name: "",
  role: "bar_reviewee",
  yearLevel: null,
  targetBarYear: null,
  defaultMode: "SC_BAR",
  timerMinutes: 12,
  targetScore: 8.5,
  dailyGoal: 3,
  showCompanion: true,
  onboardingCompleted: false,
  planTier: "free",
  planExpiresAt: null,
};

export function getStudyStorageKey(userId: string | null): string {
  return `${STUDY_STORAGE_PREFIX}${userId ?? "local"}`;
}

interface PersistedStudySlice {
  profile: StudyProfile;
  attempts: ExamAttempt[];
  customQuestions: ExamQuestion[];
  sprints: ExamSprintSession[];
  packs: StudyPack[];
  flaggedQuestionIds: string[];
}

function createEmptySlice(): PersistedStudySlice {
  return {
    profile: { ...DEFAULT_PROFILE },
    attempts: [],
    customQuestions: [],
    sprints: [],
    packs: [],
    flaggedQuestionIds: [],
  };
}

function getSafeStorage(): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function sanitizeProfile(raw: unknown): StudyProfile {
  if (!raw || typeof raw !== "object") return { ...DEFAULT_PROFILE };
  const input = raw as Record<string, unknown>;
  const name =
    typeof input.name === "string" ? input.name.slice(0, 60) : DEFAULT_PROFILE.name;
  const role: StudentRole =
    input.role === "law_student" || input.role === "bar_reviewee"
      ? input.role
      : DEFAULT_PROFILE.role;
  const yearLevel: YearLevel | null =
    input.yearLevel === "1L" ||
    input.yearLevel === "2L" ||
    input.yearLevel === "3L" ||
    input.yearLevel === "4L"
      ? input.yearLevel
      : null;
  const targetBarYear =
    typeof input.targetBarYear === "number" &&
    Number.isInteger(input.targetBarYear) &&
    input.targetBarYear >= 2024 &&
    input.targetBarYear <= 2100
      ? input.targetBarYear
      : null;
  const defaultMode: ExamMode =
    input.defaultMode === "LAW_SCHOOL" || input.defaultMode === "SC_BAR"
      ? input.defaultMode
      : DEFAULT_PROFILE.defaultMode;
  const timerMinutes =
    input.timerMinutes === 8 ||
    input.timerMinutes === 12 ||
    input.timerMinutes === 15
      ? input.timerMinutes
      : DEFAULT_PROFILE.timerMinutes;
  const targetScore =
    typeof input.targetScore === "number" &&
    Number.isFinite(input.targetScore) &&
    input.targetScore >= 1 &&
    input.targetScore <= 10
      ? input.targetScore
      : DEFAULT_PROFILE.targetScore;
  const dailyGoal: DailyGoal =
    input.dailyGoal === 1 || input.dailyGoal === 3 || input.dailyGoal === 5
      ? input.dailyGoal
      : DEFAULT_PROFILE.dailyGoal;
  const showCompanion =
    typeof input.showCompanion === "boolean"
      ? input.showCompanion
      : DEFAULT_PROFILE.showCompanion;
  const onboardingCompleted =
    typeof input.onboardingCompleted === "boolean"
      ? input.onboardingCompleted
      : DEFAULT_PROFILE.onboardingCompleted;
  const planTier =
    input.planTier === "pro" || input.planTier === "free"
      ? input.planTier
      : DEFAULT_PROFILE.planTier;
  const planExpiresAt =
    typeof input.planExpiresAt === "string" ? input.planExpiresAt : null;

  return {
    name,
    role,
    yearLevel,
    targetBarYear,
    defaultMode,
    timerMinutes,
    targetScore,
    dailyGoal,
    showCompanion,
    onboardingCompleted,
    planTier,
    planExpiresAt,
  };
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  Boolean(value) && typeof value === "object" && !Array.isArray(value);

/** Older builds could save an API error body as a grade. Such an attempt keeps its essay, ungraded. */
function isEvaluation(value: unknown): value is AlacEvaluation {
  if (!isRecord(value) || typeof value.total_score !== "number") return false;
  const { legal_basis: law, application } = value;
  return (
    [value.categorical_answer, law, application, value.conclusion].every(
      (pillar) => isRecord(pillar) && typeof pillar.score === "number"
    ) &&
    isRecord(law) &&
    Array.isArray(law.cited_correctly) &&
    Array.isArray(law.missing_or_inaccurate) &&
    isRecord(application) &&
    Array.isArray(application.spotted_facts) &&
    Array.isArray(application.missed_material_facts)
  );
}

function sanitizeAttempts(raw: unknown): ExamAttempt[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (a) => isRecord(a) && typeof a.id === "string" && typeof a.questionId === "string"
    )
    .map((a) => ({
      ...a,
      answer: typeof a.answer === "string" ? a.answer : "",
      scratchpad: typeof a.scratchpad === "string" ? a.scratchpad : "",
      highlights: Array.isArray(a.highlights) ? a.highlights : [],
      evaluation: isEvaluation(a.evaluation) ? a.evaluation : undefined,
    }));
}

function withId<T extends { id: string }>(raw: unknown): T[] {
  return Array.isArray(raw)
    ? raw.filter((item) => isRecord(item) && typeof item.id === "string")
    : [];
}

function parseSlice(raw: string): PersistedStudySlice | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;
    const obj = parsed as Record<string, unknown>;
    const source =
      obj.state && typeof obj.state === "object"
        ? (obj.state as Record<string, unknown>)
        : obj;

    return {
      profile: sanitizeProfile(source.profile),
      attempts: sanitizeAttempts(source.attempts),
      customQuestions: withId<ExamQuestion>(source.customQuestions),
      sprints: withId<ExamSprintSession>(source.sprints).filter(
        (s) => Array.isArray(s.questionIds) && isRecord(s.drafts)
      ),
      packs: withId<StudyPack>(source.packs),
      flaggedQuestionIds: Array.isArray(source.flaggedQuestionIds)
        ? source.flaggedQuestionIds.filter(
            (id): id is string => typeof id === "string"
          )
        : [],
    };
  } catch {
    return null;
  }
}

function writeSliceToStorage(
  userId: string | null,
  slice: PersistedStudySlice
): boolean {
  const storage = getSafeStorage();
  if (!storage) return false;
  try {
    storage.setItem(getStudyStorageKey(userId), JSON.stringify(slice));
    return true;
  } catch {
    // QuotaExceededError or disabled storage: never throw.
    return false;
  }
}

/**
 * Removes an account's cached study record from this browser. The account
 * restores it on the next sign-in, and unfinished drafts are left alone.
 */
function removeCachedAccountStudyRecord(userId: string | null): void {
  if (userId === null) return;
  const storage = getSafeStorage();
  if (!storage) return;
  try {
    storage.removeItem(getStudyStorageKey(userId));
  } catch {
    // Storage can be blocked; sign-out still proceeds.
  }
}

function migrateV3ToLocalIfNeeded(storage: Storage): void {
  const localKey = getStudyStorageKey(null);
  try {
    if (storage.getItem(localKey) !== null) return;
    const legacyRaw = storage.getItem(LEGACY_V3_STORAGE_KEY);
    if (!legacyRaw) return;

    const parsed = parseSlice(legacyRaw);
    if (!parsed) {
      storage.removeItem(LEGACY_V3_STORAGE_KEY);
      return;
    }

    const originalAttempts = parsed.attempts;
    const filteredAttempts = originalAttempts.filter(
      (a) => typeof a?.id === "string" && !a.id.startsWith("demo-")
    );
    const hadOnlyDemoAttempts =
      originalAttempts.length > 0 && filteredAttempts.length === 0;

    const migratedProfile: StudyProfile = {
      ...parsed.profile,
      // Clear the old hardcoded "Patrick" default when there were only demo attempts.
      name:
        parsed.profile.name === "Patrick" && hadOnlyDemoAttempts
          ? ""
          : parsed.profile.name,
    };

    const migrated: PersistedStudySlice = {
      ...parsed,
      profile: migratedProfile,
      attempts: filteredAttempts,
    };

    if (writeSliceToStorage(null, migrated)) {
      storage.removeItem(LEGACY_V3_STORAGE_KEY);
    }
  } catch {
    // Never throw on storage access/migration errors.
  }
}

function readSliceFromStorage(userId: string | null): PersistedStudySlice {
  const storage = getSafeStorage();
  if (!storage) return createEmptySlice();

  if (userId === null) {
    migrateV3ToLocalIfNeeded(storage);
  }

  try {
    const raw = storage.getItem(getStudyStorageKey(userId));
    if (!raw) return createEmptySlice();
    return parseSlice(raw) ?? createEmptySlice();
  } catch {
    return createEmptySlice();
  }
}

function pickPersistedSlice(state: StudyState): PersistedStudySlice {
  return {
    profile: state.profile,
    attempts: state.attempts,
    customQuestions: state.customQuestions,
    sprints: state.sprints,
    packs: state.packs,
    flaggedQuestionIds: state.flaggedQuestionIds,
  };
}

function extractApiProfilePatch(
  patch: Partial<StudyProfile>
): UpdateProfileRequest {
  const body: UpdateProfileRequest = {};
  if (patch.name !== undefined) body.name = patch.name;
  if (patch.role !== undefined) body.role = patch.role;
  if (patch.yearLevel !== undefined) body.yearLevel = patch.yearLevel;
  if (patch.targetBarYear !== undefined)
    body.targetBarYear = patch.targetBarYear;
  if (patch.defaultMode !== undefined) body.defaultMode = patch.defaultMode;
  if (
    patch.timerMinutes === 8 ||
    patch.timerMinutes === 12 ||
    patch.timerMinutes === 15
  ) {
    body.timerMinutes = patch.timerMinutes;
  }
  if (patch.targetScore !== undefined) body.targetScore = patch.targetScore;
  if (patch.dailyGoal !== undefined) body.dailyGoal = patch.dailyGoal;
  if (patch.showCompanion !== undefined)
    body.showCompanion = patch.showCompanion;
  if (patch.onboardingCompleted !== undefined)
    body.onboardingCompleted = patch.onboardingCompleted;
  return body;
}

export interface LiveSyncBridge {
  enabled: boolean;
  onError?: (message: string) => void;
  onMeUpdated?: (me: MeResponse) => void;
}

let liveSyncBridge: LiveSyncBridge = { enabled: false };

export function configureStudyLiveSync(bridge: LiveSyncBridge): void {
  liveSyncBridge = bridge;
}

export interface AlacSummary {
  averageTotal: number;
  essaysCount: number;
  pillars: {
    key: "categorical_answer" | "legal_basis" | "application" | "conclusion";
    label: string;
    shortLabel: string;
    score: number;
    max: number;
    pct: number;
    color: string;
    advice: string;
    recommendedQuestionId: string;
  }[];
  weakestPillar: {
    label: string;
    advice: string;
    recommendedQuestionId: string;
  };
}

export interface SpjiGwaSubjectBreakdown {
  id: SpjiSubjectId;
  title: string;
  shortTitle: string;
  daySchedule: string;
  weight: number;
  dot: string;
  defaultQuestionId: string;
  attemptsCount: number;
  averagePct: number | null; // 0 - 100
  weightedContribution: number; // out of weight
}

export interface SpjiGwaReport {
  projectedGwa: number; // 0 - 100 weighted across attempted subjects
  coveredWeight: number; // sum of weights with >= 1 graded essay
  passingLine: number; // 75.0
  isPassing: boolean;
  subjects: SpjiGwaSubjectBreakdown[];
  prioritySubject: SpjiGwaSubjectBreakdown;
}

/** Questions from custom packs and saved booklets, each id once. */
export function collectStudyQuestions(
  customQuestions: ExamQuestion[],
  sprints: ExamSprintSession[]
): ExamQuestion[] {
  const seen = new Set<string>();
  const questions: ExamQuestion[] = [];
  const add = (question: ExamQuestion) => {
    if (seen.has(question.id)) return;
    seen.add(question.id);
    questions.push(question);
  };
  customQuestions.forEach(add);
  for (const sprint of sprints) {
    for (const question of sprint.questions ?? []) add(question);
  }
  return questions;
}

function findQuestionInPools(
  id: string,
  extraQuestions: ExamQuestion[] = []
): ExamQuestion | undefined {
  return (
    extraQuestions.find((q) => q.id === id) ??
    sampleQuestions.find((q) => q.id === id)
  );
}

export function computeSpjiGwa(
  attempts: ExamAttempt[],
  extraQuestions: ExamQuestion[] = []
): SpjiGwaReport {
  const graded = attempts.filter((a) => a.evaluation);

  const subjects: SpjiGwaSubjectBreakdown[] = spjiBarSubjects.map((meta) => {
    const matching = graded.filter((a) => {
      const q = findQuestionInPools(a.questionId, extraQuestions);
      return q?.spjiSubjectId === meta.id;
    });
    const avgOutOfTen = matching.length
      ? matching.reduce((sum, a) => sum + a.evaluation!.total_score, 0) /
        matching.length
      : null;
    const averagePct =
      avgOutOfTen !== null ? Number((avgOutOfTen * 10).toFixed(1)) : null;
    const weightedContribution =
      averagePct !== null
        ? Number(((averagePct * meta.weight) / 100).toFixed(2))
        : 0;

    return {
      id: meta.id,
      title: meta.title,
      shortTitle: meta.shortTitle,
      daySchedule: meta.daySchedule,
      weight: meta.weight,
      dot: meta.dot,
      defaultQuestionId: meta.defaultQuestionId,
      attemptsCount: matching.length,
      averagePct,
      weightedContribution,
    };
  });

  const coveredWeight = subjects.reduce(
    (sum, s) => sum + (s.averagePct !== null ? s.weight : 0),
    0
  );
  const rawWeightedSum = subjects.reduce(
    (sum, s) => sum + s.weightedContribution,
    0
  );

  const projectedGwa =
    coveredWeight > 0
      ? Number(((rawWeightedSum / coveredWeight) * 100).toFixed(1))
      : 0;

  const unattempted = subjects
    .filter((s) => s.averagePct === null)
    .sort((a, b) => b.weight - a.weight);
  const weakestAttempted = subjects
    .filter((s) => s.averagePct !== null)
    .sort((a, b) => (a.averagePct ?? 100) - (b.averagePct ?? 100));

  const prioritySubject = unattempted[0] ?? weakestAttempted[0] ?? subjects[5];

  return {
    projectedGwa,
    coveredWeight,
    passingLine: 75,
    isPassing: projectedGwa >= 75,
    subjects,
    prioritySubject,
  };
}

export function computeAlacSummary(attempts: ExamAttempt[]): AlacSummary {
  const graded = attempts.filter((a) => a.evaluation);
  const count = graded.length;

  const avg = (fn: (e: AlacEvaluation) => number) =>
    count
      ? Number(
          (
            graded.reduce((sum, item) => sum + fn(item.evaluation!), 0) / count
          ).toFixed(1)
        )
      : 0;

  const cat = avg((e) => e.categorical_answer.score);
  const leg = avg((e) => e.legal_basis.score);
  const app = avg((e) => e.application.score);
  const con = avg((e) => e.conclusion.score);
  const averageTotal = avg((e) => e.total_score);

  const pillars = [
    {
      key: "categorical_answer" as const,
      label: "Categorical Answer",
      shortLabel: "Answer",
      score: cat,
      max: 2,
      pct: Math.min(100, Math.round((cat / 2) * 100)),
      color: "bg-accent-primary",
      advice:
        "Lead every essay with an unmistakable 'Yes.' or 'No.' directly answering the call.",
      recommendedQuestionId: "political-001",
    },
    {
      key: "legal_basis" as const,
      label: "Legal Basis",
      shortLabel: "Law",
      score: leg,
      max: 3,
      pct: Math.min(100, Math.round((leg / 3) * 100)),
      color: "bg-accent-primary",
      advice:
        "Cite the controlling codal article or Supreme Court doctrine and state its exact requisites.",
      recommendedQuestionId: "commercial-001",
    },
    {
      key: "application" as const,
      label: "Application",
      shortLabel: "Application",
      score: app,
      max: 4,
      pct: Math.min(100, Math.round((app / 4) * 100)),
      color: "bg-accent-primary",
      advice:
        "Map every material fact in the fact pattern directly to a legal element, leaving no fact unused.",
      recommendedQuestionId: "civil-001",
    },
    {
      key: "conclusion" as const,
      label: "Conclusion",
      shortLabel: "Conclusion",
      score: con,
      max: 1,
      pct: Math.min(100, Math.round((con / 1) * 100)),
      color: "bg-accent-primary",
      advice:
        "Close in one crisp sentence stating the legal consequence or remedy consistent with your opening.",
      recommendedQuestionId: "labor-001",
    },
  ];

  const sortedByWeakest = [...pillars].sort((a, b) => a.pct - b.pct);
  const weakest = sortedByWeakest[0];

  return {
    averageTotal,
    essaysCount: attempts.length,
    pillars,
    weakestPillar: {
      label: weakest.label,
      advice: weakest.advice,
      recommendedQuestionId: weakest.recommendedQuestionId,
    },
  };
}

export interface StudyState {
  activeUserId: string | null;
  profile: StudyProfile;
  attempts: ExamAttempt[];
  customQuestions: ExamQuestion[];
  sprints: ExamSprintSession[];
  packs: StudyPack[];
  flaggedQuestionIds: string[];
  hasHydrated: boolean;

  saveAttempt: (attempt: ExamAttempt) => void;
  updateAttempt: (id: string, patch: Partial<ExamAttempt>) => void;
  toggleBookmark: (id: string) => void;
  deleteAttempt: (id: string) => void;
  addCustomQuestion: (question: ExamQuestion) => void;
  addSession: (session: ExamSprintSession) => void;
  updateSprintSession: (id: string, patch: Partial<ExamSprintSession>) => void;
  savePack: (pack: StudyPack) => void;
  updatePackProgress: (id: string, progress: StudyPackProgress) => void;
  deletePack: (id: string) => void;
  updateProfile: (patch: Partial<StudyProfile>) => void;
  applyServerProfile: (profile: StudyProfile) => void;
  toggleFlagQuestion: (questionId: string) => void;
  switchUser: (userId: string | null) => Promise<void>;
  hydrateFromServer: (library: LibraryResponse) => void;
  loadSampleData: () => void;
  clearLocalData: () => void;
  getAttemptById: (id: string) => ExamAttempt | undefined;
  resolveQuestion: (id: string) => ExamQuestion | undefined;
}

export const useStudyStore = create<StudyState>()((set, get) => {
  const persistCurrent = () => {
    const state = get();
    writeSliceToStorage(state.activeUserId, pickPersistedSlice(state));
  };

  // Attempts graded after the current account loaded, and server ids seen across library pages.
  let freshAttemptIds = new Set<string>();
  let serverAttemptIdsInSync = new Set<string>();

  return {
    activeUserId: null,
    ...createEmptySlice(),
    hasHydrated: false,

    saveAttempt: (attempt) => {
      const isNew = !get().attempts.some((a) => a.id === attempt.id);
      set((state) => {
        const exists = state.attempts.some((a) => a.id === attempt.id);
        const nextAttempts = exists
          ? state.attempts.map((a) => (a.id === attempt.id ? attempt : a))
          : [attempt, ...state.attempts];
        return { attempts: nextAttempts };
      });
      if (isNew) freshAttemptIds.add(attempt.id);
      persistCurrent();
    },

    updateAttempt: (id, patch) => {
      set((state) => ({
        attempts: state.attempts.map((a) =>
          a.id === id ? { ...a, ...patch } : a
        ),
      }));
      persistCurrent();
    },

    toggleBookmark: (id) => {
      const snapshotUserId = get().activeUserId;
      const target = get().attempts.find((a) => a.id === id);
      if (!target) return;
      const prevBookmarked = Boolean(target.bookmarked);
      const nextBookmarked = !prevBookmarked;

      set((state) => ({
        attempts: state.attempts.map((a) =>
          a.id === id ? { ...a, bookmarked: nextBookmarked } : a
        ),
      }));
      persistCurrent();

      if (liveSyncBridge.enabled) {
        const bridge = liveSyncBridge;
        void api.updateEssay(id, { bookmarked: nextBookmarked }).catch((err) => {
          if (get().activeUserId !== snapshotUserId) return;
          set((state) => ({
            attempts: state.attempts.map((a) =>
              a.id === id ? { ...a, bookmarked: prevBookmarked } : a
            ),
          }));
          persistCurrent();
          bridge.onError?.(
            err instanceof Error
              ? err.message
              : "Could not save bookmark. Change reverted."
          );
        });
      }
    },

    deleteAttempt: (id) => {
      const snapshotUserId = get().activeUserId;
      const prevAttempts = get().attempts;
      const targetIndex = prevAttempts.findIndex((a) => a.id === id);
      if (targetIndex === -1) return;
      const removed = prevAttempts[targetIndex];

      set((state) => ({
        attempts: state.attempts.filter((a) => a.id !== id),
      }));
      freshAttemptIds.delete(id);
      persistCurrent();

      if (liveSyncBridge.enabled) {
        const bridge = liveSyncBridge;
        void api.deleteEssay(id).catch((err) => {
          if (get().activeUserId !== snapshotUserId) return;
          set((state) => {
            if (state.attempts.some((a) => a.id === removed.id)) return state;
            const restored = [...state.attempts];
            restored.splice(
              Math.min(targetIndex, restored.length),
              0,
              removed
            );
            return { attempts: restored };
          });
          persistCurrent();
          bridge.onError?.(
            err instanceof Error
              ? err.message
              : "Could not delete essay. Change reverted."
          );
        });
      }
    },

    addCustomQuestion: (question) => {
      set((state) => ({
        customQuestions: [
          question,
          ...state.customQuestions.filter((q) => q.id !== question.id),
        ],
      }));
      persistCurrent();
    },

    addSession: (session) => {
      set((state) => {
        const exists = state.sprints.some((s) => s.id === session.id);
        const nextSprints = exists
          ? state.sprints.map((s) => (s.id === session.id ? session : s))
          : [session, ...state.sprints];
        return { sprints: nextSprints };
      });
      persistCurrent();
    },

    updateSprintSession: (id, patch) => {
      let changed = false;
      set((state) => {
        const target = state.sprints.find((s) => s.id === id);
        if (!target) return state;
        const entries = Object.entries(patch) as [
          keyof ExamSprintSession,
          ExamSprintSession[keyof ExamSprintSession],
        ][];
        changed = entries.some(([k, v]) => !Object.is(target[k], v));
        if (!changed) return state;
        return {
          sprints: state.sprints.map((s) =>
            s.id === id ? { ...s, ...patch } : s
          ),
        };
      });
      if (changed) persistCurrent();
    },

    savePack: (pack) => {
      set((state) => {
        const exists = state.packs.some((p) => p.id === pack.id);
        const nextPacks = exists
          ? state.packs.map((p) => (p.id === pack.id ? pack : p))
          : [pack, ...state.packs];
        return { packs: nextPacks };
      });
      persistCurrent();
    },

    updatePackProgress: (id, progress) => {
      const snapshotUserId = get().activeUserId;
      const target = get().packs.find((p) => p.id === id);
      if (!target) return;
      const prevProgress = target.progress;

      set((state) => ({
        packs: state.packs.map((p) =>
          p.id === id ? { ...p, progress } : p
        ),
      }));
      persistCurrent();

      if (liveSyncBridge.enabled) {
        const bridge = liveSyncBridge;
        void api.updateStudyPack(id, { progress }).catch((err) => {
          if (get().activeUserId !== snapshotUserId) return;
          set((state) => ({
            packs: state.packs.map((p) =>
              p.id === id ? { ...p, progress: prevProgress } : p
            ),
          }));
          persistCurrent();
          bridge.onError?.(
            err instanceof Error
              ? err.message
              : "Could not save study pack progress. Change reverted."
          );
        });
      }
    },

    deletePack: (id) => {
      const snapshotUserId = get().activeUserId;
      const prevPacks = get().packs;
      const targetIndex = prevPacks.findIndex((p) => p.id === id);
      if (targetIndex === -1) return;
      const removed = prevPacks[targetIndex];

      set((state) => ({
        packs: state.packs.filter((p) => p.id !== id),
      }));
      persistCurrent();

      if (liveSyncBridge.enabled) {
        const bridge = liveSyncBridge;
        void api.deleteStudyPack(id).catch((err) => {
          if (get().activeUserId !== snapshotUserId) return;
          set((state) => {
            if (state.packs.some((p) => p.id === removed.id)) return state;
            const restored = [...state.packs];
            restored.splice(
              Math.min(targetIndex, restored.length),
              0,
              removed
            );
            return { packs: restored };
          });
          persistCurrent();
          bridge.onError?.(
            err instanceof Error
              ? err.message
              : "Could not delete study pack. Change reverted."
          );
        });
      }
    },

    updateProfile: (patch) => {
      const snapshotUserId = get().activeUserId;
      const prevProfile = get().profile;
      const nextProfile: StudyProfile = { ...prevProfile, ...patch };

      set({ profile: nextProfile });
      persistCurrent();

      if (liveSyncBridge.enabled) {
        const apiPatch = extractApiProfilePatch(patch);
        if (Object.keys(apiPatch).length === 0) return;
        const bridge = liveSyncBridge;
        void api
          .updateMe(apiPatch)
          .then((me) => {
            if (get().activeUserId !== snapshotUserId) return;
            if (me.profile) {
              set({ profile: sanitizeProfile(me.profile) });
              persistCurrent();
            }
            bridge.onMeUpdated?.(me);
          })
          .catch((err) => {
            if (get().activeUserId !== snapshotUserId) return;
            set({ profile: prevProfile });
            persistCurrent();
            bridge.onError?.(
              err instanceof Error
                ? err.message
                : "Could not save profile settings. Change reverted."
            );
          });
      }
    },

    applyServerProfile: (profile) => {
      set({ profile: sanitizeProfile(profile) });
      persistCurrent();
    },

    toggleFlagQuestion: (questionId) => {
      set((state) => {
        const current = Array.isArray(state.flaggedQuestionIds)
          ? state.flaggedQuestionIds
          : [];
        const exists = current.includes(questionId);
        return {
          flaggedQuestionIds: exists
            ? current.filter((id) => id !== questionId)
            : [...current, questionId],
        };
      });
      persistCurrent();
    },

    switchUser: async (userId) => {
      const previousUserId = get().activeUserId;
      if (userId === null && previousUserId !== null) {
        removeCachedAccountStudyRecord(previousUserId);
      }

      // Clear previous user's data synchronously before hydrating the target key
      // so user A's records are never visible while switching to user B.
      freshAttemptIds = new Set();
      serverAttemptIdsInSync = new Set();
      set({
        activeUserId: userId,
        ...createEmptySlice(),
        hasHydrated: false,
      });

      const loaded = readSliceFromStorage(userId);
      set({
        activeUserId: userId,
        ...loaded,
        hasHydrated: true,
      });
    },

    hydrateFromServer: (library) => {
      const isLastPage = library.nextCursor == null;
      for (const attempt of library.attempts) {
        serverAttemptIdsInSync.add(attempt.id);
      }
      const fullServerIds = new Set(serverAttemptIdsInSync);
      set((state) => {
        const mergedQuestions: ExamQuestion[] = [];
        const seen = new Set<string>();
        for (const q of library.questions) {
          if (!seen.has(q.id)) {
            seen.add(q.id);
            mergedQuestions.push(q);
          }
        }
        for (const q of state.customQuestions) {
          if (!seen.has(q.id)) {
            seen.add(q.id);
            mergedQuestions.push(q);
          }
        }
        const serverAttemptIds = new Set(library.attempts.map((a) => a.id));
        const serverSprintIds = new Set(library.sessions.map((s) => s.id));
        const keepLocalAttempt = (attempt: ExamAttempt) => {
          if (serverAttemptIds.has(attempt.id)) return false;
          if (!isLastPage) return true;
          return freshAttemptIds.has(attempt.id) || fullServerIds.has(attempt.id);
        };
        return {
          attempts: [
            ...library.attempts,
            ...state.attempts.filter(keepLocalAttempt),
          ],
          customQuestions: mergedQuestions,
          packs: library.packs,
          sprints: [
            ...library.sessions,
            ...state.sprints.filter((s) => !serverSprintIds.has(s.id)),
          ],
          hasHydrated: true,
        };
      });
      if (isLastPage) serverAttemptIdsInSync = new Set();
      persistCurrent();
    },

    loadSampleData: () => {
      const samples = buildSampleAttempts();
      set((state) => {
        const existingIds = new Set(state.attempts.map((a) => a.id));
        const toAdd = samples.filter((a) => !existingIds.has(a.id));
        return {
          attempts: [...state.attempts, ...toAdd],
        };
      });
      persistCurrent();
    },

    clearLocalData: () => {
      const empty = createEmptySlice();
      freshAttemptIds = new Set();
      serverAttemptIdsInSync = new Set();
      set({
        ...empty,
        hasHydrated: true,
      });
      const storage = getSafeStorage();
      if (storage) {
        try {
          storage.removeItem(LEGACY_V3_STORAGE_KEY);
          writeSliceToStorage(get().activeUserId, empty);
          const draftPrefix = `jurisforge-draft:${get().activeUserId ?? "local"}:`;
          const keysToRemove: string[] = [];
          for (let i = 0; i < storage.length; i += 1) {
            const key = storage.key(i);
            if (key && key.startsWith(draftPrefix)) {
              keysToRemove.push(key);
            }
          }
          keysToRemove.forEach((key) => storage.removeItem(key));
        } catch {
          // Ignore storage errors
        }
      }
    },

    getAttemptById: (id) => {
      return get().attempts.find((a) => a.id === id);
    },

    resolveQuestion: (id) => {
      const state = get();
      const fromCustom = state.customQuestions.find((q) => q.id === id);
      if (fromCustom) return fromCustom;

      for (const sprint of state.sprints) {
        const fromSprint = sprint.questions?.find((q) => q.id === id);
        if (fromSprint) return fromSprint;
      }

      return sampleQuestions.find((q) => q.id === id);
    },
  };
});

export type { ExamMode };

/** Clears the signed-in account's cached study record before the sign-out form submits. */
export function clearStudyDataOnSignOut(): void {
  const userId = useStudyStore.getState().activeUserId;
  if (userId === null) return;
  removeCachedAccountStudyRecord(userId);
  useStudyStore.setState({
    activeUserId: null,
    ...createEmptySlice(),
    hasHydrated: true,
  });
}
