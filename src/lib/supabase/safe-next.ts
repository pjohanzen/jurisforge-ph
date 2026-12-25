const CONTROL_CHARS = /[\u0000-\u001F\u007F]/;
const SENTINEL_ORIGIN = "https://jurisforge.invalid";

/**
 * Validates that a post-auth `next` redirect target is strictly a same-origin relative path.
 * Rejects protocol-relative URLs (`//host`), backslash tricks (`/\host`), absolute URLs,
 * control characters, and anything that parses outside the sentinel origin or into `//host`.
 */
export function sanitizeNextPath(
  next: string | null | undefined,
  fallback = "/"
): string {
  if (typeof next !== "string" || next.length === 0) {
    return fallback;
  }

  if (CONTROL_CHARS.test(next)) {
    return fallback;
  }

  if (!next.startsWith("/") || next.startsWith("//") || next.includes("\\")) {
    return fallback;
  }

  try {
    const parsed = new URL(next, SENTINEL_ORIGIN);
    // Parsing removes dot segments, so "/.//host" only now shows itself as "//host".
    if (parsed.origin !== SENTINEL_ORIGIN || parsed.pathname.startsWith("//")) {
      return fallback;
    }
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return fallback;
  }
}
