import { NextResponse } from "next/server";
import { GoogleGenAI, Type } from "@google/genai";
import { searchCodals } from "@/lib/codals/ph-codals";
import {
  getQuestionsBySpjiSubject,
  spjiBarSubjects,
} from "@/lib/syllabus/ph-subjects";
import type {
  FlashcardCategory,
  SpjiSubjectId,
  StudyPack,
  StudyPackDoctrine,
  StudyPackFlashcard,
  StudyPackQuestion,
} from "@/types/exam";

interface PracticeLabRequestBody {
  subject?: unknown;
  coverage?: unknown;
  questionCount?: unknown;
}

interface GeneratedStudyPackPayload {
  doctrines: {
    title: string;
    legalBasis: string;
    coreRule: string;
    elements: string[];
    exception?: string;
    testPrompt: string;
    testAnswer: string;
  }[];
  flashcards: {
    category: FlashcardCategory;
    front: string;
    back: string;
    legalBasis: string;
  }[];
  practiceQuestions: {
    topic: string;
    prompt: string;
    keyIssues: string[];
    suggestedAlacSummary: string;
  }[];
}

const VALID_CATEGORIES = new Set<FlashcardCategory>([
  "Doctrine",
  "Codal",
  "Distinction",
  "Conundrum",
]);

const studyPackResponseSchema = {
  type: Type.OBJECT,
  properties: {
    doctrines: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          legalBasis: { type: Type.STRING },
          coreRule: { type: Type.STRING },
          elements: { type: Type.ARRAY, items: { type: Type.STRING } },
          exception: { type: Type.STRING },
          testPrompt: { type: Type.STRING },
          testAnswer: { type: Type.STRING },
        },
        required: [
          "title",
          "legalBasis",
          "coreRule",
          "elements",
          "testPrompt",
          "testAnswer",
        ],
      },
    },
    flashcards: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          category: {
            type: Type.STRING,
            enum: ["Doctrine", "Codal", "Distinction", "Conundrum"],
          },
          front: { type: Type.STRING },
          back: { type: Type.STRING },
          legalBasis: { type: Type.STRING },
        },
        required: ["category", "front", "back", "legalBasis"],
      },
    },
    practiceQuestions: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          topic: { type: Type.STRING },
          prompt: { type: Type.STRING },
          keyIssues: { type: Type.ARRAY, items: { type: Type.STRING } },
          suggestedAlacSummary: { type: Type.STRING },
        },
        required: ["topic", "prompt", "keyIssues", "suggestedAlacSummary"],
      },
    },
  },
  required: ["doctrines", "flashcards", "practiceQuestions"],
};

