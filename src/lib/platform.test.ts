import { renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import {
  PLAY_STORE_STORAGE_KEY,
  detectPlayStoreApp,
  useIsPlayStoreApp,
} from "./platform";

describe("detectPlayStoreApp", () => {
  it("returns false for normal web visits", () => {
    expect(
      detectPlayStoreApp({
        referrer: "https://google.com/",
        search: "?source=pwa",
        stored: null,
      })
    ).toBe(false);
  });

  it("returns true when document referrer starts with android-app://", () => {
    expect(
      detectPlayStoreApp({
        referrer: "android-app://ph.jurisforge.twa/",
        search: "",
        stored: null,
      })
    ).toBe(true);
  });

  it("returns true when start URL includes ?source=twa", () => {
    expect(
      detectPlayStoreApp({
        referrer: "",
        search: "?foo=bar&source=twa",
        stored: null,
      })
    ).toBe(true);
  });

  it("handles uppercase android-app:// and TWA values", () => {
    expect(
      detectPlayStoreApp({
        referrer: "ANDROID-APP://ph.jurisforge.app",
      })
    ).toBe(true);
    expect(
      detectPlayStoreApp({
        search: "?source=TWA",
      })
    ).toBe(true);
  });

  it("returns true when previously remembered in sessionStorage", () => {
    expect(
      detectPlayStoreApp({
        referrer: "",
        search: "",
        stored: "1",
      })
    ).toBe(true);
  });
});

describe("useIsPlayStoreApp", () => {
  afterEach(() => {
    window.sessionStorage.clear();
    window.history.replaceState({}, "", "/");
  });

  it("returns false on regular browser visits", () => {
    const { result } = renderHook(() => useIsPlayStoreApp());
    expect(result.current).toBe(false);
  });

  it("detects ?source=twa and persists it in sessionStorage for subsequent routes", async () => {
    window.history.replaceState({}, "", "/?source=twa");
    const { result, unmount } = renderHook(() => useIsPlayStoreApp());

    await waitFor(() => {
      expect(result.current).toBe(true);
    });
    expect(window.sessionStorage.getItem(PLAY_STORE_STORAGE_KEY)).toBe("1");

    unmount();

    // Navigate to another route without ?source=twa: should still remember TWA mode.
    window.history.replaceState({}, "", "/upgrade");
    const second = renderHook(() => useIsPlayStoreApp());
    await waitFor(() => {
      expect(second.result.current).toBe(true);
    });
  });
});
