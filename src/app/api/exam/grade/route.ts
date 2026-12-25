import { NextResponse } from "next/server";
import type { z } from "zod";
import { buildBlankEvaluation, gradeEssayWithAi } from "@/lib/ai/grade";
import { buildDemoUsageSnapshot } from "@/lib/billing/entitlements";
import { gradeRequestSchema, type GradeResponse } from "@/lib/contracts/api";
import { getGeminiEnv, isDemoMode } from "@/lib/env.server";
import { getFallbackEvaluation } from "@/lib/exam-utils";
import { AppHttpError, assertSameOrigin, enforceDemoBurstLimit, handleRoute, readJson } from "@/lib/http";
import { requireUser, type LiveContext } from "@/lib/http/auth";
import { getEssayByIdAdmin, insertEssay, ownsRow } from "@/lib/services/essays";
import { runMetered, usageFor } from "@/lib/services/metered";
import { getQuestionForUser, getQuestionFromDisk } from "@/lib/services/questions";
import { enforceWriteLimit } from "@/lib/services/usage";
import { createAdminSupabase } from "@/lib/supabase/admin";
import { SC_BAR_CUTOFF_LABEL } from "@/lib/syllabus/ph-subjects";
import type { AlacEvaluation, ExamQuestion } from "@/lib/types/domain";

export const runtime = "nodejs";
export const maxDuration = 60;

type Body = z.output<typeof gradeRequestSchema>;

/** Only for questions we cannot look up. Always Practice Lab, whatever the client says. */
function toPracticeQuestion(body: Body): ExamQuestion | null {
  const q = body.question;
  if (!q || q.id !== body.questionId) return null;
  return {
    ...q,
    topic: q.topic || q.subject,
    yearLevel: body.mode === "SC_BAR" ? "Bar Review" : "Law School",
    mode: body.mode,
    difficulty: "BAR_STANDARD",
    cutOffLabel: SC_BAR_CUTOFF_LABEL,
    sourceType: "PRACTICE_LAB",
    sourceLabel: "Practice Lab question",
    controllingDoctrines: [],
    timeLimitSeconds: 720,
  };
}

function findQuestion(known: ExamQuestion | null, body: Body) {
  const question = known ?? toPracticeQuestion(body);
  if (!question) throw new AppHttpError("not_found", "We couldn't find that question.");
  return { question, isClientProvidedQuestion: !known };
}

async function gradeDemo(request: Request, body: Body): Promise<GradeResponse> {
  const { question, isClientProvidedQuestion } = findQuestion(getQuestionFromDisk(body.questionId), body);
  let evaluation: AlacEvaluation;
  if (!body.answer.trim()) {
    evaluation = buildBlankEvaluation(question);
  } else {
    enforceDemoBurstLimit(request, "grade");
    evaluation = getGeminiEnv().apiKey
      ? await gradeEssayWithAi({ answer: body.answer, question, isClientProvidedQuestion })
      : getFallbackEvaluation(body.answer, question.materialFacts, question.factPattern);
  }
  return {
    attempt: {
      id: body.attemptId,
      questionId: question.id,
      answer: body.answer,
      scratchpad: body.scratchpad,
      highlights: body.highlights,
      timeSpentSeconds: body.timeSpentSeconds,
      evaluation,
      parentAttemptId: body.parentAttemptId ?? undefined,
      bookmarked: false,
      mode: body.mode,
      sprintId: body.sessionId ?? undefined,
      createdAt: new Date().toISOString(),
    },
    usage: buildDemoUsageSnapshot(),
  };
}

async function gradeLive(live: LiveContext, body: Body): Promise<GradeResponse> {
  const { user, supabase } = live;
  const admin = createAdminSupabase();

  const existing = await getEssayByIdAdmin(admin, body.attemptId);
  if (existing) {
    if (existing.userId !== user.id) throw new AppHttpError("conflict");
    return { attempt: existing.attempt, usage: await usageFor(live) };
  }

  const [known, ownsParent, ownsSession] = await Promise.all([
    getQuestionForUser(supabase, body.questionId),
    ownsRow(supabase, "essay_submissions", user.id, body.parentAttemptId),
    ownsRow(supabase, "exam_sessions", user.id, body.sessionId),
  ]);
  const { question, isClientProvidedQuestion } = findQuestion(known, body);

  const save = (evaluation: AlacEvaluation) =>
    insertEssay(admin, {
      attemptId: body.attemptId,
      userId: user.id,
      question,
      answer: body.answer,
      scratchpad: body.scratchpad,
      highlights: body.highlights,
      evaluation,
      mode: body.mode,
      timeSpentSeconds: body.timeSpentSeconds,
      parentAttemptId: ownsParent ? body.parentAttemptId : null,
      sessionId: ownsSession ? body.sessionId : null,
    });

  if (!body.answer.trim()) {
    await enforceWriteLimit(admin, user.id, "blank_essay");
    const { attempt } = await save(buildBlankEvaluation(question));
    return { attempt, usage: await usageFor(live) };
  }

  const { result, usage } = await runMetered(live, "grade", async () => {
    const evaluation = await gradeEssayWithAi({
      answer: body.answer,
      question,
      isClientProvidedQuestion,
      supabase,
    });
    // Two identical requests can race here. Only the one that stored the row is charged.
    const { attempt, created } = await save(evaluation);
    return { result: attempt, charge: created };
  });
  return { attempt: result, usage };
}

export const POST = handleRoute(async (request: Request) => {
  assertSameOrigin(request);
  const live = isDemoMode() ? null : await requireUser();
  const body = await readJson(request, gradeRequestSchema);
  return NextResponse.json(live ? await gradeLive(live, body) : await gradeDemo(request, body));
});
