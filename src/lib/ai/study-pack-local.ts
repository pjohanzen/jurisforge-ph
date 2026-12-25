import { searchCodals } from "@/lib/codals/ph-codals";
import {
  getQuestionsBySpjiSubject,
  spjiBarSubjects,
} from "@/lib/syllabus/ph-subjects";
import type {
  SpjiSubjectId,
  StudyPack,
  StudyPackDoctrine,
  StudyPackFlashcard,
  StudyPackQuestion,
} from "@/lib/types/domain";

const LEGAL_STOPWORDS = new Set([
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
  "book",
  "art",
  "article",
  "arts",
  "sec",
  "section",
  "secs",
  "part",
  "bar",
  "review",
  "topic",
  "topics",
  "coverage",
  "philippine",
  "philippines",
  "supreme",
  "court",
  "case",
  "cases",
]);

export function inferSpjiSubjectId(input: string): SpjiSubjectId {
  const lower = input.trim().toLowerCase();
  const byId = spjiBarSubjects.find((s) => s.id === lower);
  if (byId) return byId.id;

  // Criminal Procedure belongs to Remedial Law (25%), not Criminal Law (10%).
  if (/crim.*proc/.test(lower)) {
    return "remedial-ethics";
  }
  if (
    /consti|polit|admin|election|public org|local gov|international|\bpil\b|statutory|bill of rights/.test(
      lower
    )
  ) {
    return "political";
  }
  if (
    /corp|comm|mercant|negot|insur|bank|\bip\b|intellect|fria|transport|securities|\bsec\b|tax|nirc|tariff|customs/.test(
      lower
    )
  ) {
    return "commercial-tax";
  }
  if (/labor|employ|social leg|agrarian/.test(lower)) {
    return "labor";
  }
  if (/crim|penal|rpc|drugs|vawc|felon/.test(lower)) {
    return "criminal";
  }
  if (
    /remed|proc|evid|specpro|special proc|ethic|cpra|notar|jurisdict|appeal|legal writing/.test(
      lower
    )
  ) {
    return "remedial-ethics";
  }
  return "civil";
}

export function resolveSubjectInput(input: string): {
  subjectLabel: string;
  spjiSubjectId: SpjiSubjectId;
} {
  const raw = input.trim();
  const exactMeta = spjiBarSubjects.find((s) => s.id === raw.toLowerCase());
  if (exactMeta) {
    return { subjectLabel: exactMeta.title, spjiSubjectId: exactMeta.id };
  }
  return {
    subjectLabel: raw || "Civil Law",
    spjiSubjectId: inferSpjiSubjectId(raw),
  };
}

export function extractCoverageTokens(text: string): string[] {
  const raw = text
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 3 && !LEGAL_STOPWORDS.has(t));
  return Array.from(new Set(raw));
}

export function extractCoveragePhrases(coverage: string): string[] {
  return coverage
    .split(/[,;:\n/&]+|\band\b|\bvs\.?\b/i)
    .map((s) => s.trim().toLowerCase())
    .filter((s) => s.length >= 4 && !LEGAL_STOPWORDS.has(s));
}

export function scoreQuestionForCoverage(
  q: ReturnType<typeof getQuestionsBySpjiSubject>[number],
  coverageTokens: string[],
  coveragePhrases: string[],
  subjectTokens: string[]
): number {
  const topicLower = q.topic.toLowerCase();
  const doctrinesLower = q.controllingDoctrines
    .map((d) => `${d.citation} ${d.summary}`)
    .join(" ")
    .toLowerCase();
  const bodyLower = `${q.factPattern} ${q.questionPrompt} ${
    q.suggestedAnswer ?? ""
  }`.toLowerCase();

  let score = 0;
  for (const phrase of coveragePhrases) {
    if (topicLower.includes(phrase)) score += 12;
    else if (doctrinesLower.includes(phrase)) score += 8;
    else if (bodyLower.includes(phrase)) score += 4;
  }
  for (const token of coverageTokens) {
    if (topicLower.includes(token)) score += 6;
    if (doctrinesLower.includes(token)) score += 4;
    if (bodyLower.includes(token)) score += 1;
  }
  for (const token of subjectTokens) {
    if (topicLower.includes(token) || q.subject.toLowerCase().includes(token)) {
      score += 2;
    }
  }
  return score;
}

