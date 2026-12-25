"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";
import { createBrowserSupabase } from "@/lib/supabase/client";
import { sanitizeNextPath } from "@/lib/supabase/safe-next";
import { useSession } from "@/components/session/SessionProvider";
import { Notice } from "@/components/ui/Notice";
import { TextField } from "@/components/ui/TextField";
import { AuthShell } from "./AuthShell";
import { CheckEmailPanel } from "./CheckEmailPanel";
import { GoogleAuthButton } from "./GoogleAuthButton";
import { PasswordField } from "./PasswordField";
import {
  buildCallbackUrl,
  isRateLimitError,
  mapSignUpError,
  validateEmail,
  validateNewPassword,
} from "./auth-helpers";

export function SignupForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { refresh } = useSession();

  const safeNext = sanitizeNextPath(searchParams.get("next"), "/");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [sentEmail, setSentEmail] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    const eErr = validateEmail(email);
    const pErr = validateNewPassword(password);
    setEmailError(eErr);
    setPasswordError(pErr);
    setFormError(null);
    if (eErr || pErr) return;

    const cleanEmail = email.trim();
    setSubmitting(true);
    try {
      const supabase = createBrowserSupabase();
      const emailRedirectTo = buildCallbackUrl(window.location.origin, safeNext);
      const { data, error } = await supabase.auth.signUp({
        email: cleanEmail,
        password,
        options: { emailRedirectTo },
      });

      if (error) {
        const mapped = mapSignUpError(error);
        if (mapped === null) {
          // Do not reveal whether the email already has an account.
          setSentEmail(cleanEmail);
          setSubmitting(false);
          return;
        }
        setFormError(mapped);
        setSubmitting(false);
        return;
      }

      // If email confirmation is disabled on the project and a session was created immediately.
      if (data.session) {
        await refresh();
        router.replace(safeNext);
        router.refresh();
        return;
      }

      setSentEmail(cleanEmail);
      setSubmitting(false);
    } catch {
      setFormError("Could not reach the sign-up service. Check your connection and try again.");
      setSubmitting(false);
    }
  }

  async function handleResend(): Promise<string | null> {
    if (!sentEmail) return null;
    try {
      const supabase = createBrowserSupabase();
      const emailRedirectTo = buildCallbackUrl(window.location.origin, safeNext);
      const { error } = await supabase.auth.resend({
        type: "signup",
        email: sentEmail,
        options: { emailRedirectTo },
      });
      if (error) {
        if (isRateLimitError(error.message)) {
          return "Too many resend attempts. Wait a minute and try again.";
        }
        return "Could not resend the confirmation email right now. Please try again.";
      }
      return null;
    } catch {
      return "Could not reach the sign-up service. Check your connection and try again.";
    }
  }

  const loginHref =
    safeNext !== "/" ? `/login?next=${encodeURIComponent(safeNext)}` : "/login";

  return (
    <AuthShell
      title="Create account"
      description="Practice Philippine Bar essays with saved history, weighted GWA tracking, and custom drills."
      footer={
        <span>
          Already have an account?{" "}
          <Link href={loginHref} className="font-semibold text-accent-primary hover:underline">
            Sign in
          </Link>
        </span>
      }
    >
      {sentEmail ? (
        <CheckEmailPanel
          title="Check your email"
          message="If this address is available for sign-up, we sent a confirmation link. Open it to finish setting up your account."
          email={sentEmail}
          onResend={handleResend}
          onUseAnotherEmail={() => {
            setSentEmail(null);
            setPassword("");
          }}
        />
      ) : (
        <div className="space-y-4">
          {formError && <Notice tone="error">{formError}</Notice>}

          <form onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-4">
            <TextField
              label="Email"
              type="email"
              name="email"
              autoComplete="email"
              inputMode="email"
              spellCheck={false}
              required
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (emailError) setEmailError(null);
              }}
              error={emailError}
              disabled={submitting}
              placeholder="you@example.com"
            />

            <PasswordField
              label="Password"
              name="password"
              autoComplete="new-password"
              required
              minLength={8}
              hint="Use at least 8 characters."
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (passwordError) setPasswordError(null);
              }}
              error={passwordError}
              disabled={submitting}
            />

            <button
              type="submit"
              disabled={submitting}
              className="apple-btn-primary inline-flex min-h-[44px] w-full items-center justify-center gap-2 px-4 text-[13.5px] font-semibold disabled:opacity-60 sm:h-10 sm:min-h-0"
            >
              {submitting ? (
                <>
                  <Loader2 size={15} className="animate-spin" />
                  Creating account…
                </>
              ) : (
                "Create account"
              )}
            </button>
          </form>

          <GoogleAuthButton
            safeNext={safeNext}
            disabled={submitting}
            onError={(msg) => setFormError(msg || null)}
          />
        </div>
      )}
    </AuthShell>
  );
}
