import { NextResponse } from "next/server";
import { GoogleGenAI, Type } from "@google/genai";
import { searchCodals } from "@/lib/codals/ph-codals";
import {
  getQuestionsBySpjiSubject,
  spjiBarSubjects,
} from "@/lib/syllabus/ph-subjects";
import type {
  ExamMode,
  ExamQuestion,
  QuestionDifficulty,
  SpjiSubjectId,
} from "@/types/exam";

interface GenerateQuestionRequestBody {
  spjiSubjectId?: unknown;
  topic?: unknown;
  difficulty?: unknown;
  mode?: unknown;
  timerMinutes?: unknown;
}

interface GeneratedQuestionPayload {
  topic: string;
  barBasis: string;
  factPattern: string;
  questionPrompt: string;
  suggestedAnswer: string;
  controllingDoctrines: {
    citation: string;
    summary: string;
  }[];
  materialFacts: string[];
}

const VALID_DIFFICULTIES = new Set<QuestionDifficulty>([
  "1L_FOUNDATION",
  "BAR_STANDARD",
  "CURVEBALL",
]);

const VALID_MODES = new Set<ExamMode>(["LAW_SCHOOL", "SC_BAR"]);

const questionResponseSchema = {
  type: Type.OBJECT,
  properties: {
    topic: { type: Type.STRING },
    barBasis: { type: Type.STRING },
    factPattern: { type: Type.STRING },
    questionPrompt: { type: Type.STRING },
    suggestedAnswer: { type: Type.STRING },
    controllingDoctrines: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          citation: { type: Type.STRING },
          summary: { type: Type.STRING },
        },
        required: ["citation", "summary"],
      },
    },
    materialFacts: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
  },
  required: [
    "topic",
    "barBasis",
    "factPattern",
    "questionPrompt",
    "suggestedAnswer",
    "controllingDoctrines",
    "materialFacts",
  ],
};

function isValidPayload(data: unknown): data is GeneratedQuestionPayload {
  if (!data || typeof data !== "object") return false;
  const obj = data as Record<string, unknown>;
  return (
    typeof obj.topic === "string" &&
    obj.topic.trim().length > 0 &&
    typeof obj.barBasis === "string" &&
    obj.barBasis.trim().length > 0 &&
    typeof obj.factPattern === "string" &&
    obj.factPattern.trim().length > 20 &&
    typeof obj.questionPrompt === "string" &&
    obj.questionPrompt.trim().length > 5 &&
    typeof obj.suggestedAnswer === "string" &&
    obj.suggestedAnswer.trim().length > 20 &&
    Array.isArray(obj.controllingDoctrines) &&
    obj.controllingDoctrines.length > 0 &&
    Array.isArray(obj.materialFacts) &&
    obj.materialFacts.length > 0
  );
}

function difficultyGuidance(difficulty: QuestionDifficulty): string {
  switch (difficulty) {
    case "1L_FOUNDATION":
      return "Clear, single-issue foundational Bar problem testing core statutory requisites without obscure procedural traps.";
    case "CURVEBALL":
      return "Multi-layered Bar problem with an exception-to-the-exception or procedural twist modeled on recent SC Bar curveballs.";
    case "BAR_STANDARD":
    default:
      return "Standard Philippine Supreme Court Bar problem (2020–2026) testing issue-spotting, statutory elements, and direct application.";
  }
}