export function buildLocalStudyPack(
  spjiSubjectId: SpjiSubjectId,
  subjectTitle: string,
  coverage: string,
  questionCount: number
): StudyPack {
  const now = Date.now();
  const coverageTokens = extractCoverageTokens(coverage);
  const coveragePhrases = extractCoveragePhrases(coverage);
  const subjectTokens = extractCoverageTokens(subjectTitle);

  const subjectQuestions = getQuestionsBySpjiSubject(spjiSubjectId);
  const scoredQuestions = subjectQuestions
    .map((q) => ({
      q,
      score: scoreQuestionForCoverage(
        q,
        coverageTokens,
        coveragePhrases,
        subjectTokens
      ),
    }))
    .sort((a, b) => b.score - a.score);

  const selectedQuestions = scoredQuestions
    .slice(0, questionCount)
    .map((entry) => entry.q);

  const linkedCodalIds = new Set(
    selectedQuestions.flatMap((q) => q.codalIds ?? [])
  );
  const matchingCodals = searchCodals("", spjiSubjectId)
    .map((c) => {
      const hay =
        `${c.codeName} ${c.articleNumber} ${c.title} ${c.content} ${c.keyTakeaway}`.toLowerCase();
      let score = linkedCodalIds.has(c.id) ? 10 : 0;
      for (const phrase of coveragePhrases) {
        if (hay.includes(phrase)) score += 8;
      }
      for (const token of coverageTokens) {
        if (c.title.toLowerCase().includes(token)) score += 5;
        else if (hay.includes(token)) score += 2;
      }
      return { c, score };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((entry) => entry.c);

  const doctrines: StudyPackDoctrine[] = [];
  const usedTitles = new Set<string>();

  for (const q of selectedQuestions) {
    q.controllingDoctrines.forEach((doc, idx) => {
      const title = idx === 0 ? q.topic : `${q.topic} (${doc.citation})`;
      if (usedTitles.has(title)) return;
      usedTitles.add(title);
      doctrines.push({
        id: `doc-${now}-${doctrines.length + 1}`,
        title,
        legalBasis: doc.citation,
        coreRule: doc.summary,
        elements: doc.summary.split(/;\s+/),
        testPrompt: `State the controlling rule under ${doc.citation} governing ${q.topic}.`,
        testAnswer: `${doc.citation}: ${doc.summary}`,
      });
    });
  }

  for (const c of matchingCodals.slice(0, Math.max(0, 6 - doctrines.length))) {
    if (usedTitles.has(c.title)) continue;
    usedTitles.add(c.title);
    doctrines.push({
      id: `doc-${now}-${doctrines.length + 1}`,
      title: c.title,
      legalBasis: `${c.codeName}, ${c.articleNumber}`,
      coreRule: c.keyTakeaway || c.content.slice(0, 220),
      elements: [
        `Statute: ${c.codeName}, ${c.articleNumber}`,
        "Apply the exact statutory text before invoking exceptions",
      ],
      testPrompt: `Recite the controlling rule under ${c.codeName}, ${c.articleNumber} (${c.title}).`,
      testAnswer: c.keyTakeaway || c.content,
    });
  }

  const flashcards: StudyPackFlashcard[] = [];

  selectedQuestions.forEach((q, idx) => {
    const primary = q.controllingDoctrines[0];
    if (primary) {
      flashcards.push({
        id: `fc-${now}-doc-${idx + 1}`,
        category: "Doctrine",
        front: `What is the controlling Philippine rule in ${q.topic}?`,
        back: primary.summary,
        legalBasis: primary.citation,
      });
    }
    const leadAnswer = (q.suggestedAnswer ?? primary?.summary ?? "")
      .split(/(?<=\.)\s+/)
      .slice(0, 2)
      .join(" ");
    flashcards.push({
      id: `fc-${now}-app-${idx + 1}`,
      category: idx % 2 === 0 ? "Conundrum" : "Distinction",
      front: `${q.topic}: ${q.questionPrompt}`,
      back: leadAnswer,
      legalBasis: primary?.citation ?? subjectTitle,
    });
  });

  matchingCodals.slice(0, 2).forEach((c, idx) => {
    flashcards.push({
      id: `fc-${now}-codal-${idx + 1}`,
      category: "Codal",
      front: `What does ${c.codeName}, ${c.articleNumber} (${c.title}) provide?`,
      back: c.keyTakeaway || c.content,
      legalBasis: `${c.codeName}, ${c.articleNumber}`,
    });
  });

  const practiceQuestions: StudyPackQuestion[] = selectedQuestions.map(
    (q, idx) => ({
      id: `plq-${now}-${idx + 1}`,
      topic: q.topic,
      prompt: `${q.factPattern.trim()} ${q.questionPrompt.trim()}`,
      keyIssues: q.controllingDoctrines.map(
        (d) => `${d.citation}: ${d.summary}`
      ),
      suggestedAlacSummary: q.suggestedAnswer ?? "",
    })
  );

  return {
    id: `pack-${now}`,
    createdAt: new Date().toISOString(),
    subject: subjectTitle,
    spjiSubjectId,
    coverage,
    doctrines,
    flashcards,
    practiceQuestions,
    source: "local_demo",
  };
}
