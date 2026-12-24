"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { createBrowserSupabase } from "@/lib/supabase/client";
import { useSession } from "@/components/session/SessionProvider";
import { Notice } from "@/components/ui/Notice";
import { TextField } from "@/components/ui/TextField";
import { AuthShell } from "./AuthShell";
import { CheckEmailPanel } from "./CheckEmailPanel";
import { PasswordField } from "./PasswordField";
import {
  buildRecoveryCallbackUrl,
  getAuthEnvState,
  isRateLimitError,
  validateEmail,
  validateNewPassword,
} from "./auth-helpers";

export function ResetPasswordForm() {
  const router = useRouter();
  const { refresh } = useSession();

  const [mode, setMode] = useState<"request" | "update">("request");
  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState<string | null>(null);
  const [sentEmail, setSentEmail] = useState<string | null>(null);

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [confirmError, setConfirmError] = useState<string | null>(null);

  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Detect recovery sessions established via /auth/callback?type=recovery.
  useEffect(() => {
    if (getAuthEnvState().status !== "ready") return;
    let active = true;
    const supabase = createBrowserSupabase();

    void supabase.auth.getSession().then(({ data }) => {
      if (active && data.session) {
        setMode("update");
      }
    });

    const { data: listener } = supabase.auth.onAuthStateChange((event) => {
      if (active && event === "PASSWORD_RECOVERY") {
        setMode("update");
      }
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  async function handleRequestReset(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    const eErr = validateEmail(email);
    setEmailError(eErr);
    setFormError(null);
    if (eErr) return;

    const cleanEmail = email.trim();
    setSubmitting(true);
    try {
      const supabase = createBrowserSupabase();
      const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
        redirectTo: buildRecoveryCallbackUrl(window.location.origin),
      });

      if (error) {
        if (isRateLimitError(error.message)) {
          setFormError("Too many reset requests. Wait a minute before trying again.");
          setSubmitting(false);
          return;
        }
        if (
          error.message.toLowerCase().includes("network") ||
          error.message.toLowerCase().includes("failed to fetch")
        ) {
          setFormError("Could not reach the authentication service. Check your connection and try again.");
          setSubmitting(false);
          return;
        }
        // Do not reveal whether the email has an account.
      }

      setSentEmail(cleanEmail);
      setSubmitting(false);
    } catch {
      setFormError("Could not reach the authentication service. Check your connection and try again.");
      setSubmitting(false);
    }
  }

  async function handleResend(): Promise<string | null> {
    if (!sentEmail) return null;
    try {
      const supabase = createBrowserSupabase();
      const { error } = await supabase.auth.resetPasswordForEmail(sentEmail, {
        redirectTo: buildRecoveryCallbackUrl(window.location.origin),
      });
      if (error && isRateLimitError(error.message)) {
        return "Too many resend attempts. Wait a minute and try again.";
      }
      return null;
    } catch {
      return "Could not reach the authentication service. Check your connection and try again.";
    }
  }

  async function handleUpdatePassword(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    const pErr = validateNewPassword(password);
    const cErr =
      confirmPassword !== password ? "Passwords do not match." : null;
    setPasswordError(pErr);
    setConfirmError(cErr);
    setFormError(null);
    if (pErr || cErr) return;

    setSubmitting(true);
    try {
      const supabase = createBrowserSupabase();
      const { error } = await supabase.auth.updateUser({ password });
      if (error) {
        setFormError(
          "Could not update your password. Your reset link may have expired. Request a new one."
        );
        setSubmitting(false);
        return;
      }

      await refresh();
      router.replace("/");
      router.refresh();
    } catch {
      setFormError("Could not reach the authentication service. Check your connection and try again.");
      setSubmitting(false);
    }
  }

  return (
    <AuthShell
      title={mode === "update" ? "Choose a new password" : "Reset password"}
      description={
        mode === "update"
          ? "Enter a new password for your JurisForge PH account."
          : "Enter your email address and we will send a link to reset your password."
      }
      footer={
        <Link href="/login" className="font-semibold text-accent-primary hover:underline">
          Back to sign in
        </Link>
      }
    >
      {mode === "update" ? (
        <div className="space-y-4">
          {formError && <Notice tone="error">{formError}</Notice>}

          <form onSubmit={(e) => void handleUpdatePassword(e)} noValidate className="space-y-4">
            <PasswordField
              label="New password"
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

            <PasswordField
              label="Confirm new password"
              name="confirmPassword"
              autoComplete="new-password"
              required
              minLength={8}
              value={confirmPassword}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                if (confirmError) setConfirmError(null);
              }}
              error={confirmError}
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
                  Updating password…
                </>
              ) : (
                "Update password"
              )}
            </button>
          </form>
        </div>
      ) : sentEmail ? (
        <CheckEmailPanel
          title="Check your email"
          message="If an account exists for that address, we sent a password reset link. Open it on this device to set a new password."
          email={sentEmail}
          onResend={handleResend}
          onUseAnotherEmail={() => {
            setSentEmail(null);
            setEmail("");
          }}
        />
      ) : (
        <div className="space-y-4">
          {formError && <Notice tone="error">{formError}</Notice>}

          <form onSubmit={(e) => void handleRequestReset(e)} noValidate className="space-y-4">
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

            <button
              type="submit"
              disabled={submitting}
              className="apple-btn-primary inline-flex min-h-[44px] w-full items-center justify-center gap-2 px-4 text-[13.5px] font-semibold disabled:opacity-60 sm:h-10 sm:min-h-0"
            >
              {submitting ? (
                <>
                  <Loader2 size={15} className="animate-spin" />
                  Sending reset link…
                </>
              ) : (
                "Send reset link"
              )}
            </button>
          </form>
        </div>
      )}
    </AuthShell>
  );
}
