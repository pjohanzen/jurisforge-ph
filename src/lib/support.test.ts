import { afterEach, describe, expect, it, vi } from "vitest";
import { getSupportEmail, SUPPORT_EMAIL_FALLBACK } from "./support";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("getSupportEmail", () => {
  it("returns a trimmed valid address", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPPORT_EMAIL", "  support@example.com  ");
    expect(getSupportEmail()).toBe("support@example.com");
  });

  it("returns null when unset, blank, or malformed", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPPORT_EMAIL", "");
    expect(getSupportEmail()).toBeNull();
    vi.stubEnv("NEXT_PUBLIC_SUPPORT_EMAIL", "   ");
    expect(getSupportEmail()).toBeNull();
    vi.stubEnv("NEXT_PUBLIC_SUPPORT_EMAIL", "not-an-email");
    expect(getSupportEmail()).toBeNull();
    vi.stubEnv("NEXT_PUBLIC_SUPPORT_EMAIL", "help@localhost");
    expect(getSupportEmail()).toBeNull();
  });

  it("keeps the plain fallback text free of a fake address", () => {
    expect(SUPPORT_EMAIL_FALLBACK).toBe("our support email (to be added before launch)");
    expect(SUPPORT_EMAIL_FALLBACK).not.toContain("@");
  });
});
