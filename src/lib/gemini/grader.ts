import { GoogleGenAI, Type } from "@google/genai";
import type { AlacEvaluation, ExamQuestion } from "@/types/exam";
import { getFallbackEvaluation } from "@/lib/exam-utils";
import { SC_BAR_CUTOFF_LABEL } from "@/lib/syllabus/ph-subjects";

export const alacResponseSchema = {
  type: Type.OBJECT,
  properties: {
    total_score: { type: Type.NUMBER },
    categorical_answer: {
      type: Type.OBJECT,
      properties: {
        score: { type: Type.NUMBER },
        status: { type: Type.STRING, enum: ["PASS", "NEEDS_WORK", "MISSING"] },
        feedback: { type: Type.STRING },
      },
      required: ["score", "status", "feedback"],
    },
    legal_basis: {
      type: Type.OBJECT,
      properties: {
        score: { type: Type.NUMBER },
        status: { type: Type.STRING, enum: ["PASS", "NEEDS_WORK", "MISSING"] },
        cited_correctly: { type: Type.ARRAY, items: { type: Type.STRING } },
        missing_or_inaccurate: { type: Type.ARRAY, items: { type: Type.STRING } },
        feedback: { type: Type.STRING },
      },
      required: [
        "score",
        "status",
        "cited_correctly",
        "missing_or_inaccurate",
        "feedback",
      ],
    },
    application: {
      type: Type.OBJECT,
      properties: {
        score: { type: Type.NUMBER },
        status: { type: Type.STRING, enum: ["PASS", "NEEDS_WORK", "MISSING"] },
        spotted_facts: { type: Type.ARRAY, items: { type: Type.STRING } },
        missed_material_facts: { type: Type.ARRAY, items: { type: Type.STRING } },
        feedback: { type: Type.STRING },
      },
      required: [
        "score",
        "status",
        "spotted_facts",
        "missed_material_facts",
        "feedback",
      ],
    },
    conclusion: {
      type: Type.OBJECT,
      properties: {
        score: { type: Type.NUMBER },
        status: { type: Type.STRING, enum: ["PASS", "NEEDS_WORK", "MISSING"] },
        feedback: { type: Type.STRING },
      },
      required: ["score", "status", "feedback"],
    },
    bar_examiner_overall_note: { type: Type.STRING },
    improved_version_preserving_voice: { type: Type.STRING },
  },
  required: [
    "total_score",
    "categorical_answer",
    "legal_basis",
    "application",
    "conclusion",
    "bar_examiner_overall_note",
    "improved_version_preserving_voice",
  ],
};

export async function gradeAnswer(
  answer: string,
  question: ExamQuestion
): Promise<AlacEvaluation> {
  if (!process.env.GEMINI_API_KEY) {
    return getFallbackEvaluation(answer, question.materialFacts);
  }

  const criminalRuleNote =
    question.spjiSubjectId === "criminal"
      ? "Official SC Bar Criminal Law Rule: Do NOT penalize the examinee for omitting numerical penalty period computations in years, months, or days."
      : "";

  const prompt = [
    "You are a strict Philippine Supreme Court Bar Examiner grading an essay answer using the UPLC ALAC rubric (10 points total: Categorical Answer 2, Legal Basis 3, Application 4, Conclusion 1).",
    `Active Cut-Off: ${SC_BAR_CUTOFF_LABEL}.`,
    "Require a direct Categorical Answer first, accurate Legal Basis (exact active Philippine codal provision, Rule of Court, CPRA A.M. No. 22-09-01-SC, or controlling Supreme Court doctrine), tight Fact-to-Law Application, and a brief Conclusion.",
    criminalRuleNote,
    "",
    `Subject: ${question.subject}`,
    `Topic: ${question.topic}`,
    `Fact Pattern: ${question.factPattern}`,
    `Question Call: ${question.questionPrompt}`,
    `Material Facts: ${question.materialFacts.join("; ")}`,
    `Reference Suggested Answer: ${question.suggestedAnswer}`,
    `Examinee Answer: ${answer}`,
    "",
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
        responseSchema: alacResponseSchema,
      },
    });
    return JSON.parse(response.text ?? "") as AlacEvaluation;
  } catch {
    return getFallbackEvaluation(answer, question.materialFacts);
  }
}
