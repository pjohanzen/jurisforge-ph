import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { AppHttpError } from "@/lib/http/errors";
import type {
  SpjiSubjectId,
  StudyPack,
  StudyPackDoctrine,
  StudyPackFlashcard,
  StudyPackProgress,
  StudyPackQuestion,
} from "@/lib/types/domain";

interface StudyPackRow {
  id: string;
  user_id: string;
  subject: string;
  spji_subject_id: SpjiSubjectId;
  coverage: string;
  content: unknown;
  progress: unknown;
  source: string;
  created_at: string;
  updated_at: string;
}

interface StudyPackContentJson {
  doctrines?: StudyPackDoctrine[];
  flashcards?: StudyPackFlashcard[];
  practiceQuestions?: StudyPackQuestion[];
}

const STUDY_PACK_COLUMNS =
  "id, user_id, subject, spji_subject_id, coverage, content, progress, source, created_at, updated_at";

const DEFAULT_PROGRESS: StudyPackProgress = {
  masteredDoctrineIds: [],
  flashcardRatings: {},
  completedQuestionIds: [],
};

export function mapStudyPackRow(row: StudyPackRow): StudyPack {
  const content = (row.content ?? {}) as StudyPackContentJson;
  const progress =
    row.progress && typeof row.progress === "object"
      ? (row.progress as StudyPackProgress)
      : DEFAULT_PROGRESS;

  return {
    id: row.id,
    createdAt: row.created_at,
    subject: row.subject,
    spjiSubjectId: row.spji_subject_id,
    coverage: row.coverage,
    doctrines: Array.isArray(content.doctrines) ? content.doctrines : [],
    flashcards: Array.isArray(content.flashcards) ? content.flashcards : [],
    practiceQuestions: Array.isArray(content.practiceQuestions)
      ? content.practiceQuestions
      : [],
    source: row.source === "local_demo" ? "local_demo" : "ai",
    progress: {
      masteredDoctrineIds: Array.isArray(progress.masteredDoctrineIds)
        ? progress.masteredDoctrineIds
        : [],
      flashcardRatings:
        progress.flashcardRatings && typeof progress.flashcardRatings === "object"
          ? progress.flashcardRatings
          : {},
      completedQuestionIds: Array.isArray(progress.completedQuestionIds)
        ? progress.completedQuestionIds
        : [],
    },
  };
}

export async function insertStudyPack(
  adminSupabase: SupabaseClient,
  userId: string,
  pack: StudyPack
): Promise<StudyPack> {
  const { data, error } = await adminSupabase
    .from("study_packs")
    .insert({
      id: pack.id,
      user_id: userId,
      subject: pack.subject,
      spji_subject_id: pack.spjiSubjectId,
      coverage: pack.coverage,
      content: {
        doctrines: pack.doctrines,
        flashcards: pack.flashcards,
        practiceQuestions: pack.practiceQuestions,
      },
      progress: pack.progress ?? DEFAULT_PROGRESS,
      source: pack.source ?? "ai",
    })
    .select(STUDY_PACK_COLUMNS)
    .single();

  if (error || !data) {
    throw new AppHttpError("internal", "Could not save your study pack.");
  }

  return mapStudyPackRow(data as StudyPackRow);
}

export async function listStudyPacksForUser(
  supabase: SupabaseClient,
  userId: string
): Promise<StudyPack[]> {
  const { data, error } = await supabase
    .from("study_packs")
    .select(STUDY_PACK_COLUMNS)
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (error) {
    throw new AppHttpError("internal", "Could not load your study packs.");
  }

  return ((data ?? []) as StudyPackRow[]).map(mapStudyPackRow);
}

export async function updateStudyPackProgress(
  supabase: SupabaseClient,
  userId: string,
  packId: string,
  progress: StudyPackProgress
): Promise<boolean> {
  const { data, error } = await supabase
    .from("study_packs")
    .update({ progress, updated_at: new Date().toISOString() })
    .eq("id", packId)
    .eq("user_id", userId)
    .select("id")
    .maybeSingle();

  if (error) {
    throw new AppHttpError("internal", "Could not update study pack progress.");
  }

  return Boolean(data);
}

export async function deleteStudyPack(
  supabase: SupabaseClient,
  userId: string,
  packId: string
): Promise<boolean> {
  const { data, error } = await supabase
    .from("study_packs")
    .delete()
    .eq("id", packId)
    .eq("user_id", userId)
    .select("id")
    .maybeSingle();

  if (error) {
    throw new AppHttpError("internal", "Could not delete the study pack.");
  }

  return Boolean(data);
}
