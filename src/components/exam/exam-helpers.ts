import type React from "react";
import type { GradeRequest } from "@/lib/contracts/api";
import type { ExamQuestion } from "@/lib/types/domain";

export interface AlacChecklistItem {
  label: string;
  done: boolean;
}

export function countWords(text: string): number {
  const trimmed = text.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

export function computeAlacChecklist(answer: string): AlacChecklistItem[] {
  const trimmed = answer.trim();
  const words = countWords(trimmed);
  return [
    {
      label: "A · Categorical Answer",
      done: /^(yes|no|it depends|partially|generally)\b/i.test(trimmed),
    },
    {
      label: "L · Philippine Legal Basis",
      done: /(article|art\.|section|sec\.|constitution|civil code|revised penal code|labor code|rules of court|cpra|doctrine)/i.test(
        trimmed
      ),
    },
    {
      label: "A · Fact Application",
      done: words >= 45,
    },
    {
      label: "C · Crisp Conclusion",
      done: /(therefore|thus|hence|accordingly|in conclusion|consequently)/i.test(
        trimmed
      ),
    },
  ];
}

/**
 * Safely writes plain text into a contentEditable element without ever
 * interpreting the string as HTML.
 */
export function writeEditorPlainText(el: HTMLElement | null, text: string): void {
  if (!el) return;
  el.textContent = text;
}

/**
 * Reads plain text from a contentEditable element cleanly across real browsers
 * (where `innerText` preserves Enter newlines) and jsdom (where `innerText` may
 * be undefined).
 */
export function readEditorPlainText(el: HTMLElement): string {
  const raw =
    typeof el.innerText === "string" && el.innerText.length > 0
      ? el.innerText
      : (el.textContent ?? "");
  return raw === "\n" ? "" : raw;
}

/**
 * Intercepts paste into a contentEditable essay editor and inserts plain text
 * only, preventing HTML/script/style markup from ever entering the editor.
 */
export function handlePlainTextPaste(
  event: React.ClipboardEvent<HTMLElement>,
  editor: HTMLElement | null
): string | null {
  event.preventDefault();
  const plainText = event.clipboardData?.getData("text/plain") ?? "";
  if (!editor) return null;

  const selection = window.getSelection();
  if (
    selection &&
    selection.rangeCount > 0 &&
    editor.contains(selection.anchorNode)
  ) {
    const range = selection.getRangeAt(0);
    range.deleteContents();
    const textNode = document.createTextNode(plainText);
    range.insertNode(textNode);
    range.setStartAfter(textNode);
    range.collapse(true);
    selection.removeAllRanges();
    selection.addRange(range);
  } else {
    editor.textContent = `${readEditorPlainText(editor)}${plainText}`;
  }

  return readEditorPlainText(editor);
}

/**
 * Formats an ISO reset timestamp for quota/rate-limit notices in Asia/Manila time.
 */
export function formatResetTime(resetAt?: string): string | null {
  if (!resetAt) return null;
  const date = new Date(resetAt);
  if (Number.isNaN(date.getTime())) return null;
  try {
    return `${date.toLocaleString("en-PH", {
      timeZone: "Asia/Manila",
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    })} Manila time`;
  } catch {
    return date.toISOString();
  }
}

/** A date as the student in the Philippines saw it, whatever time zone the device is set to. */
export function formatManilaDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-PH", { timeZone: "Asia/Manila" });
}

/**
 * Builds the `question` payload accepted by `POST /api/exam/grade`.
 * Only PRACTICE_LAB questions may be supplied in the request body; SC_BAR and
 * QUAMTO questions are resolved by the server from the corpus/DB.
 */
export function buildClientQuestionPayload(
  question: ExamQuestion
): GradeRequest["question"] {
  if (question.sourceType !== "PRACTICE_LAB") return undefined;
  return {
    id: question.id,
    spjiSubjectId: question.spjiSubjectId,
    subject: question.subject,
    topic: question.topic,
    factPattern: question.factPattern,
    questionPrompt: question.questionPrompt,
    suggestedAnswer: question.suggestedAnswer,
    materialFacts: question.materialFacts,
  };
}

export function buildFullQuestionText(
  question: Pick<ExamQuestion, "factPattern" | "questionPrompt">
): string {
  const fact = question.factPattern.trim();
  const prompt = question.questionPrompt.trim();
  if (!prompt) return fact;
  if (!fact) return prompt;
  return `${fact} ${prompt}`;
}
