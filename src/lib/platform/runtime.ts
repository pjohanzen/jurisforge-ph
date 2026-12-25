"use client";

import { useEffect, useState } from "react";

export const PLAY_STORE_STORAGE_KEY = "jurisforge-platform-twa";

export type AppBillingChannel = "web_paymongo" | "play_twa";

export interface DigitalGoodsPurchase {
  itemId: string;
  purchaseToken: string;
}

export interface DigitalGoodsBillingProvider {
  readonly channel: "play_twa";
  isAvailable(): Promise<boolean>;
  listPurchases(): Promise<readonly DigitalGoodsPurchase[]>;
}

export interface PlayStoreDetectInput {
  referrer?: string | null;
  search?: string | null;
  stored?: string | null;
  appChannel?: string | null;
}

/**
 * Pure check for whether the app is running inside an Android Play Store TWA.
 * Google Play forbids outside payment flows for digital goods inside the app.
 */
export function detectPlayStoreApp(input: PlayStoreDetectInput): boolean {
  if (input.stored === "1") return true;

  if (input.appChannel?.trim().toLowerCase() === "play_twa") return true;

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

export function getBillingChannel(isPlayStore: boolean): AppBillingChannel {
  return isPlayStore ? "play_twa" : "web_paymongo";
}

export function isDigitalGoodsApiSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof (window as unknown as { getDigitalGoodsService?: unknown })
      .getDigitalGoodsService === "function"
  );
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
      appChannel: process.env.NEXT_PUBLIC_APP_CHANNEL,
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