function buildFallbackQuestion(
  spjiSubjectId: SpjiSubjectId,
  topicInput: string,
  difficulty: QuestionDifficulty,
  mode: ExamMode,
  timerMinutes: number
): ExamQuestion {
  const subjectMeta =
    spjiBarSubjects.find((s) => s.id === spjiSubjectId) ?? spjiBarSubjects[2];
  const bank = getQuestionsBySpjiSubject(spjiSubjectId);
  const seed = bank[Math.floor(Math.random() * bank.length)] ?? bank[0];
  const now = Date.now();

  if (seed) {
    return {
      ...seed,
      id: `gen-${now}`,
      topic: topicInput || seed.topic,
      mode,
      difficulty,
      yearLevel: mode === "SC_BAR" ? "Bar Review" : "Law School",
      cutOffLabel: "SC Bar 2020–2026 · QuAMTO Standard",
      timeLimitSeconds: timerMinutes * 60,
      isGenerated: true,
    };
  }

  return {
    id: `gen-${now}`,
    spjiSubjectId,
    subject: subjectMeta.shortTitle,
    topic: topicInput || subjectMeta.subAreas[0] || subjectMeta.title,
    yearLevel: mode === "SC_BAR" ? "Bar Review" : "Law School",
    mode,
    difficulty,
    cutOffLabel: "SC Bar 2020–2026 · QuAMTO Standard",
    barBasis: "SC Bar (2020–2026) & QuAMTO Doctrinal Framework",
    factPattern: `In a verified ${subjectMeta.title} dispute involving ${
      topicInput || subjectMeta.topicHint
    }, the parties entered into a written transaction whose validity and procedural enforcement are now contested before the Regional Trial Court.`,
    questionPrompt:
      "Rule on the validity of the claim and the proper legal remedy under controlling Philippine law. Explain using the ALAC method.",
    suggestedAnswer:
      "Yes, the claim must be resolved strictly under the controlling codal requisites and settled Supreme Court doctrine. Under Philippine law, every statutory element must concur with the material facts on record. Applying the rule to the parties' transaction, the court must enforce the exact legal consequence mandated by the governing Code. Hence, judgment should be rendered accordingly.",
    controllingDoctrines: [
      {
        citation: `${subjectMeta.shortTitle} · Controlling Codal Provision`,
        summary: `Core statutory requisites governing ${
          topicInput || subjectMeta.topicHint
        }.`,
      },
    ],
    materialFacts: [
      `Dispute arises under ${subjectMeta.title}`,
      "Written transaction and procedural enforcement contested before the RTC",
    ],
    timeLimitSeconds: timerMinutes * 60,
    isGenerated: true,
  };
}

