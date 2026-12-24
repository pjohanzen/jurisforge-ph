"use client";

import { useEffect, useState } from "react";

export const PLAY_STORE_STORAGE_KEY = "jurisforge-platform-twa";

export interface PlayStoreDetectInput {
  referrer?: string | null;
  search?: string | null;
  stored?: string | null;
}

/**
 * Pure check for whether the app is running inside an Android Play Store TWA.
 * Google Play forbids outside payment flows for digital goods inside the app.
 */
export function detectPlayStoreApp(input: PlayStoreDetectInput): boolean {
  if (input.stored === "1") return true;

  const referrer = (input.referrer ?? "").trim().toLowerCase();
  if (referrer.startsWith("android-app://")) return true;

  const rawSearch = input.search ?? "";
  if (rawSearch) {
    try {
      const params = new URLSearchParams(rawSearch);
      if (params.get("source")?.trim().toLowerCase() === "twa") {
        return true;
      }
    } catch {
      // Ignore malformed query strings
    }
  }

  return false;
}

/**
 * Client hook that detects Play Store TWA launches and remembers the result
 * for the current browser session. Returns false during SSR to prevent hydration mismatches.
 */
export function useIsPlayStoreApp(): boolean {
  const [isPlayStore, setIsPlayStore] = useState(false);

  useEffect(() => {
    let stored: string | null = null;
    try {
      stored = window.sessionStorage.getItem(PLAY_STORE_STORAGE_KEY);
    } catch {
      stored = null;
    }

    const detected = detectPlayStoreApp({
      referrer: document.referrer,
      search: window.location.search,
      stored,
    });

    if (detected) {
      setIsPlayStore(true);
      try {
        window.sessionStorage.setItem(PLAY_STORE_STORAGE_KEY, "1");
      } catch {
        // Ignore storage write restrictions
      }
    }
  }, []);

  return isPlayStore;
}
