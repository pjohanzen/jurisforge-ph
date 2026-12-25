/**
 * Public environment helpers safe for both client and server bundles.
 * Never read `process.env` at module scope: `next build` must succeed with no env vars set.
 * All `NEXT_PUBLIC_*` variables are referenced literally so Next.js can inline them.
 */

export class EnvError extends Error {
  readonly missing: string[];

  constructor(message: string, missing: string[] = []) {
    super(message);
    this.name = "EnvError";
    this.missing = missing;
  }
}

/**
 * Demo mode is active when `NEXT_PUBLIC_SUPABASE_URL` is empty.
 * No accounts, no gating; data stays in the browser store.
 */
export function isDemoMode(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  return !url;
}

export function getSupabaseUrl(): string {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  if (!url) {
    throw new EnvError("Missing NEXT_PUBLIC_SUPABASE_URL.", [
      "NEXT_PUBLIC_SUPABASE_URL",
    ]);
  }
  return url.replace(/\/+$/, "");
}

export function getSupabasePublicEnv(): { url: string; key: string } {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "";
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ||
    "";

  const missing: string[] = [];
  if (!url) missing.push("NEXT_PUBLIC_SUPABASE_URL");
  if (!key) {
    missing.push(
      "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (or NEXT_PUBLIC_SUPABASE_ANON_KEY)"
    );
  }

  if (missing.length > 0) {
    throw new EnvError(
      `Missing Supabase public configuration: ${missing.join(", ")}.`,
      missing
    );
  }

  return {
    url: url.replace(/\/+$/, ""),
    key,
  };
}

export function getSiteUrl(): string {
  const raw = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (!raw) return "http://localhost:3000";
  return raw.replace(/\/+$/, "");
}

export const OPERATOR_LEGAL_NAME_FALLBACK =
  "[Operator legal name to be added before launch]";
export const OPERATOR_ADDRESS_FALLBACK =
  "[Registered Philippine address to be added before launch]";

/** Trimmed public operator legal name, or null when unset or blank. */
export function getOperatorLegalName(): string | null {
  const raw = process.env.NEXT_PUBLIC_OPERATOR_LEGAL_NAME?.trim();
  return raw || null;
}

/** Trimmed public operator notice address, or null when unset or blank. */
export function getOperatorAddress(): string | null {
  const raw = process.env.NEXT_PUBLIC_OPERATOR_ADDRESS?.trim();
  return raw || null;
}

/** True only after counsel has reviewed /privacy and /terms. */
export function isLegalReviewed(): boolean {
  return process.env.NEXT_PUBLIC_LEGAL_REVIEWED?.trim() === "true";
}
