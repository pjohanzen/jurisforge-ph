import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { PH_CODALS } from "@/lib/codals/ph-codals";
import { isHiddenSensitiveQuestion } from "@/lib/corpus/content-flags";
import { getCorpusEntries } from "@/lib/corpus/load";
import { getGeminiEnv } from "@/lib/env.server";
import { getQuestionsBySpjiSubject } from "@/lib/syllabus/ph-subjects";
import type {
  BarCorpusEntry,
  CodalProvision,
  SpjiSubjectId,
} from "@/lib/types/domain";
import { embedText } from "./client";

export interface RetrievedExemplar {
  id: string;
  sourceLabel: string;
  subject: string;
  topic: string;
  promptText: string;
}

export interface GroundingContext {
  exemplars: RetrievedExemplar[];
  codals: CodalProvision[];
  promptBlock: string;
}

const STOPWORDS = new Set([
  "the",
  "and",
  "for",
  "with",
  "from",
  "that",
  "this",
  "under",
  "into",
  "over",
  "about",
  "law",
  "laws",
  "code",
  "rule",
  "rules",
  "act",
  "art",
  "article",
  "sec",
  "section",
  "philippine",
  "philippines",
  "supreme",
  "court",
  "case",
  "cases",
  "explain",
  "question",
  "answer",
]);

function tokenize(text: string): string[] {
  return Array.from(
    new Set(
      text
        .toLowerCase()
        .split(/[^a-z0-9]+/)
        .filter((token) => token.length >= 3 && !STOPWORDS.has(token))
    )
  );
}

function overlapScore(haystack: string, tokens: string[]): number {
  if (tokens.length === 0) return 0;
  const lower = haystack.toLowerCase();
  let score = 0;
  for (const token of tokens) {
    if (lower.includes(token)) score += 1;
  }
  return score;
}

function safeLoadCorpusEntries(): BarCorpusEntry[] {
  try {
    return getCorpusEntries();
  } catch {
    return [];
  }
}

interface MatchedBarQuestionRow {
  id: string;
  subject?: string | null;
  syllabus_topic?: string | null;
  prompt_text?: string | null;
  source_label?: string | null;
}

async function queryVectorExemplars(
  supabase: SupabaseClient,
  spjiSubjectId: SpjiSubjectId,
  queryText: string,
  count: number,
  signal?: AbortSignal
): Promise<RetrievedExemplar[]> {
  if (!getGeminiEnv().apiKey) return [];

  const embedding = await embedText(queryText, signal);
  if (!embedding) return [];

  try {
    const { data, error } = await supabase.rpc("match_bar_questions", {
      p_embedding: embedding,
      p_subject: spjiSubjectId,
      p_count: count,
    });

    if (error || !Array.isArray(data) || data.length === 0) {
      return [];
    }

    return (data as MatchedBarQuestionRow[])
      .filter(
        (row) =>
          typeof row.prompt_text === "string" &&
          row.prompt_text.trim().length > 0 &&
          !isHiddenSensitiveQuestion(row.id)
      )
      .slice(0, count)
      .map((row) => ({
        id: row.id,
        sourceLabel: row.source_label ?? "Bar corpus exemplar",
        subject: row.subject ?? spjiSubjectId,
        topic: row.syllabus_topic ?? "",
        promptText: (row.prompt_text ?? "").trim(),
      }));
  } catch {
    return [];
  }
}

