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
import { GoogleAuthButton } from "./GoogleAuthButton";
import { PasswordField } from "./PasswordField";
import {
  mapCallbackError,
  mapSignInError,
  validateEmail,
} from "./auth-helpers";

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { refresh } = useSession();

  const safeNext = sanitizeNextPath(searchParams.get("next"), "/");
  const deletedAccount = searchParams.get("deleted") === "1";
  const callbackError = mapCallbackError(searchParams.get("error"));

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    const eErr = validateEmail(email);
    const pErr = password.length === 0 ? "Enter your password." : null;
    setEmailError(eErr);
    setPasswordError(pErr);
    setFormError(null);
    if (eErr || pErr) return;

    setSubmitting(true);
    try {
      const supabase = createBrowserSupabase();
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) {
        setFormError(mapSignInError(error));
        setSubmitting(false);
        return;
      }

      await refresh();
      router.replace(safeNext);
      router.refresh();
    } catch {
      setFormError("Could not reach the sign-in service. Check your connection and try again.");
      setSubmitting(false);
    }
  }

  const signupHref =
    safeNext !== "/" ? `/signup?next=${encodeURIComponent(safeNext)}` : "/signup";

  return (
    <AuthShell
      title="Sign in"
      description="Sign in to sync your essays, study packs, and Bar review progress across devices."
      footer={
        <span>
          New to JurisForge PH?{" "}
          <Link href={signupHref} className="font-semibold text-accent-primary hover:underline">
            Create an account
          </Link>
        </span>
      }
    >
      <div className="space-y-4">
        {deletedAccount && (
          <Notice tone="info" title="Account deleted">
            Your account and study records have been deleted from JurisForge PH.
          </Notice>
        )}

        {callbackError && !formError && (
          <Notice tone="error">{callbackError}</Notice>
        )}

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

          <div className="space-y-1.5">
            <PasswordField
              label="Password"
              name="password"
              autoComplete="current-password"
              required
              minLength={8}
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (passwordError) setPasswordError(null);
              }}
              error={passwordError}
              disabled={submitting}
            />
            <div className="flex justify-end">
              <Link
                href="/reset-password"
                className="py-1 text-xs font-medium text-accent-primary hover:underline"
              >
                Forgot password?
              </Link>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="apple-btn-primary inline-flex min-h-[44px] w-full items-center justify-center gap-2 px-4 text-[13.5px] font-semibold disabled:opacity-60 sm:h-10 sm:min-h-0"
          >
            {submitting ? (
              <>
                <Loader2 size={15} className="animate-spin" />
                Signing in…
              </>
            ) : (
              "Sign in"
            )}
          </button>
        </form>

        <GoogleAuthButton
          safeNext={safeNext}
          disabled={submitting}
          onError={(msg) => setFormError(msg || null)}
        />
      </div>
    </AuthShell>
  );
}
