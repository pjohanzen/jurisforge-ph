import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { LibraryResponse } from "@/lib/contracts/api";
import type { ExamQuestion } from "@/lib/types/domain";
import { listEssaysForUser } from "./essays";
import { encodeCursor, type LibraryCursor } from "./paging";
import {
  findBundledQuestionById,
  listUserGeneratedQuestions,
} from "./questions";
import { listSessionsForUser } from "./sessions";
import { listStudyPacksForUser } from "./study-packs";

const LEGACY_PRACTICE_QUESTION_ID = /^plq-\d+$/;

/** The first page when `cursor` is null, otherwise the older rows that follow it. */
export async function getUserLibrary(
  supabase: SupabaseClient,
  userId: string,
  cursor: LibraryCursor | null = null
): Promise<LibraryResponse> {
  const first = cursor === null;
  const [essays, sessions, packs, generatedQuestions] = await Promise.all([
    first || cursor.essays
      ? listEssaysForUser(supabase, userId, cursor?.essays)
      : {
          attempts: [],
          questionSnapshots: [],
          questionSnapshotsByAttempt: {} as Record<string, ExamQuestion>,
          next: null,
        },
    first || cursor.sessions
      ? listSessionsForUser(supabase, userId, cursor?.sessions)
      : { sessions: [], next: null },
    first ? listStudyPacksForUser(supabase, userId) : [],
    first ? listUserGeneratedQuestions(supabase, userId) : [],
  ]);

  const extraById = new Map<string, ExamQuestion>();
  for (const question of generatedQuestions) {
    if (!findBundledQuestionById(question.id) && !extraById.has(question.id)) {
      extraById.set(question.id, question);
    }
  }
  // Old AI packs shared "plq-1", "plq-2" across packs. Give every legacy attempt its own id so
  // Review opens the right facts, even when colliding rows land on different cursor pages.
  for (const attempt of essays.attempts) {
    const snapshot = essays.questionSnapshotsByAttempt[attempt.id];
    if (!snapshot) continue;
    if (LEGACY_PRACTICE_QUESTION_ID.test(attempt.questionId)) {
      const uniqueId = `${attempt.questionId}--${attempt.id}`;
      attempt.questionId = uniqueId;
      extraById.set(uniqueId, { ...snapshot, id: uniqueId });
    } else if (!findBundledQuestionById(snapshot.id) && !extraById.has(snapshot.id)) {
      extraById.set(snapshot.id, snapshot);
    }
  }

  return {
    attempts: essays.attempts,
    questions: Array.from(extraById.values()),
    packs,
    sessions: sessions.sessions,
    nextCursor: encodeCursor({ essays: essays.next, sessions: sessions.next }),
  };
}
