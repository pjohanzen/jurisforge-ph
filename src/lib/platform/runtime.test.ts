import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import * as platform from "../platform";
import {
  PLAY_STORE_STORAGE_KEY,
  detectPlayStoreApp,
  getBillingChannel,
  isDigitalGoodsApiSupported,
  useIsPlayStoreApp,
  type AppBillingChannel,
  type DigitalGoodsBillingProvider,
  type DigitalGoodsPurchase,
} from "./runtime";

function PlayStoreProbe() {
  return createElement("span", null, String(useIsPlayStoreApp()));
}

describe("detectPlayStoreApp", () => {
  it("returns false for an ordinary web visit", () => {
    expect(
      detectPlayStoreApp({
        referrer: "https://www.google.com/",
        search: "?source=pwa",
        stored: null,
      })
    ).toBe(false);
    expect(detectPlayStoreApp({})).toBe(false);
  });

  it("detects an android-app:// referrer case-insensitively", () => {
    expect(
      detectPlayStoreApp({
        referrer: "android-app://ph.jurisforge.twa/",
        search: null,
        stored: null,
      })
    ).toBe(true);
    expect(
      detectPlayStoreApp({
        referrer: "ANDROID-APP://ph.jurisforge.app",
      })
    ).toBe(true);
  });

  it("detects ?source=twa in the launch URL case-insensitively", () => {
    expect(
      detectPlayStoreApp({
        referrer: "",
        search: "?foo=bar&source=twa",
        stored: null,
      })
    ).toBe(true);
    expect(detectPlayStoreApp({ search: "?source=TWA" })).toBe(true);
  });

  it("detects the play_twa app channel from env", () => {
    expect(detectPlayStoreApp({ appChannel: "play_twa" })).toBe(true);
    expect(detectPlayStoreApp({ appChannel: "  PLAY_TWA  " })).toBe(true);
    expect(detectPlayStoreApp({ appChannel: "web_paymongo" })).toBe(false);
  });

  it("detects a session remembered in sessionStorage", () => {
    expect(detectPlayStoreApp({ stored: "1" })).toBe(true);
    expect(detectPlayStoreApp({ stored: "0" })).toBe(false);
  });
});

describe("billing channel helpers", () => {
  it("chooses play_twa only for Play Store builds", () => {
    const twa: AppBillingChannel = getBillingChannel(true);
    const web: AppBillingChannel = getBillingChannel(false);
    expect(twa).toBe("play_twa");
    expect(web).toBe("web_paymongo");
  });

  it("exposes the Digital Goods contracts", async () => {
    const purchase: DigitalGoodsPurchase = {
      itemId: "pro_monthly",
      purchaseToken: "token-1",
    };
    const provider: DigitalGoodsBillingProvider = {
      channel: "play_twa",
      isAvailable: async () => true,
      listPurchases: async () => [purchase],
    };

    expect(provider.channel).toBe("play_twa");
    await expect(provider.isAvailable()).resolves.toBe(true);
    await expect(provider.listPurchases()).resolves.toEqual([purchase]);
  });

  it("uses the agreed storage key", () => {
    expect(PLAY_STORE_STORAGE_KEY).toBe("jurisforge-platform-twa");
  });
});

describe("isDigitalGoodsApiSupported", () => {
  afterEach(() => {
    delete (window as unknown as { getDigitalGoodsService?: unknown })
      .getDigitalGoodsService;
  });

  it("is false when the Digital Goods API is absent", () => {
    expect(isDigitalGoodsApiSupported()).toBe(false);
  });

  it("is true when getDigitalGoodsService is a function", () => {
    Object.defineProperty(window, "getDigitalGoodsService", {
      value: vi.fn(),
      configurable: true,
      writable: true,
    });
    expect(isDigitalGoodsApiSupported()).toBe(true);
  });
});

describe("useIsPlayStoreApp", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    window.sessionStorage.clear();
    window.history.replaceState({}, "", "/");
  });

  it("renders false on the server and stays false for a regular web visit", () => {
    expect(renderToString(createElement(PlayStoreProbe))).toContain("false");

    const { result } = renderHook(() => useIsPlayStoreApp());
    expect(result.current).toBe(false);
    expect(window.sessionStorage.getItem(PLAY_STORE_STORAGE_KEY)).toBeNull();
  });

  it("starts false during SSR, then switches to true after mount and persists it", async () => {
    window.history.replaceState({}, "", "/?source=twa");
    expect(renderToString(createElement(PlayStoreProbe))).toContain("false");

    const { result } = renderHook(() => useIsPlayStoreApp());
    await waitFor(() => {
      expect(result.current).toBe(true);
    });
    expect(window.sessionStorage.getItem(PLAY_STORE_STORAGE_KEY)).toBe("1");
  });

  it("treats NEXT_PUBLIC_APP_CHANNEL=play_twa as a Play Store build", async () => {
    vi.stubEnv("NEXT_PUBLIC_APP_CHANNEL", "play_twa");
    expect(renderToString(createElement(PlayStoreProbe))).toContain("false");

    const { result } = renderHook(() => useIsPlayStoreApp());
    await waitFor(() => {
      expect(result.current).toBe(true);
    });
    expect(window.sessionStorage.getItem(PLAY_STORE_STORAGE_KEY)).toBe("1");
  });
});

describe("platform entrypoint", () => {
  it("re-exports the runtime module without duplication", () => {
    expect(platform.detectPlayStoreApp).toBe(detectPlayStoreApp);
    expect(platform.useIsPlayStoreApp).toBe(useIsPlayStoreApp);
    expect(platform.getBillingChannel).toBe(getBillingChannel);
    expect(platform.isDigitalGoodsApiSupported).toBe(isDigitalGoodsApiSupported);
    expect(platform.PLAY_STORE_STORAGE_KEY).toBe(PLAY_STORE_STORAGE_KEY);
  });
});
