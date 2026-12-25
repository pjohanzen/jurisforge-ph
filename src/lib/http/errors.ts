import "server-only";
import { NextResponse } from "next/server";
import {
  API_ERROR_STATUS,
  type ApiErrorBody,
  type ApiErrorCode,
} from "@/lib/contracts/api";

export type ApiErrorExtra = Partial<
  Omit<ApiErrorBody["error"], "code" | "message">
>;

const DEFAULT_MESSAGES: Record<ApiErrorCode, string> = {
  invalid_request: "Please check your request and try again.",
  unauthenticated: "Sign in to continue.",
  forbidden: "This request is not allowed.",
  not_found: "The requested item could not be found.",
  conflict: "This request conflicts with an existing record.",
  payload_too_large: "The request body is too large.",
  quota_exceeded:
    "You have reached your daily limit for this feature. Your work is saved; try again after the reset time.",
  rate_limited:
    "Too many requests in a short time. Wait a moment and try again.",
  internal: "Something went wrong on our side. Please try again.",
  ai_unavailable:
    "The AI service is temporarily unavailable. Your work is saved; try again shortly.",
  not_configured:
    "This feature is not configured on this server yet. Contact the site administrator.",
  ai_timeout:
    "The AI service took too long to respond. Your work is saved; try again.",
};

const DEFAULT_RETRYABLE: Record<ApiErrorCode, boolean> = {
  invalid_request: false,
  unauthenticated: false,
  forbidden: false,
  not_found: false,
  conflict: false,
  payload_too_large: false,
  quota_exceeded: false,
  rate_limited: true,
  internal: true,
  ai_unavailable: true,
  not_configured: false,
  ai_timeout: true,
};

export class AppHttpError extends Error {
  readonly code: ApiErrorCode;
  readonly status: number;
  readonly retryable: boolean;
  readonly extra?: Omit<ApiErrorExtra, "retryable">;

  constructor(
    code: ApiErrorCode,
    message?: string,
    extra?: ApiErrorExtra & { statusOverride?: number }
  ) {
    const resolvedMessage = message ?? DEFAULT_MESSAGES[code];
    super(resolvedMessage);
    this.name = "AppHttpError";
    this.code = code;
    this.status = extra?.statusOverride ?? API_ERROR_STATUS[code];
    this.retryable = extra?.retryable ?? DEFAULT_RETRYABLE[code];
    if (extra) {
      const { retryable: _r, statusOverride: _s, ...rest } = extra;
      this.extra = Object.keys(rest).length > 0 ? rest : undefined;
    }
  }
}

export function apiError(
  code: ApiErrorCode,
  message?: string,
  extra?: ApiErrorExtra & { statusOverride?: number }
): NextResponse<ApiErrorBody> {
  const status = extra?.statusOverride ?? API_ERROR_STATUS[code];
  const retryable = extra?.retryable ?? DEFAULT_RETRYABLE[code];
  const body: ApiErrorBody = {
    error: {
      code,
      message: message ?? DEFAULT_MESSAGES[code],
      retryable,
      ...(extra?.resetAt !== undefined ? { resetAt: extra.resetAt } : {}),
      ...(extra?.kind !== undefined ? { kind: extra.kind } : {}),
      ...(extra?.used !== undefined ? { used: extra.used } : {}),
      ...(extra?.limit !== undefined ? { limit: extra.limit } : {}),
      ...(extra?.fieldErrors !== undefined
        ? { fieldErrors: extra.fieldErrors }
        : {}),
    },
  };

  const headers = new Headers();
  if (extra?.resetAt) {
    const deltaSeconds = Math.max(
      1,
      Math.ceil((new Date(extra.resetAt).getTime() - Date.now()) / 1000)
    );
    if (Number.isFinite(deltaSeconds)) {
      headers.set("Retry-After", String(deltaSeconds));
    }
  }

  return NextResponse.json(body, { status, headers });
}

function redactForLog(value: string): string {
  return value
    .replace(/sk_(?:test|live)_[A-Za-z0-9]+/g, "[REDACTED_KEY]")
    .replace(/AIza[A-Za-z0-9_-]{10,}/g, "[REDACTED_KEY]")
    .replace(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g, "[REDACTED_JWT]")
    .slice(0, 200);
}

export function handleRoute<Args extends unknown[]>(
  fn: (...args: Args) => Promise<Response>
): (...args: Args) => Promise<Response> {
  return async (...args: Args): Promise<Response> => {
    try {
      return await fn(...args);
    } catch (error) {
      if (error instanceof AppHttpError) {
        return apiError(error.code, error.message, {
          ...error.extra,
          retryable: error.retryable,
          statusOverride: error.status,
        });
      }

      if (error instanceof Error && error.name === "EnvError") {
        return apiError("not_configured");
      }

      if (error instanceof Error && error.name === "AiTimeoutError") {
        return apiError("ai_timeout");
      }

      if (error instanceof Error && error.name === "AiUnavailableError") {
        return apiError("ai_unavailable");
      }

      if (error instanceof SyntaxError) {
        return apiError(
          "invalid_request",
          "The request body is not valid JSON."
        );
      }

      // Log minimal diagnostics server-side only; never log essay text or secrets.
      const errorName = error instanceof Error ? error.name : "UnknownError";
      const errorMsg =
        error instanceof Error ? redactForLog(error.message) : "Unexpected failure";
      console.error(`[api] ${errorName}: ${errorMsg}`);

      return apiError("internal");
    }
  };
}
