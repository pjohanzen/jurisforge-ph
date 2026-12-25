import "server-only";
import type { z } from "zod";
import { LIMITS } from "@/lib/contracts/api";
import { AppHttpError } from "./errors";

async function readBodyBytesWithLimit(
  request: Request,
  maxBytes: number
): Promise<Uint8Array> {
  const contentLengthHeader = request.headers.get("content-length");
  if (contentLengthHeader) {
    const declared = Number(contentLengthHeader);
    if (Number.isFinite(declared) && declared > maxBytes) {
      throw new AppHttpError("payload_too_large");
    }
  }

  if (!request.body) {
    const buffer = await request.arrayBuffer();
    if (buffer.byteLength > maxBytes) {
      throw new AppHttpError("payload_too_large");
    }
    return new Uint8Array(buffer);
  }

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => undefined);
        throw new AppHttpError("payload_too_large");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const combined = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return combined;
}

export async function readRawBody(
  request: Request,
  maxBytes: number = LIMITS.bodyBytes
): Promise<string> {
  const bytes = await readBodyBytesWithLimit(request, maxBytes);
  return new TextDecoder("utf-8", { fatal: false }).decode(bytes);
}

/**
 * Postgres refuses NUL and unpaired surrogates in text, and a pasted essay can hold either. They are
 * cleaned here, once, before validation, so no route can accept a value that it cannot save.
 */
function cleanJson(value: unknown): unknown {
  if (typeof value === "string") return value.replaceAll("\u0000", "").toWellFormed();
  if (Array.isArray(value)) return value.map(cleanJson);
  if (value !== null && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [cleanJson(key), cleanJson(item)]));
  }
  return value;
}

export async function readJson<T extends z.ZodType>(
  request: Request,
  schema: T,
  maxBytes: number = LIMITS.bodyBytes
): Promise<z.output<T>> {
  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().includes("application/json")) {
    throw new AppHttpError(
      "invalid_request",
      "Content-Type must be application/json.",
      { statusOverride: 415 }
    );
  }

  const rawText = await readRawBody(request, maxBytes);
  let parsedJson: unknown;
  try {
    parsedJson = cleanJson(JSON.parse(rawText));
  } catch {
    throw new AppHttpError(
      "invalid_request",
      "The request body is not valid JSON."
    );
  }

  const result = schema.safeParse(parsedJson);
  if (!result.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of result.error.issues) {
      const key = issue.path.length > 0 ? issue.path.map(String).join(".") : "_root";
      if (!fieldErrors[key]) {
        fieldErrors[key] = issue.message;
      }
    }
    throw new AppHttpError(
      "invalid_request",
      "Please check your input and try again.",
      { fieldErrors }
    );
  }

  return result.data;
}

function parseOrigin(raw: string): string | null {
  try {
    const url = new URL(raw);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return url.origin;
  } catch {
    return null;
  }
}

function getAllowedOrigins(request: Request): Set<string> {
  const allowed = new Set<string>();

  const requestOrigin = parseOrigin(request.url);
  if (requestOrigin) allowed.add(requestOrigin);

  const host =
    request.headers.get("x-forwarded-host")?.split(",")[0]?.trim() ||
    request.headers.get("host")?.trim();
  if (host) {
    const forwardedProto = request.headers
      .get("x-forwarded-proto")
      ?.split(",")[0]
      ?.trim();
    const urlProto = requestOrigin ? new URL(requestOrigin).protocol.replace(":", "") : "https";
    const proto = forwardedProto || urlProto;
    const derived = parseOrigin(`${proto}://${host}`);
    if (derived) allowed.add(derived);
  }

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (siteUrl) {
    const parsedSite = parseOrigin(siteUrl);
    if (parsedSite) allowed.add(parsedSite);
  }

  return allowed;
}

/**
 * Rejects cross-site mutating requests.
 * Checks Origin first; falls back to Sec-Fetch-Site (and Referer if present).
 */
export function assertSameOrigin(request: Request): void {
  const allowedOrigins = getAllowedOrigins(request);

  const originHeader = request.headers.get("origin");
  if (originHeader !== null) {
    const parsed = parseOrigin(originHeader);
    if (!parsed || !allowedOrigins.has(parsed)) {
      throw new AppHttpError(
        "forbidden",
        "Cross-site requests are not allowed."
      );
    }
    return;
  }

  const secFetchSite = request.headers.get("sec-fetch-site")?.trim().toLowerCase();
  if (secFetchSite) {
    if (secFetchSite !== "same-origin" && secFetchSite !== "none") {
      throw new AppHttpError(
        "forbidden",
        "Cross-site requests are not allowed."
      );
    }
    return;
  }

  const refererHeader = request.headers.get("referer");
  if (refererHeader) {
    const parsedReferer = parseOrigin(refererHeader);
    if (!parsedReferer || !allowedOrigins.has(parsedReferer)) {
      throw new AppHttpError(
        "forbidden",
        "Cross-site requests are not allowed."
      );
    }
  }
}

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "local";
}
