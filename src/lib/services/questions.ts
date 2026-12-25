import "server-only";
import crypto from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { z } from "zod";
import type {
  questionListQuerySchema,
  QuestionListResponse,
  QuestionSummary,
} from "@/lib/contracts/api";
import { isHiddenSensitiveQuestion } from "@/lib/corpus/content-flags";
import {
  corpusEntryToQuestion,
  getCorpusQuestion,
  getCorpusQuestions,
} from "@/lib/corpus/load";
import { AppHttpError } from "@/lib/http/errors";
import {
  sampleQuestions,
  SC_BAR_CUTOFF_LABEL,
} from "@/lib/syllabus/ph-subjects";
import type {
  ExamQuestion,
  SourceType,
  SpjiSubjectId,
} from "@/lib/types/domain";

export interface BarQuestionRow {
  id: string;
  source_type: SourceType;
  spji_subject_id: SpjiSubjectId;
  subject: string;
  bar_year: number | null;
  question_number: number | null;
  syllabus_topic: string | null;
  prompt_text: string;
  source_url: string | null;
  source_label: string;
  content_hash: string;
  payload: unknown;
  owner_id: string | null;
  created_at: string;
}

const PREVIEW_LEN = 160;

function makePreview(text: string): string {
  const normalized = text.replace(/\s+/g, " ").trim();
  if (normalized.length <= PREVIEW_LEN) return normalized;
  return `${normalized.slice(0, PREVIEW_LEN - 3).trimEnd()}...`;
}

export function examQuestionToSummary(q: ExamQuestion): QuestionSummary {
  return {
    id: q.id,
    sourceType: q.sourceType,
    sourceLabel: q.sourceLabel,
    spjiSubjectId: q.spjiSubjectId,
    subject: q.subject,
    topic: q.topic,
    barYear: q.barYear ?? null,
    questionNumber: q.questionNumber ?? null,
    preview: makePreview(q.factPattern),
  };
}

export function barQuestionRowToExamQuestion(row: BarQuestionRow): ExamQuestion {
  if (row.payload && typeof row.payload === "object") {
    const p = row.payload as Partial<ExamQuestion>;
    if (typeof p.factPattern === "string" && p.factPattern.length > 0) {
      return {
        id: row.id,
        spjiSubjectId: row.spji_subject_id,
        subject: p.subject ?? row.subject,
        topic: p.topic ?? row.syllabus_topic ?? row.subject,
        yearLevel: p.yearLevel ?? "Bar Review",
        mode: p.mode ?? "SC_BAR",
        difficulty: p.difficulty ?? "BAR_STANDARD",
        cutOffLabel: p.cutOffLabel ?? SC_BAR_CUTOFF_LABEL,
        barBasis: p.barBasis,
        sourceType: row.source_type,
        sourceLabel: row.source_label,
        sourceUrl: row.source_url ?? undefined,
        barYear: row.bar_year ?? undefined,
        questionNumber: row.question_number ?? undefined,
        factPattern: p.factPattern,
        questionPrompt: p.questionPrompt ?? "",
        suggestedAnswer:
          row.source_type === "SC_BAR" ? undefined : p.suggestedAnswer,
        controllingDoctrines: Array.isArray(p.controllingDoctrines)
          ? p.controllingDoctrines
          : [],
        materialFacts: Array.isArray(p.materialFacts) ? p.materialFacts : [],
        codalIds: Array.isArray(p.codalIds) ? p.codalIds : undefined,
        timeLimitSeconds:
          typeof p.timeLimitSeconds === "number" ? p.timeLimitSeconds : 720,
        isGenerated: row.owner_id !== null || p.isGenerated,
      };
    }
  }

  return corpusEntryToQuestion({
    id: row.id,
    sourceType: row.source_type,
    spjiSubjectId: row.spji_subject_id,
    subject: row.subject,
    barYear: row.bar_year,
    questionNumber: row.question_number,
    syllabusTopic: row.syllabus_topic,
    promptText: row.prompt_text,
    sourceUrl: row.source_url,
    sourceLabel: row.source_label,
    contentHash: row.content_hash,
  });
}

type ParsedQuery = z.output<typeof questionListQuerySchema>;

const QUESTION_COLUMNS =
  "id, source_type, spji_subject_id, subject, bar_year, question_number, syllabus_topic, prompt_text, source_url, source_label, content_hash, payload, owner_id, created_at";