function rankKeywordExemplars(
  spjiSubjectId: SpjiSubjectId,
  queryText: string,
  count: number
): RetrievedExemplar[] {
  const tokens = tokenize(queryText);
  const corpus = safeLoadCorpusEntries().filter(
    (entry) => entry.spjiSubjectId === spjiSubjectId && !isHiddenSensitiveQuestion(entry.id)
  );

  if (corpus.length > 0) {
    return corpus
      .map((entry) => ({
        entry,
        score: overlapScore(
          `${entry.syllabusTopic ?? ""} ${entry.promptText}`,
          tokens
        ),
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, count)
      .map(({ entry }) => ({
        id: entry.id,
        sourceLabel: entry.sourceLabel,
        subject: entry.subject,
        topic: entry.syllabusTopic ?? "",
        promptText: entry.promptText,
      }));
  }

  // Fallback to bundled bank items if the disk corpus is not yet populated.
  const bank = getQuestionsBySpjiSubject(spjiSubjectId).filter(
    (q) => !isHiddenSensitiveQuestion(q.id)
  );
  return bank
    .map((q) => ({
      q,
      score: overlapScore(
        `${q.topic} ${q.factPattern} ${q.questionPrompt}`,
        tokens
      ),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, count)
    .map(({ q }) => ({
      id: q.id,
      sourceLabel: q.sourceLabel,
      subject: q.subject,
      topic: q.topic,
      promptText: `${q.factPattern.trim()} ${q.questionPrompt.trim()}`,
    }));
}

function rankCodals(
  spjiSubjectId: SpjiSubjectId,
  queryText: string,
  maxCodals: number
): CodalProvision[] {
  const tokens = tokenize(queryText);
  const subjectCodals = PH_CODALS.filter(
    (c) => c.spjiSubjectId === spjiSubjectId
  );

  return subjectCodals
    .map((codal) => ({
      codal,
      score: overlapScore(
        `${codal.codeName} ${codal.articleNumber} ${codal.title} ${codal.keyTakeaway} ${codal.content}`,
        tokens
      ),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, maxCodals)
    .map((entry) => entry.codal);
}

/** Cases and rules cited in our own bank for this subject: the only ones a model may name. */
function rankAuthorities(spjiSubjectId: SpjiSubjectId, queryText: string, count: number): string[] {
  const tokens = tokenize(queryText);
  const byCitation = new Map<string, { line: string; score: number }>();
  for (const question of getQuestionsBySpjiSubject(spjiSubjectId)) {
    for (const { citation, summary } of question.controllingDoctrines) {
      const score = overlapScore(`${question.topic} ${citation} ${summary}`, tokens);
      const known = byCitation.get(citation);
      if (score > 0 && (!known || known.score < score)) {
        byCitation.set(citation, { line: `- ${citation}: ${summary}`, score });
      }
    }
  }
  return [...byCitation.values()]
    .sort((a, b) => b.score - a.score)
    .slice(0, count)
    .map(({ line }) => line);
}

/**
 * Grounds AI grading and generation in 2-4 corpus exemplars plus matching codals.
 * Uses match_bar_questions when a Supabase client, embeddings, and a Gemini key exist;
 * otherwise ranks corpus entries by keyword overlap.
 */
export async function retrieveGroundingContext(options: {
  spjiSubjectId: SpjiSubjectId;
  queryText: string;
  supabase?: SupabaseClient | null;
  maxExemplars?: number;
  maxCodals?: number;
  signal?: AbortSignal;
}): Promise<GroundingContext> {
  const maxExemplars = Math.min(4, Math.max(2, options.maxExemplars ?? 3));
  const maxCodals = Math.min(5, Math.max(1, options.maxCodals ?? 3));

  let exemplars: RetrievedExemplar[] = [];
  if (options.supabase) {
    exemplars = await queryVectorExemplars(
      options.supabase,
      options.spjiSubjectId,
      options.queryText,
      maxExemplars,
      options.signal
    );
  }

  if (exemplars.length < 2) {
    const keywordExemplars = rankKeywordExemplars(
      options.spjiSubjectId,
      options.queryText,
      maxExemplars
    );
    const seen = new Set(exemplars.map((e) => e.id));
    for (const ex of keywordExemplars) {
      if (!seen.has(ex.id) && exemplars.length < maxExemplars) {
        seen.add(ex.id);
        exemplars.push(ex);
      }
    }
  }

  exemplars = exemplars.filter((ex) => !isHiddenSensitiveQuestion(ex.id));

  const codals = rankCodals(options.spjiSubjectId, options.queryText, maxCodals);

  const codalLines = codals.length
    ? codals
        .map(
          (c) =>
            `- ${c.codeName}, ${c.articleNumber} (${c.title}): ${c.keyTakeaway}`
        )
        .join("\n")
    : "- Anchor strictly in active Philippine statutory provisions and settled jurisprudence.";

  const exemplarLines = exemplars.length
    ? exemplars
        .map((ex, idx) => {
          const snippet =
            ex.promptText.length > 650
              ? `${ex.promptText.slice(0, 647).trimEnd()}...`
              : ex.promptText;
          return `Exemplar ${idx + 1} (${ex.sourceLabel}): ${snippet}`;
        })
        .join("\n\n")
    : "";

  const authorities = rankAuthorities(options.spjiSubjectId, options.queryText, 8);

  const promptBlock = [
    "Relevant Philippine Codal Anchors:",
    codalLines,
    ...(authorities.length
      ? ["", "Authorities you may name, only where they truly apply:", ...authorities]
      : []),
    ...(exemplarLines
      ? [
          "",
          "Corpus Exemplars (STYLE AND SCOPE ONLY. DO NOT COPY facts, names, wording, or claim your output came from any Bar year or QuAMTO):",
          exemplarLines,
        ]
      : []),
  ].join("\n");

  return { exemplars, codals, promptBlock };
}
