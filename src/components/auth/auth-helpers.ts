import { EnvError, getSupabasePublicEnv, isDemoMode } from "@/lib/env";

export type AuthEnvState =
  | { status: "demo" }
  | { status: "misconfigured"; missing: string[] }
  | { status: "ready" };

/**
 * Evaluates auth configuration at call time (never at module scope).
 */
export function getAuthEnvState(): AuthEnvState {
  if (isDemoMode()) {
    return { status: "demo" };
  }
  try {
    getSupabasePublicEnv();
    return { status: "ready" };
  } catch (cause) {
    if (cause instanceof EnvError) {
      return { status: "misconfigured", missing: cause.missing };
    }
    return {
      status: "misconfigured",
      missing: ["NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"],
    };
  }
}

export function isGoogleAuthEnabled(): boolean {
  return process.env.NEXT_PUBLIC_AUTH_GOOGLE === "true";
}

export function buildCallbackUrl(origin: string, safeNext: string): string {
  const url = new URL("/auth/callback", origin);
  if (safeNext && safeNext !== "/") {
    url.searchParams.set("next", safeNext);
  }
  return url.toString();
}

export function buildRecoveryCallbackUrl(origin: string): string {
  const url = new URL("/auth/callback", origin);
  url.searchParams.set("type", "recovery");
  return url.toString();
}

export function isRateLimitError(message: string | undefined): boolean {
  if (!message) return false;
  const lower = message.toLowerCase();
  return (
    lower.includes("rate limit") ||
    lower.includes("too many") ||
    lower.includes("429") ||
    lower.includes("over_email_send_rate_limit")
  );
}

/**
 * Maps Supabase sign-in errors to clear student-facing messages
 * without revealing whether an email address has an account.
 */
export function mapSignInError(error: { message?: string; code?: string }): string {
  const msg = (error.message ?? "").toLowerCase();
  const code = (error.code ?? "").toLowerCase();

  if (isRateLimitError(msg) || code.includes("rate_limit")) {
    return "Too many sign-in attempts. Wait a minute and try again.";
  }
  if (msg.includes("email not confirmed") || code === "email_not_confirmed") {
    return "Confirm your email address using the link we sent before signing in.";
  }
  if (
    msg.includes("invalid login credentials") ||
    msg.includes("invalid credentials") ||
    code === "invalid_credentials"
  ) {
    return "Email or password is incorrect. Check your details and try again.";
  }
  if (msg.includes("network") || msg.includes("failed to fetch")) {
    return "Could not reach the sign-in service. Check your connection and try again.";
  }
  return "Could not sign in right now. Check your details and try again.";
}

/**
 * Maps Supabase sign-up errors without revealing whether an account already exists.
 * Returns null when the UI should show the generic "check your email" state instead.
 */
export function mapSignUpError(error: { message?: string; code?: string }): string | null {
  const msg = (error.message ?? "").toLowerCase();
  const code = (error.code ?? "").toLowerCase();

  if (
    msg.includes("already registered") ||
    msg.includes("already exists") ||
    code === "user_already_exists" ||
    code === "email_exists"
  ) {
    return null;
  }
  if (isRateLimitError(msg) || code.includes("rate_limit")) {
    return "Too many requests. Wait a minute before trying again.";
  }
  if (msg.includes("password") && (msg.includes("weak") || msg.includes("short") || msg.includes("character"))) {
    return "Use a stronger password with at least 8 characters.";
  }
  if (msg.includes("invalid") && msg.includes("email")) {
    return "Enter a valid email address.";
  }
  if (msg.includes("network") || msg.includes("failed to fetch")) {
    return "Could not reach the sign-up service. Check your connection and try again.";
  }
  return "Could not create your account right now. Please try again.";
}

/**
 * Maps callback query error codes from /auth/callback into student-safe copy.
 */
export function mapCallbackError(code: string | null): string | null {
  if (!code) return null;
  switch (code) {
    case "auth_denied":
      return "Sign-in was cancelled. You can try again whenever you are ready.";
    case "recovery_failed":
      return "Your password reset link expired or is invalid. Request a new reset link.";
    case "verification_failed":
      return "Your confirmation link expired or is invalid. Try signing in or request a new link.";
    case "not_configured":
      return "Authentication is not configured on this deployment yet.";
    default:
      return "Could not complete sign-in. Try signing in again.";
  }
}

export function validateEmail(email: string): string | null {
  const trimmed = email.trim();
  if (!trimmed) return "Enter your email address.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
    return "Enter a valid email address.";
  }
  return null;
}

export function validateNewPassword(password: string): string | null {
  if (password.length < 8) {
    return "Password must be at least 8 characters.";
  }
  return null;
}
