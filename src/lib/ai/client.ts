import "server-only";
import { GoogleGenAI, type SchemaUnion } from "@google/genai";
import type { z } from "zod";
import { EnvError, getGeminiEnv } from "@/lib/env.server";

export const DEFAULT_AI_TIMEOUT_MS = 45_000;
const RETRY_DELAY_MS = 400;

export class AiTimeoutError extends Error {
  constructor(message = "AI request timed out.") {
    super(message);
    this.name = "AiTimeoutError";
  }
}

export class AiUnavailableError extends Error {
  constructor(message = "AI service is unavailable.") {
    super(message);
    this.name = "AiUnavailableError";
  }
}

export interface GenerateJsonOptions<T extends z.ZodType> {
  prompt: string;
  systemInstruction?: string;
  schema: SchemaUnion;
  zod: T;
  signal?: AbortSignal;
  timeoutMs?: number;
}

function isAbortError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const err = error as { name?: unknown; code?: unknown };
  return (
    err.name === "AbortError" ||
    err.name === "AiTimeoutError" ||
    err.code === "ABORT_ERR"
  );
}

function isTransientError(error: unknown): boolean {
  if (!error || typeof error !== "object") return true;
  const err = error as {
    status?: unknown;
    statusCode?: unknown;
    code?: unknown;
    message?: unknown;
  };
  const status =
    typeof err.status === "number"
      ? err.status
      : typeof err.statusCode === "number"
      ? err.statusCode
      : undefined;

  if (status !== undefined) {
    if (status === 408 || status === 429 || status >= 500) return true;
    if (status >= 400 && status < 500) return false;
  }

  const msg = typeof err.message === "string" ? err.message.toLowerCase() : "";
  if (
    msg.includes("api key not valid") ||
    msg.includes("invalid_argument") ||
    msg.includes("permission_denied") ||
    msg.includes("unauthenticated")
  ) {
    return false;
  }

  return true;
}

function sleepAbortable(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(signal.reason ?? new AiTimeoutError());
      return;
    }
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(signal.reason ?? new AiTimeoutError());
    };
    signal.addEventListener("abort", onAbort, { once: true });
  });
}

function raceWithAbort<T>(promise: Promise<T>, signal: AbortSignal): Promise<T> {
  if (signal.aborted) {
    return Promise.reject(signal.reason ?? new AiTimeoutError());
  }
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => {
      reject(signal.reason ?? new AiTimeoutError());
    };
    signal.addEventListener("abort", onAbort, { once: true });
    promise.then(
      (value) => {
        signal.removeEventListener("abort", onAbort);
        resolve(value);
      },
      (err) => {
        signal.removeEventListener("abort", onAbort);
        reject(err);
      }
    );
  });
}

/**
 * Single JSON generation wrapper over @google/genai.
 * - Uses model from env (default gemini-3.8-flash).
 * - Omits legacy Gemini 2.x sampling params (temperature/topP/topK) and never sets
 *   thinkingLevel=MINIMAL, which Gemini 3.8 Flash rejects.
 * - Enforces a 45s timeout, retries once on transient failure, and validates with Zod.
 */
export async function generateJson<T extends z.ZodType>(
  options: GenerateJsonOptions<T>
): Promise<z.output<T>> {
  const { apiKey, model } = getGeminiEnv();
  if (!apiKey) {
    throw new EnvError("Missing GEMINI_API_KEY.", ["GEMINI_API_KEY"]);
  }

  const timeoutMs = options.timeoutMs ?? DEFAULT_AI_TIMEOUT_MS;
  const controller = new AbortController();
  let timedOut = false;

  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort(new AiTimeoutError());
  }, timeoutMs);

  const onCallerAbort = () => {
    controller.abort(options.signal?.reason ?? new AiTimeoutError("Request aborted."));
  };

  if (options.signal) {
    if (options.signal.aborted) {
      clearTimeout(timer);
      throw new AiTimeoutError("Request aborted.");
    }
    options.signal.addEventListener("abort", onCallerAbort, { once: true });
  }

  const ai = new GoogleGenAI({ apiKey });

  try {
    let lastError: unknown;

    for (let attempt = 0; attempt < 2; attempt++) {
      if (controller.signal.aborted) {
        throw timedOut ? new AiTimeoutError() : new AiTimeoutError("Request aborted.");
      }

      try {
        const response = await raceWithAbort(
          ai.models.generateContent({
            model,
            contents: options.prompt,
            config: {
              ...(options.systemInstruction
                ? { systemInstruction: options.systemInstruction }
                : {}),
              responseMimeType: "application/json",
              responseSchema: options.schema,
              abortSignal: controller.signal,
            },
          }),
          controller.signal
        );

        const rawText = response.text?.trim();
        if (!rawText) {
          throw new AiUnavailableError("Empty response from AI model.");
        }

        let json: unknown;
        try {
          json = JSON.parse(rawText);
        } catch {
          throw new AiUnavailableError("AI model returned invalid JSON.");
        }

        const validated = options.zod.safeParse(json);
        if (!validated.success) {
          throw new AiUnavailableError("AI model response failed validation.");
        }

        return validated.data;
      } catch (err) {
        lastError = err;

        if (timedOut || err instanceof AiTimeoutError || isAbortError(err)) {
          throw new AiTimeoutError();
        }

        const canRetry =
          attempt === 0 && !controller.signal.aborted && isTransientError(err);
        if (!canRetry) {
          break;
        }

        await sleepAbortable(RETRY_DELAY_MS, controller.signal);
      }
    }

    if (timedOut || lastError instanceof AiTimeoutError || isAbortError(lastError)) {
      throw new AiTimeoutError();
    }
    throw new AiUnavailableError();
  } finally {
    clearTimeout(timer);
    options.signal?.removeEventListener("abort", onCallerAbort);
  }
}

/**
 * Generates a 768-dimensional embedding vector for retrieval, returning null on failure
 * or missing key so callers can degrade to keyword overlap cleanly.
 */
export async function embedText(
  text: string,
  signal?: AbortSignal
): Promise<number[] | null> {
  const { apiKey, embeddingModel } = getGeminiEnv();
  if (!apiKey) return null;

  const trimmed = text.trim().slice(0, 4_000);
  if (!trimmed) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8_000);
  const onAbort = () => controller.abort();
  signal?.addEventListener("abort", onAbort, { once: true });

  try {
    const ai = new GoogleGenAI({ apiKey });
    const response = await raceWithAbort(
      ai.models.embedContent({
        model: embeddingModel,
        contents: trimmed,
        config: {
          outputDimensionality: 768,
        },
      }),
      controller.signal
    );

    const values = response.embeddings?.[0]?.values;
    if (!Array.isArray(values) || values.length === 0) return null;
    return values;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", onAbort);
  }
}
