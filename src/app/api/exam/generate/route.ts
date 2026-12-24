import { NextResponse } from "next/server";
import { generateQuestionWithAi, pickDemoBankQuestion } from "@/lib/ai/generate-question";
import { buildDemoUsageSnapshot } from "@/lib/billing/entitlements";
import { generateQuestionRequestSchema, type GenerateQuestionResponse } from "@/lib/contracts/api";
import { getGeminiEnv, isDemoMode } from "@/lib/env.server";
import { assertSameOrigin, enforceDemoBurstLimit, handleRoute, readJson } from "@/lib/http";
import { requireUser } from "@/lib/http/auth";
import { runMetered } from "@/lib/services/metered";
import { insertGeneratedQuestion } from "@/lib/services/questions";

export const runtime = "nodejs";
export const maxDuration = 60;

export const POST = handleRoute(async (request: Request) => {
  assertSameOrigin(request);
  const live = isDemoMode() ? null : await requireUser();
  const body = await readJson(request, generateQuestionRequestSchema);

  if (!live) {
    enforceDemoBurstLimit(request, "question");
    const question = getGeminiEnv().apiKey
      ? await generateQuestionWithAi(body)
      : pickDemoBankQuestion(body.spjiSubjectId);
    return NextResponse.json({ question, usage: buildDemoUsageSnapshot() } satisfies GenerateQuestionResponse);
  }

  const { result, usage } = await runMetered(live, "question", async (admin) => {
    const question = await generateQuestionWithAi({ ...body, supabase: live.supabase });
    return { result: await insertGeneratedQuestion(admin, live.user.id, question), charge: true };
  });
  return NextResponse.json({ question: result, usage } satisfies GenerateQuestionResponse);
});