function inferSpjiSubjectId(input: string): SpjiSubjectId {
  const lower = input.trim().toLowerCase();
  const byId = spjiBarSubjects.find((s) => s.id === lower);
  if (byId) return byId.id;

  if (
    /consti|polit|admin|election|public org|local gov|international|pil|statutory|bill of rights/.test(
      lower
    )
  ) {
    return "political";
  }
  if (
    /corp|comm|mercant|negot|insur|bank|ip|intellect|fria|transport|sec|tax|nirc|tariff|customs/.test(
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

function resolveSubjectInput(input: unknown): {
  subjectLabel: string;
  spjiSubjectId: SpjiSubjectId;
} {
  if (typeof input === "string" && input.trim().length > 0) {
    const raw = input.trim();
    const exactMeta = spjiBarSubjects.find(
      (s) => s.id === raw.toLowerCase()
    );
    if (exactMeta) {
      return { subjectLabel: exactMeta.title, spjiSubjectId: exactMeta.id };
    }
    return {
      subjectLabel: raw,
      spjiSubjectId: inferSpjiSubjectId(raw),
    };
  }
  return {
    subjectLabel: "Civil Law",
    spjiSubjectId: "civil",
  };
}

function clampQuestionCount(input: unknown): number {
  const num = Number(input);
  if (!Number.isFinite(num)) return 3;
  return Math.min(5, Math.max(1, Math.round(num)));
}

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

function extractCoverageTokens(text: string): string[] {
  const raw = text
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 3 && !LEGAL_STOPWORDS.has(t));
  return Array.from(new Set(raw));
}

function extractCoveragePhrases(coverage: string): string[] {
  return coverage
    .split(/[,;:\n/&]+|\band\b|\bvs\.?\b/i)
    .map((s) => s.trim().toLowerCase())
    .filter((s) => s.length >= 4 && !LEGAL_STOPWORDS.has(s));
}

function scoreQuestionForCoverage(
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
  const bodyLower = `${q.factPattern} ${q.questionPrompt} ${q.suggestedAnswer}`.toLowerCase();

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

function buildFallbackStudyPack(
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

  // Also include strictly relevant codals (matching coverage tokens OR linked via selectedQuestions.codalIds)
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

  // 1. Build Doctrines strictly aligned to the selected coverage questions (+ matched codals)
  const doctrines: StudyPackDoctrine[] = [];
  const usedTitles = new Set<string>();

  for (const q of selectedQuestions) {
    q.controllingDoctrines.forEach((doc, idx) => {
      const title =
        idx === 0 ? q.topic : `${q.topic} — ${doc.citation}`;
      if (usedTitles.has(title)) return;
      usedTitles.add(title);
      doctrines.push({
        id: `doc-${now}-${doctrines.length + 1}`,
        title,
        legalBasis: doc.citation,
        coreRule: doc.summary,
        elements:
          q.materialFacts.length > 0
            ? q.materialFacts.slice(0, 4)
            : [
                "State the controlling Philippine statutory rule",
                "Apply each requisite directly to the material facts",
              ],
        exception:
          idx === 0 && q.controllingDoctrines[1]
            ? q.controllingDoctrines[1].summary
            : undefined,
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

  // 2. Build Flashcards strictly aligned to the EXACT same doctrines & selected questions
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
    const leadAnswer = q.suggestedAnswer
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

  // 3. Build Practice Questions from the EXACT same selected questions
  const practiceQuestions: StudyPackQuestion[] = selectedQuestions.map(
    (q, idx) => ({
      id: `plq-${now}-${idx + 1}`,
      topic: q.topic,
      prompt: `${q.factPattern.trim()} ${q.questionPrompt.trim()}`,
      keyIssues: q.controllingDoctrines.map(
        (d) => `${d.citation} — ${d.summary}`
      ),
      suggestedAlacSummary: q.suggestedAnswer,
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
  };
}

function isValidStudyPackPayload(
  data: unknown
): data is GeneratedStudyPackPayload {
  if (!data || typeof data !== "object") return false;
  const obj = data as Record<string, unknown>;
  if (
    !Array.isArray(obj.doctrines) ||
    obj.doctrines.length === 0 ||
    !Array.isArray(obj.flashcards) ||
    obj.flashcards.length === 0 ||
    !Array.isArray(obj.practiceQuestions) ||
    obj.practiceQuestions.length === 0
  ) {
    return false;
  }

  const docsOk = obj.doctrines.every((d) => {
    if (!d || typeof d !== "object") return false;
    const x = d as Record<string, unknown>;
    return (
      typeof x.title === "string" &&
      x.title.trim().length > 0 &&
      typeof x.legalBasis === "string" &&
      typeof x.coreRule === "string" &&
      Array.isArray(x.elements) &&
      typeof x.testPrompt === "string" &&
      typeof x.testAnswer === "string"
    );
  });

  const cardsOk = obj.flashcards.every((c) => {
    if (!c || typeof c !== "object") return false;
    const x = c as Record<string, unknown>;
    return (
      typeof x.category === "string" &&
      VALID_CATEGORIES.has(x.category as FlashcardCategory) &&
      typeof x.front === "string" &&
      x.front.trim().length > 0 &&
      typeof x.back === "string" &&
      x.back.trim().length > 0 &&
      typeof x.legalBasis === "string"
    );
  });

  const qsOk = obj.practiceQuestions.every((q) => {
    if (!q || typeof q !== "object") return false;
    const x = q as Record<string, unknown>;
    return (
      typeof x.topic === "string" &&
      typeof x.prompt === "string" &&
      x.prompt.trim().length >= 50 &&
      Array.isArray(x.keyIssues) &&
      typeof x.suggestedAlacSummary === "string"
    );
  });

  return docsOk && cardsOk && qsOk;
}

export async function POST(request: Request) {
  let subjectLabel = "Civil Law";
  let spjiSubjectId: SpjiSubjectId = "civil";
  let coverage = "";
  let questionCount = 3;

  try {
    const body = (await request.json()) as PracticeLabRequestBody;
    const resolved = resolveSubjectInput(body.subject);
    subjectLabel = resolved.subjectLabel;
    spjiSubjectId = resolved.spjiSubjectId;
    coverage = typeof body.coverage === "string" ? body.coverage.trim() : "";
    questionCount = clampQuestionCount(body.questionCount);
  } catch {
    return NextResponse.json(
      { error: "Invalid request payload. Provide subject and coverage." },
      { status: 400 }
    );
  }

  if (coverage.length < 3) {
    return NextResponse.json(
      { error: "Please enter a topic coverage prompt (at least 3 characters)." },
      { status: 400 }
    );
  }

  if (!process.env.GEMINI_API_KEY) {
    const fallback = buildFallbackStudyPack(
      spjiSubjectId,
      subjectLabel,
      coverage,
      questionCount
    );
    return NextResponse.json(fallback);
  }

  const coverageTokens = extractCoverageTokens(coverage);
  const coveragePhrases = extractCoveragePhrases(coverage);
  const subjectTokens = extractCoverageTokens(subjectLabel);

  const codalContext = searchCodals("", spjiSubjectId)
    .filter((c) => {
      const hay = `${c.codeName} ${c.articleNumber} ${c.title} ${c.keyTakeaway}`.toLowerCase();
      return coverageTokens.some((t) => hay.includes(t));
    })
    .slice(0, 5)
    .map((c) => `- ${c.codeName}, ${c.articleNumber} (${c.title}): ${c.keyTakeaway}`)
    .join("\n");

  const exemplarContext = getQuestionsBySpjiSubject(spjiSubjectId)
    .map((q) => ({
      q,
      score: scoreQuestionForCoverage(
        q,
        coverageTokens,
        coveragePhrases,
        subjectTokens
      ),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 2)
    .map(
      ({ q }, idx) =>
        `Exemplar ${idx + 1}: ${q.factPattern.trim()} ${q.questionPrompt.trim()}`
    )
    .join("\n");

  const criminalNote =
    spjiSubjectId === "criminal"
      ? "- Official SC Bar Criminal Law Rule: Do NOT ask examinees to compute numerical penalty periods in years, months, or days."
      : "";

  const prompt = [
    "You are a Philippine law professor and Bar Examiner building a tightly aligned Study Pack tailored strictly to a law student's exact subject and syllabus/recit coverage.",
    `Law Subject: ${subjectLabel}.`,
    `Student Coverage Prompt: ${coverage}`,
    "",
    "STRICT COVERAGE ALIGNMENT REQUIREMENT:",
    "- Every single doctrine, flashcard, and practice question MUST stay strictly inside the student's Coverage Prompt above. Do NOT introduce unrelated topics from other chapters of the subject.",
    "- Connect all three sections 1-to-1: (1) teach the core doctrines in `doctrines`, (2) drill those exact same doctrines and distinctions in `flashcards`, and (3) test application of those exact same doctrines in `practiceQuestions`.",
    "",
    "Matching Philippine Codal Context in Repository:",
    codalContext || "(Use active Philippine codals and settled jurisprudence matching the coverage.)",
    "",
    "Philippine SC Bar / QuAMTO Style Exemplars (match length, tone, and single-paragraph framing; DO NOT copy verbatim):",
    exemplarContext,
    "",
    "STRICT PHILIPPINE LEGAL & ANTI-HALLUCINATION RULES:",
    "- Ground strictly in active Philippine law (1987 Constitution, Civil Code, Family Code, Revised Penal Code, R.A. 11232 RCC, TRAIN/CREATE NIRC, Labor Code, 2019 Amendments to Rules of Civil Procedure, CPRA A.M. No. 22-09-01-SC, and settled SC jurisprudence).",
    "- NEVER invent fake G.R. numbers, fake Supreme Court case citations, or fake Bar years. If stating a settled rule without a verified case name, cite the exact codal provision or settled doctrinal principle instead.",
    "- Generate 4–6 high-yield `doctrines` tailored to the coverage, each with clear elements, optional exception, and a crisp active-recall `testPrompt` + `testAnswer`.",
    "- Generate 6–8 `flashcards` across categories (`Doctrine`, `Codal`, `Distinction`, `Conundrum`) with concise fronts, sharp backs, and exact `legalBasis`.",
    `- Generate exactly ${questionCount} SC Bar / QuAMTO-style \`practiceQuestions\`. Each \`prompt\` must be a SINGLE cohesive 4–8 sentence Philippine factual/procedural paragraph ending with one direct legal call (e.g., "Is the RTC correct? Explain." or "Will the petition prosper? Explain.") WITHOUT explicitly naming or spoiling the legal issue inside the prompt.`,
    criminalNote,
    "- For each practice question, provide 2–4 `keyIssues` and a concise UPLC/QuAMTO-style `suggestedAlacSummary` (Categorical Answer -> Legal Basis -> Application -> Conclusion).",
    "Return ONLY valid JSON matching the schema.",
  ]
    .filter(Boolean)
    .join("\n");

  try {
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: studyPackResponseSchema,
      },
    });

    const parsed: unknown = JSON.parse(response.text ?? "");
    if (!isValidStudyPackPayload(parsed)) {
      throw new Error("Generated study pack failed schema validation");
    }

    const now = Date.now();
    const pack: StudyPack = {
      id: `pack-${now}`,
      createdAt: new Date().toISOString(),
      subject: subjectLabel,
      spjiSubjectId,
      coverage,
      doctrines: parsed.doctrines.map((d, i) => ({
        id: `doc-${now}-${i + 1}`,
        title: d.title.trim(),
        legalBasis: d.legalBasis.trim(),
        coreRule: d.coreRule.trim(),
        elements: d.elements.map((e) => e.trim()).filter(Boolean),
        exception: d.exception?.trim() || undefined,
        testPrompt: d.testPrompt.trim(),
        testAnswer: d.testAnswer.trim(),
      })),
      flashcards: parsed.flashcards.map((c, i) => ({
        id: `fc-${now}-${i + 1}`,
        category: c.category,
        front: c.front.trim(),
        back: c.back.trim(),
        legalBasis: c.legalBasis.trim(),
      })),
      practiceQuestions: parsed.practiceQuestions
        .slice(0, questionCount)
        .map((q, i) => ({
          id: `plq-${now}-${i + 1}`,
          topic: q.topic.trim(),
          prompt: q.prompt.trim(),
          keyIssues: q.keyIssues.map((k) => k.trim()).filter(Boolean),
          suggestedAlacSummary: q.suggestedAlacSummary.trim(),
        })),
    };

    return NextResponse.json(pack);
  } catch {
    const fallback = buildFallbackStudyPack(
      spjiSubjectId,
      subjectLabel,
      coverage,
      questionCount
    );
    return NextResponse.json(fallback);
  }
}
