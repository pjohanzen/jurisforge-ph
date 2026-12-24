"use client";

import { useEffect, useRef } from "react";
import { useAppFeedback } from "@/components/AppShell";
import { useSession } from "@/components/session/SessionProvider";
import { ApiError, api } from "@/lib/api/client";
import { configureStudyLiveSync, useStudyStore } from "@/lib/store";

/**
 * Synchronizes the browser study store with the active session.
 * Renders nothing and is mounted inside <SessionProvider>.
 *
 * Isolation guarantee: switching accounts (or signing out) wipes in-memory
 * state synchronously before reading the next user's storage key, and
 * discards any in-flight `/api/me/library` request from the previous user.
 */
export function StudyDataSync() {
  const { status, me, setMe } = useSession();
  const { notify } = useAppFeedback();
  const syncedKeyRef = useRef<string | null>(null);
  const seqRef = useRef(0);
  // Read inside the sync without being a reason to restart it: every saved setting replaces it.
  const profileRef = useRef(me?.profile ?? null);
  profileRef.current = me?.profile ?? null;

  const mode = me?.mode ?? null;
  const userId = me?.mode === "live" && me.user?.id ? me.user.id : null;
  const isLiveSignedIn = mode === "live" && userId !== null;

  useEffect(() => {
    configureStudyLiveSync({
      enabled: isLiveSignedIn,
      onError: (message) => notify(message, { tone: "info" }),
      onMeUpdated: setMe,
    });
    return () => {
      configureStudyLiveSync({ enabled: false });
    };
  }, [isLiveSignedIn, notify, setMe]);

  useEffect(() => {
    if (status !== "ready") return;

    const identityKey = isLiveSignedIn
      ? `live:${userId}`
      : mode === "demo"
        ? "demo:local"
        : "signed-out:local";

    if (syncedKeyRef.current === identityKey) {
      return;
    }

    syncedKeyRef.current = identityKey;
    // A newer identity makes this run stale. An unrelated re-render must not.
    const seq = ++seqRef.current;
    const isStale = () => seqRef.current !== seq;

    const run = async () => {
      await useStudyStore.getState().switchUser(userId);
      if (isStale()) return;

      if (!isLiveSignedIn) return;

      if (profileRef.current) {
        useStudyStore.getState().applyServerProfile(profileRef.current);
      }

      try {
        const library = await api.library();
        if (isStale()) return;
        if (useStudyStore.getState().activeUserId !== userId) return;
        useStudyStore.getState().hydrateFromServer(library);
      } catch (err) {
        if (isStale()) return;
        if (err instanceof ApiError && err.code === "unauthenticated") {
          return;
        }
        notify("Could not sync your study library. Showing saved data on this device.", {
          tone: "info",
        });
      }
    };

    void run();
  }, [status, mode, userId, isLiveSignedIn, notify]);

  // Keep profile in sync if `/api/me` refreshes (for example after Pro checkout).
  useEffect(() => {
    if (!isLiveSignedIn || !me?.profile) return;
    const store = useStudyStore.getState();
    if (store.activeUserId === userId && store.hasHydrated) {
      store.applyServerProfile(me.profile);
    }
  }, [isLiveSignedIn, userId, me?.profile]);

  return null;
}