export async function POST(request: Request) {
  let body: GenerateQuestionRequestBody;
  try {
    body = (await request.json()) as GenerateQuestionRequestBody;
  } catch {
    return NextResponse.json(
      { error: "Invalid request payload." },
      { status: 400 }
    );
  }

  const rawSubject =
    typeof body.spjiSubjectId === "string" ? body.spjiSubjectId : "civil";
  const subjectMeta =
    spjiBarSubjects.find((s) => s.id === rawSubject) ?? spjiBarSubjects[2];
  const spjiSubjectId = subjectMeta.id;

  const topicInput =
    typeof body.topic === "string" ? body.topic.trim().slice(0, 140) : "";

  const difficulty: QuestionDifficulty =
    typeof body.difficulty === "string" &&
    VALID_DIFFICULTIES.has(body.difficulty as QuestionDifficulty)
      ? (body.difficulty as QuestionDifficulty)
      : "BAR_STANDARD";

  const mode: ExamMode =
    typeof body.mode === "string" && VALID_MODES.has(body.mode as ExamMode)
      ? (body.mode as ExamMode)
      : "SC_BAR";

  const rawTimer = Number(body.timerMinutes);
  const timerMinutes =
    Number.isFinite(rawTimer) && rawTimer >= 5 && rawTimer <= 30
      ? Math.round(rawTimer)
      : 12;

  const relatedCodals = searchCodals(
    topicInput || subjectMeta.topicHint,
    spjiSubjectId
  ).slice(0, 3);
  const codalContext = relatedCodals.length
    ? relatedCodals
        .map(
          (c) =>
            `- ${c.codeName} ${c.articleNumber} (${c.title}): ${c.keyTakeaway}`
        )
        .join("\n")
    : "- Ground strictly in the controlling Philippine Code and Rules of Court.";

  const criminalNote =
    spjiSubjectId === "criminal"
      ? "- For Criminal Law, strictly apply the Revised Penal Code as amended by R.A. 10951 and active special penal laws."
      : "";

  const prompt = [
    "You are an official Philippine Supreme Court Bar Examiner drafting a Bar problem modeled strictly on Philippine Bar Examination questions (2020–2026) and UST QuAMTO (Questions Asked More Than Once) recurring doctrines.",
    "",
    `SPJI Subject: ${subjectMeta.title} (${subjectMeta.shortTitle})`,
    `Sub-areas: ${subjectMeta.subAreas.join(", ")}`,
    topicInput
      ? `Requested Topic / Doctrine Focus: ${topicInput}`
      : `Requested Topic / Doctrine Focus: High-yield recurring doctrine in ${subjectMeta.shortTitle}`,
    `Track Mode: ${
      mode === "SC_BAR" ? "SC Bar Examination" : "Law School Recit / Exam"
    }`,
    `Difficulty Guidance: ${difficultyGuidance(difficulty)}`,
    "",
    "Relevant Codal Anchors:",
    codalContext,
    "",
    "STRICT PHILIPPINE LEGAL & ANTI-HALLUCINATION RULES:",
    "- Ground strictly in active Philippine law (1987 Constitution, Civil Code, Family Code, Revised Penal Code, R.A. 11232 RCC, TRAIN/CREATE NIRC, Labor Code, 2019 Amendments to Rules of Civil Procedure, CPRA A.M. No. 22-09-01-SC, and settled SC jurisprudence).",
    "- NEVER invent fake G.R. numbers, fake Supreme Court case citations, or fake Bar years. Cite exact codal articles/sections or settled doctrinal principles.",
    "- Write `factPattern` as a crisp, realistic Philippine factual narrative (4–7 sentences, natural Filipino names/settings, no issue-spoiling labels).",
    "- Write `questionPrompt` as one direct Bar call (e.g., 'Is the RTC correct? Explain.' or 'Will the petition prosper? Rule with reasons.').",
    "- Write `suggestedAnswer` in strict UPLC / ALAC format (Categorical Answer -> Legal Basis -> Application -> Conclusion).",
    "- Provide 1–3 `controllingDoctrines` and 3–5 `materialFacts` extracted from the fact pattern.",
    criminalNote,
    "Return ONLY valid JSON matching the schema.",
  ]
    .filter(Boolean)
    .join("\n");

  try {
    if (!process.env.GEMINI_API_KEY) {
      throw new Error("GEMINI_API_KEY is not configured");
    }

    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: questionResponseSchema,
      },
    });

    const parsed: unknown = JSON.parse(response.text ?? "");
    if (!isValidPayload(parsed)) {
      throw new Error("Generated Bar problem failed schema validation");
    }

    const now = Date.now();
    const question: ExamQuestion = {
      id: `gen-${now}`,
      spjiSubjectId,
      subject: subjectMeta.shortTitle,
      topic: parsed.topic.trim(),
      yearLevel: mode === "SC_BAR" ? "Bar Review" : "Law School",
      mode,
      difficulty,
      cutOffLabel: "SC Bar 2020–2026 · QuAMTO Standard",
      barBasis: parsed.barBasis.trim(),
      factPattern: parsed.factPattern.trim(),
      questionPrompt: parsed.questionPrompt.trim(),
      suggestedAnswer: parsed.suggestedAnswer.trim(),
      controllingDoctrines: parsed.controllingDoctrines.map((d) => ({
        citation: d.citation.trim(),
        summary: d.summary.trim(),
      })),
      materialFacts: parsed.materialFacts
        .map((f) => f.trim())
        .filter(Boolean),
      codalIds: relatedCodals.map((c) => c.id),
      timeLimitSeconds: timerMinutes * 60,
      isGenerated: true,
    };

    return NextResponse.json(question);
  } catch {
    const fallback = buildFallbackQuestion(
      spjiSubjectId,
      topicInput,
      difficulty,
      mode,
      timerMinutes
    );
    return NextResponse.json(fallback);
  }
}
