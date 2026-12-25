export type SensitiveMode = "note" | "hide";

export interface SensitiveQuestionFlag {
  /** Short plain description used in the content note. */
  theme: string;
}

/** Questions whose facts need a content note or hiding before a Play Store release. */
export const SENSITIVE_QUESTIONS: Readonly<Record<string, SensitiveQuestionFlag>> = {
  "sc-2024-criminal-20": { theme: "sexual abuse of a minor" },
};

export function isSensitiveQuestion(id: string): boolean {
  return Object.prototype.hasOwnProperty.call(SENSITIVE_QUESTIONS, id);
}

/** "note" (default) shows a quiet content line; "hide" removes flagged questions from browsing. */
export function sensitiveMode(): SensitiveMode {
  return process.env.NEXT_PUBLIC_SENSITIVE_QUESTIONS?.trim().toLowerCase() === "hide"
    ? "hide"
    : "note";
}

export function isHiddenSensitiveQuestion(id: string): boolean {
  return sensitiveMode() === "hide" && isSensitiveQuestion(id);
}

/** One quiet line for a flagged question, or null when unflagged or hidden. */
export function sensitiveContentNote(id: string): string | null {
  if (sensitiveMode() !== "note") return null;
  const flag = SENSITIVE_QUESTIONS[id];
  if (!flag) return null;
  return `Content note: this question involves the ${flag.theme}.`;
}

/** Drops hidden sensitive questions from any list while leaving saved work untouched. */
export function filterVisibleQuestions<T extends { id: string }>(items: readonly T[]): T[] {
  return items.filter((item) => !isHiddenSensitiveQuestion(item.id));
}
