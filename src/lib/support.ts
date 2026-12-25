const SIMPLE_EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Plain fallback shown wherever a real support address is required but not configured yet. */
export const SUPPORT_EMAIL_FALLBACK = "our support email (to be added before launch)";

/**
 * Trimmed public support address from NEXT_PUBLIC_SUPPORT_EMAIL, or null when
 * the value is unset or not a valid email address.
 */
export function getSupportEmail(): string | null {
  const raw = process.env.NEXT_PUBLIC_SUPPORT_EMAIL?.trim() ?? "";
  if (!raw || !SIMPLE_EMAIL_PATTERN.test(raw)) return null;
  return raw;
}
