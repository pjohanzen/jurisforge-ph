import { NextResponse } from "next/server";
import { gradeAnswer } from "@/lib/gemini/grader";
import { getQuestion } from "@/lib/syllabus/ph-subjects";
import type { ExamQuestion } from "@/types/exam";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const providedQuestion = body.question as ExamQuestion | undefined;
    const question =
      providedQuestion &&
      typeof providedQuestion.factPattern === "string" &&
      typeof providedQuestion.questionPrompt === "string"
        ? providedQuestion
        : getQuestion(String(body.questionId ?? "civil-001"));

    const evaluation = await gradeAnswer(String(body.answer ?? ""), question);
    return NextResponse.json(evaluation);
  } catch {
    return NextResponse.json(
      { error: "Unable to grade answer" },
      { status: 400 }
    );
  }
}
