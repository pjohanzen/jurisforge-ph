"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { ApiError, api } from "@/lib/api/client";
import type { MeResponse, UsageSnapshot } from "@/lib/contracts/api";

export type SessionStatus = "loading" | "ready" | "error";

export interface SessionValue {
  status: SessionStatus;
  /** Null until the first /api/me response. */
  me: MeResponse | null;
  isDemo: boolean;
  isPro: boolean;
  error: ApiError | null;
  /** Re-reads /api/me, e.g. after sign-in, checkout or a retry. */
  refresh: () => Promise<void>;
  /** Applies a server response directly, avoiding a second round trip. */
  setMe: (me: MeResponse) => void;
  /** Every AI response carries fresh usage; pass it here so meters update at once. */
  setUsage: (usage: UsageSnapshot) => void;
}

const SessionContext = createContext<SessionValue | null>(null);

export function useSession(): SessionValue {
  const value = useContext(SessionContext);
  if (!value) throw new Error("useSession must be used inside <SessionProvider>");
  return value;
}

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [me, setMe] = useState<MeResponse | null>(null);
  const [status, setStatus] = useState<SessionStatus>("loading");
  const [error, setError] = useState<ApiError | null>(null);

  const refresh = useCallback(async () => {
    try {
      const next = await api.me();
      setMe(next);
      setError(null);
      setStatus("ready");
    } catch (cause) {
      // Signed-out visitors on public pages get 401. That is a normal, settled state.
      if (cause instanceof ApiError && cause.code === "unauthenticated") {
        setMe(null);
        setError(null);
        setStatus("ready");
        return;
      }
      setError(
        cause instanceof ApiError
          ? cause
          : new ApiError({
              code: "internal",
              message: "We couldn't load your account.",
              status: 0,
              retryable: true,
            })
      );
      setStatus("error");
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const setUsage = useCallback((usage: UsageSnapshot) => {
    setMe((current) => (current ? { ...current, usage } : current));
  }, []);

  const value = useMemo<SessionValue>(
    () => ({
      status,
      me,
      isDemo: me?.mode === "demo",
      isPro: me?.plan.tier === "pro",
      error,
      refresh,
      setMe,
      setUsage,
    }),
    [status, me, error, refresh, setUsage]
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}
