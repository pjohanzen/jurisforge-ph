import "server-only";
import type { SchemaUnion } from "@google/genai";
import type { z } from "zod";
import {
  buildCitationRetryInstruction,
  collectStrings,
  findDisallowedCitationsInStrings,
} from "./citation-guard";
import { DEFAULT_AI_TIMEOUT_MS, generateJson } from "./client";

/** Routes run with maxDuration = 60. This leaves time to save the result after the model answers. */
const TOTAL_BUDGET_MS = 50_000;
const MIN_RETRY_MS = 10_000;

export const startAiBudget = () => Date.now() + TOTAL_BUDGET_MS;

/** Untrusted text must not be able to close its own <<<...>>> block. */
export const untrusted = (text: string) =>
  text.replace(/<{3,}|>{3,}/g, (run) => run.split("").join(" "));

/** The rule every generating prompt shares. The citation guard enforces it afterwards. */
export const AUTHORITY_RULE =
  "AUTHORITIES: Never invent or recall from memory a case name, G.R. No., A.M. No., A.C. No. or B.M. No. Name a case or docket number only if it appears verbatim in the material given to you here. Otherwise cite the exact codal article, statute, Rules of Court section or the settled name of the doctrine.";

/**
 * Generates JSON, then asks once more if the draft cites an authority outside `allowed`.
 * The caller must still strip whatever is left. A failed or late second attempt never discards a
 * usable first draft.
 */
export async function generateGuardedJson<T extends z.ZodType>(options: {
  buildPrompt: (retryNote?: string) => string;
  systemInstruction: string;
  schema: SchemaUnion;
  zod: T;
  allowed: Set<string>;
  deadline: number;
  signal?: AbortSignal;
}): Promise<z.output<T>> {
  const { buildPrompt, systemInstruction, schema, zod, allowed, deadline, signal } = options;
  const run = (prompt: string) =>
    generateJson({
      prompt,
      systemInstruction,
      schema,
      zod,
      signal,
      timeoutMs: Math.max(1_000, Math.min(DEFAULT_AI_TIMEOUT_MS, deadline - Date.now())),
    });

  const first = await run(buildPrompt());
  const offending = findDisallowedCitationsInStrings(collectStrings(first), allowed);
  if (offending.length === 0 || deadline - Date.now() < MIN_RETRY_MS) return first;

  try {
    return await run(buildPrompt(buildCitationRetryInstruction(offending)));
  } catch {
    return first;
  }
}
