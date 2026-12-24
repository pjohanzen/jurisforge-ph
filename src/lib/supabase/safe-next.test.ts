import { describe, expect, it } from "vitest";
import { sanitizeNextPath } from "./safe-next";

describe("sanitizeNextPath", () => {
  it.each(["/", "/exam/civil-001", "/subjects?year=2026#top"])("keeps %s", (path) => {
    expect(sanitizeNextPath(path)).toBe(path);
  });

  it.each([
    "https://evil.example",
    "//evil.example",
    "/\\evil.example",
    "\\\\evil.example",
    "/\tevil.example",
    "/%0d%0a//evil.example\n",
    "javascript:alert(1)",
    "evil.example",
    "",
    null,
    undefined,
  ])("sends %j to the fallback", (path) => {
    expect(sanitizeNextPath(path, "/safe")).toBe("/safe");
  });
});