function filterAndPaginate(
  allQuestions: ExamQuestion[],
  query: ParsedQuery
): QuestionListResponse {
  const visible = allQuestions.filter((q) => !isHiddenSensitiveQuestion(q.id));
  // Filter by subject and source first so `years` reflects the active subject/source filter.
  const subjectSourceFiltered = visible.filter((q) => {
    if (query.subject && q.spjiSubjectId !== query.subject) return false;
    if (query.source && q.sourceType !== query.source) return false;
    return true;
  });

  const yearsSet = new Set<number>();
  for (const q of subjectSourceFiltered) {
    if (typeof q.barYear === "number") yearsSet.add(q.barYear);
  }
  const years = Array.from(yearsSet).sort((a, b) => b - a);

  const searchNeedle = query.q?.trim().toLowerCase() ?? "";
  const filtered = subjectSourceFiltered.filter((q) => {
    if (query.year !== undefined && q.barYear !== query.year) return false;
    if (searchNeedle) {
      const hay =
        `${q.subject} ${q.topic} ${q.sourceLabel} ${q.factPattern} ${q.questionPrompt}`.toLowerCase();
      if (!hay.includes(searchNeedle)) return false;
    }
    return true;
  });

  // Sort: SC_BAR newest year first, then questionNumber asc, then PRACTICE_LAB.
  filtered.sort((a, b) => {
    const aYear = a.barYear ?? -1;
    const bYear = b.barYear ?? -1;
    if (aYear !== bYear) return bYear - aYear;
    const aNum = a.questionNumber ?? Number.MAX_SAFE_INTEGER;
    const bNum = b.questionNumber ?? Number.MAX_SAFE_INTEGER;
    if (aNum !== bNum) return aNum - bNum;
    return a.id.localeCompare(b.id);
  });

  const total = filtered.length;
  const page = filtered
    .slice(query.offset, query.offset + query.limit)
    .map(examQuestionToSummary);

  return { questions: page, total, years };
}

export function findBundledQuestionById(id: string): ExamQuestion | undefined {
  return sampleQuestions.find((q) => q.id === id);
}

/**
 * The official corpus and the bundled bank ship with the app, so they are read from disk in both
 * modes. The database copy of the corpus exists for vector search only.
 */
export function listQuestionsFromDisk(
  query: ParsedQuery,
  extra: ExamQuestion[] = []
): QuestionListResponse {
  const byId = new Map<string, ExamQuestion>();
  for (const q of [...getCorpusQuestions(), ...sampleQuestions, ...extra]) {
    if (!byId.has(q.id)) byId.set(q.id, q);
  }
  return filterAndPaginate(Array.from(byId.values()), query);
}

export function getQuestionFromDisk(id: string): ExamQuestion | null {
  return findBundledQuestionById(id) ?? getCorpusQuestion(id) ?? null;
}

/** Disk questions plus rows only the database has: the user's own, and any QuAMTO import. */
export async function listQuestionsForUser(
  supabase: SupabaseClient,
  userId: string,
  query: ParsedQuery
): Promise<QuestionListResponse> {
  if (query.source === "SC_BAR") return listQuestionsFromDisk(query);

  const { data, error } = await supabase
    .from("bar_questions")
    .select(QUESTION_COLUMNS)
    .or(`owner_id.eq.${userId},source_type.eq.QUAMTO`)
    .order("created_at", { ascending: false })
    .limit(1000);
  if (error) {
    throw new AppHttpError("internal", "Could not load questions.");
  }
  return listQuestionsFromDisk(
    query,
    ((data ?? []) as BarQuestionRow[]).map(barQuestionRowToExamQuestion)
  );
}

export async function getQuestionForUser(
  supabase: SupabaseClient,
  id: string
): Promise<ExamQuestion | null> {
  const onDisk = getQuestionFromDisk(id);
  if (onDisk) return onDisk;

  // RLS limits this to shared rows and the caller's own.
  const { data, error } = await supabase
    .from("bar_questions")
    .select(QUESTION_COLUMNS)
    .eq("id", id)
    .maybeSingle();
  if (error) {
    throw new AppHttpError("internal", "Could not load the question.");
  }
  return data ? barQuestionRowToExamQuestion(data as BarQuestionRow) : null;
}

export async function listUserGeneratedQuestions(
  supabase: SupabaseClient,
  userId: string
): Promise<ExamQuestion[]> {
  const { data, error } = await supabase
    .from("bar_questions")
    .select(QUESTION_COLUMNS)
    .eq("owner_id", userId)
    .order("created_at", { ascending: false })
    .limit(500);

  if (error) {
    throw new AppHttpError("internal", "Could not load your generated questions.");
  }

  return ((data ?? []) as BarQuestionRow[]).map(barQuestionRowToExamQuestion);
}

export async function insertGeneratedQuestion(
  adminSupabase: SupabaseClient,
  userId: string,
  question: ExamQuestion
): Promise<ExamQuestion> {
  const promptText = [question.factPattern.trim(), question.questionPrompt.trim()]
    .filter(Boolean)
    .join("\n\n");
  const normalizedPrompt = promptText.replace(/\s+/g, " ").trim();
  const contentHash = crypto
    .createHash("sha256")
    .update(normalizedPrompt, "utf8")
    .digest("hex");

  const sanitizedQuestion: ExamQuestion = {
    ...question,
    sourceType: "PRACTICE_LAB",
    sourceLabel: "AI-generated practice problem",
    barYear: undefined,
    questionNumber: undefined,
    sourceUrl: undefined,
    isGenerated: true,
  };

  const { error } = await adminSupabase.from("bar_questions").insert({
    id: sanitizedQuestion.id,
    source_type: "PRACTICE_LAB",
    spji_subject_id: sanitizedQuestion.spjiSubjectId,
    subject: sanitizedQuestion.subject,
    bar_year: null,
    question_number: null,
    syllabus_topic: sanitizedQuestion.topic,
    prompt_text: promptText,
    source_url: null,
    source_label: sanitizedQuestion.sourceLabel,
    content_hash: contentHash,
    payload: sanitizedQuestion,
    owner_id: userId,
  });

  if (error) {
    throw new AppHttpError("internal", "Could not save the generated question.");
  }

  return sanitizedQuestion;
}
