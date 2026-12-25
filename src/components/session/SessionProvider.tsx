"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { usePathname } from "next/navigation";
import {
  SESSION_USER_KEY,
  readSessionMarker,
  writeSessionMarker,
} from "@/components/session/account-check";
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

/** Coming back to the tab asks the server again only after this long, or when the account changed. */
export const SESSION_RECHECK_MS = 60_000;

/** Signed-out visitors on these pages would only get a 401 from /api/me. */
const AUTH_PAGES = new Set(["/login", "/signup", "/reset-password"]);

const SessionContext = createContext<SessionValue | null>(null);

export function useSession(): SessionValue {
  const value = useContext(SessionContext);
  if (!value) throw new Error("useSession must be used inside <SessionProvider>");
  return value;
}

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [me, setMe] = useState<MeResponse | null>(null);
  const [status, setStatus] = useState<SessionStatus>("loading");
  const [error, setError] = useState<ApiError | null>(null);

  const meRef = useRef(me);
  meRef.current = me;
  const seqRef = useRef(0);
  const pendingRef = useRef(0);
  const checkedAtRef = useRef(0);
  /** The shared account marker this tab has already accounted for. */
  const markerRef = useRef<string | null>(null);

  const load = useCallback(async (background: boolean) => {
    const seq = ++seqRef.current;
    pendingRef.current += 1;
    checkedAtRef.current = Date.now();
    const markerBefore = readSessionMarker();
    let changedMeanwhile = false;
    const settle = (userId: string | null): boolean => {
      const marker = readSessionMarker();
      if (marker !== markerBefore && marker !== (userId ?? "")) {
        // Another tab changed the account while this answer was on its way, so it may be old.
        changedMeanwhile = true;
        return false;
      }
      markerRef.current = userId ?? "";
      writeSessionMarker(userId);
      return true;
    };
    try {
      const next = await api.me();
      if (seq !== seqRef.current) return;
      if (next.mode === "live" && !settle(next.user?.id ?? null)) return;
      setMe(next);
      setError(null);
      setStatus("ready");
    } catch (cause) {
      if (seq !== seqRef.current) return;
      const signedOut = cause instanceof ApiError && cause.code === "unauthenticated";
      if (signedOut) {
        if (!settle(null)) return;
      } else if (readSessionMarker() !== markerBefore) {
        changedMeanwhile = true;
        return;
      }
      if (background) {
        // The student may be writing. An expired sign-in says so and leaves the page as it is, and
        // a failed check changes nothing: grading asks again before it sends any text.
        if (signedOut && meRef.current?.user) {
          setError(cause);
          setStatus("error");
        }
        return;
      }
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
    } finally {
      pendingRef.current -= 1;
      if (changedMeanwhile) void load(true);
    }
  }, []);

  const refresh = useCallback(() => load(false), [load]);

  /** The foreground probe runs once, the first time the tab is on a non-auth page. */
  const probedRef = useRef(false);

  useEffect(() => {
    if (probedRef.current) return;
    if (AUTH_PAGES.has(pathname ?? "")) return;
    probedRef.current = true;
    void refresh();
  }, [pathname, refresh]);

  // Another tab can sign out and someone else can sign in while this one is open.
  useEffect(() => {
    const accountChanged = () => {
      const marker = readSessionMarker();
      return marker !== null && marker !== markerRef.current;
    };
    const recheck = () => {
      if (meRef.current?.mode === "demo" || pendingRef.current > 0) return;
      if (accountChanged() || Date.now() - checkedAtRef.current >= SESSION_RECHECK_MS) {
        void load(true);
      }
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") recheck();
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === SESSION_USER_KEY) recheck();
    };
    // Back can restore a page exactly as it was before a sign-out, so it is loaded like a new page.
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) void load(false);
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("storage", onStorage);
    window.addEventListener("pageshow", onPageShow);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("pageshow", onPageShow);
    };
  }, [load]);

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
