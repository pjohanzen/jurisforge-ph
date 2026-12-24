"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { createBrowserSupabase } from "@/lib/supabase/client";
import { buildCallbackUrl, isGoogleAuthEnabled } from "./auth-helpers";

export function GoogleAuthButton({
  safeNext,
  disabled = false,
  onError,
}: {
  safeNext: string;
  disabled?: boolean;
  onError: (message: string) => void;
}) {
  const [loading, setLoading] = useState(false);

  if (!isGoogleAuthEnabled()) {
    return null;
  }

  async function handleGoogle() {
    if (loading || disabled) return;
    setLoading(true);
    onError("");
    try {
      const supabase = createBrowserSupabase();
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: buildCallbackUrl(window.location.origin, safeNext),
        },
      });
      if (error) {
        onError("Could not start Google sign-in. Please try again.");
        setLoading(false);
      }
    } catch {
      onError("Could not start Google sign-in. Please try again.");
      setLoading(false);
    }
  }

  return (
    <>
      <div className="relative my-5 flex items-center">
        <div className="flex-1 border-t border-border-default" />
        <span className="px-3 text-xs text-ink-muted">or</span>
        <div className="flex-1 border-t border-border-default" />
      </div>

      <button
        type="button"
        disabled={loading || disabled}
        onClick={() => void handleGoogle()}
        className="apple-btn-secondary inline-flex min-h-[44px] w-full items-center justify-center gap-2.5 px-4 text-[13.5px] font-medium text-ink disabled:opacity-60 sm:h-10 sm:min-h-0"
      >
        {loading ? (
          <>
            <Loader2 size={15} className="animate-spin" />
            Connecting to Google…
          </>
        ) : (
          <>
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              aria-hidden="true"
              className="shrink-0"
            >
              <path
                fill="currentColor"
                d="M21.35 11.1h-9.18v2.98h5.27c-.23 1.38-1.58 4.04-5.27 4.04-3.17 0-5.76-2.62-5.76-5.87s2.59-5.87 5.76-5.87c1.81 0 3.02.77 3.71 1.44l2.53-2.44C16.78 3.84 14.68 2.9 12.17 2.9 7.12 2.9 3 7.02 3 12.25s4.12 9.35 9.17 9.35c5.29 0 8.8-3.72 8.8-8.95 0-.6-.06-1.05-.15-1.55h.53z"
              />
            </svg>
            Continue with Google
          </>
        )}
      </button>
    </>
  );
}
