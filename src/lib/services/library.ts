import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { LibraryResponse } from "@/lib/contracts/api";
import type { ExamQuestion } from "@/lib/types/domain";
import { listEssaysForUser } from "./essays";
import {
  findBundledQuestionById,
  listUserGeneratedQuestions,
} from "./questions";
import { listSessionsForUser } from "./sessions";
import { listStudyPacksForUser } from "./study-packs";

export async function getUserLibrary(
  supabase: SupabaseClient,
  userId: string
): Promise<LibraryResponse> {
  const [essayData, packs, sessions, generatedQuestions] = await Promise.all([
    listEssaysForUser(supabase, userId),
    listStudyPacksForUser(supabase, userId),
    listSessionsForUser(supabase, userId),
    listUserGeneratedQuestions(supabase, userId),
  ]);

  const extraById = new Map<string, ExamQuestion>();

  for (const q of generatedQuestions) {
    if (!findBundledQuestionById(q.id)) {
      extraById.set(q.id, q);
    }
  }

  for (const snapshot of essayData.questionSnapshots) {
    if (!findBundledQuestionById(snapshot.id) && !extraById.has(snapshot.id)) {
      extraById.set(snapshot.id, snapshot);
    }
  }

  return {
    attempts: essayData.attempts,
    questions: Array.from(extraById.values()),
    packs,
    sessions,
  };
}
