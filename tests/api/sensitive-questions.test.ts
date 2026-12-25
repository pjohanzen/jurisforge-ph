// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { GET as getQuestionRoute } from "@/app/api/questions/[id]/route";
import { questionListQuerySchema } from "@/lib/contracts/api";
import { getCorpusQuestion } from "@/lib/corpus/load";
import { retrieveGroundingContext } from "@/lib/ai/retrieval";
import { listQuestionsFromDisk } from "@/lib/services/questions";
import { buildSessionQuestions } from "@/lib/services/sessions";
import type { ExamQuestion } from "@/lib/types/domain";

const SENSITIVE_ID = "sc-2024-criminal-20";

afterEach(() => {
  vi.unstubAllEnvs();
});

function stubMode(mode: "note" | "hide") {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
  vi.stubEnv("NEXT_PUBLIC_SENSITIVE_QUESTIONS", mode);
}

function params(id: string) {
  return { params: Promise.resolve({ id }) };
}

describe("sensitive question hiding", () => {
  it("shows the flagged question in list results in note mode and removes it in hide mode", () => {
    const query = questionListQuerySchema.parse({
      source: "SC_BAR",
      subject: "criminal",
      year: 2024,
      limit: 50,
    });

    stubMode("note");
    const noteResult = listQuestionsFromDisk(query);
    expect(noteResult.questions.some((q) => q.id === SENSITIVE_ID)).toBe(true);

    stubMode("hide");
    const hideResult = listQuestionsFromDisk(query);
    expect(hideResult.questions.some((q) => q.id === SENSITIVE_ID)).toBe(false);
    expect(hideResult.total).toBe(noteResult.total - 1);
  });

  it("returns 200 for GET /api/questions/[id] in note mode and 404 in hide mode", async () => {
    stubMode("note");
    const noteRes = await getQuestionRoute(
      new Request(`http://localhost/api/questions/${SENSITIVE_ID}`, { method: "GET" }),
      params(SENSITIVE_ID)
    );
    expect(noteRes.status).toBe(200);
    expect((await noteRes.json()).question.id).toBe(SENSITIVE_ID);

    stubMode("hide");
    const hideRes = await getQuestionRoute(
      new Request(`http://localhost/api/questions/${SENSITIVE_ID}`, { method: "GET" }),
      params(SENSITIVE_ID)
    );
    expect(hideRes.status).toBe(404);
    expect((await hideRes.json()).error.code).toBe("not_found");
  });

  it("excludes the flagged question from Sprint and Mini Mock pickers in hide mode", () => {
    const sensitive = getCorpusQuestion(SENSITIVE_ID) as ExamQuestion;
    expect(sensitive).toBeDefined();

    stubMode("hide");
    for (const kind of ["SPRINT_3", "MOCK_BAR_6"] as const) {
      const picked = buildSessionQuestions({
        kind,
        focusSubjectId: kind === "SPRINT_3" ? "criminal" : undefined,
        scBarPool: [sensitive],
        answeredIds: new Set(),
      });
      expect(picked.questions.some((q) => q.id === SENSITIVE_ID)).toBe(false);
    }

    stubMode("note");
    for (const kind of ["SPRINT_3", "MOCK_BAR_6"] as const) {
      const picked = buildSessionQuestions({
        kind,
        focusSubjectId: kind === "SPRINT_3" ? "criminal" : undefined,
        scBarPool: [sensitive],
        answeredIds: new Set(),
      });
      expect(picked.questions.some((q) => q.id === SENSITIVE_ID)).toBe(true);
    }
  });

  it("filters the flagged question out of AI retrieval context in hide mode", async () => {
    const queryText = "AAA 17 years old Carson sexually abused complaint-affidavit";
    stubMode("note");
    const noteContext = await retrieveGroundingContext({
      spjiSubjectId: "criminal",
      queryText,
      maxExemplars: 4,
      maxCodals: 1,
    });
    expect(noteContext.exemplars.some((e) => e.id === SENSITIVE_ID)).toBe(true);

    stubMode("hide");
    const hideContext = await retrieveGroundingContext({
      spjiSubjectId: "criminal",
      queryText,
      maxExemplars: 4,
      maxCodals: 1,
    });
    expect(hideContext.exemplars.some((e) => e.id === SENSITIVE_ID)).toBe(false);
    expect(hideContext.promptBlock).not.toContain("Carson");
  });
});
