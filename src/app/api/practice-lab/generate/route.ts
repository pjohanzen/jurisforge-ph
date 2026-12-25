import { NextResponse } from "next/server";
import { generateStudyPackWithAi } from "@/lib/ai/study-pack";
import { buildLocalStudyPack, resolveSubjectInput } from "@/lib/ai/study-pack-local";
import { buildDemoUsageSnapshot } from "@/lib/billing/entitlements";
import { studyPackRequestSchema, type StudyPackResponse } from "@/lib/contracts/api";
import { getGeminiEnv, isDemoMode } from "@/lib/env.server";
import { assertSameOrigin, enforceDemoBurstLimit, handleRoute, readJson } from "@/lib/http";
import { requireUser } from "@/lib/http/auth";
import { runMetered } from "@/lib/services/metered";
import { insertStudyPack } from "@/lib/services/study-packs";

export const runtime = "nodejs";
export const maxDuration = 60;

export const POST = handleRoute(async (request: Request) => {
  assertSameOrigin(request);
  const live = isDemoMode() ? null : await requireUser();
  const body = await readJson(request, studyPackRequestSchema);
  const input = { ...resolveSubjectInput(body.subject), coverage: body.coverage, questionCount: body.questionCount };

  if (!live) {
    enforceDemoBurstLimit(request, "study_pack");
    const pack = getGeminiEnv().apiKey
      ? await generateStudyPackWithAi(input)
      : buildLocalStudyPack(input.spjiSubjectId, input.subjectLabel, input.coverage, input.questionCount);
    return NextResponse.json({ pack, usage: buildDemoUsageSnapshot() } satisfies StudyPackResponse);
  }

  const { result, usage } = await runMetered(live, "study_pack", async (admin) => {
    const pack = await generateStudyPackWithAi({ ...input, supabase: live.supabase });
    return { result: await insertStudyPack(admin, live.user.id, pack), charge: true };
  });
  return NextResponse.json({ pack: result, usage } satisfies StudyPackResponse);
});
