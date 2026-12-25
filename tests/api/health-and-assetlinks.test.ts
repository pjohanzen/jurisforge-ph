// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as assetlinks from "@/app/.well-known/assetlinks.json/route";
import * as health from "@/app/api/health/route";

const ENV_KEYS = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  "SUPABASE_SERVICE_ROLE_KEY",
  "SUPABASE_SECRET_KEY",
  "GEMINI_API_KEY",
  "PAYMONGO_SECRET_KEY",
  "PAYMONGO_WEBHOOK_SECRET",
  "ANDROID_TWA_PACKAGE",
  "ANDROID_TWA_PACKAGE_NAME",
  "ANDROID_TWA_SHA256",
  "ANDROID_TWA_SHA256_FINGERPRINTS",
] as const;

beforeEach(() => {
  for (const key of ENV_KEYS) {
    vi.stubEnv(key, "");
  }
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("GET /api/health", () => {
  it("serves a safe demo summary when nothing is configured", async () => {
    const res = await health.GET();

    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");

    const body = await res.json();
    expect(body).toMatchObject({
      ok: true,
      checks: {
        mode: "demo",
        env: {
          supabase: "missing",
          ai: "missing",
          paymongo: "missing",
          twa: "missing",
        },
      },
    });
    expect(typeof body.timestamp).toBe("string");
    expect(new Date(body.timestamp).toISOString()).toBe(body.timestamp);
  });

  it("reports configured live integrations without leaking secret values", async () => {
    const values = {
      NEXT_PUBLIC_SUPABASE_URL: "https://project.supabase.co",
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_secret_value",
      SUPABASE_SERVICE_ROLE_KEY: "service_role_secret_value",
      GEMINI_API_KEY: "AIzaSecretValue",
      PAYMONGO_SECRET_KEY: "sk_live_secret_value",
      PAYMONGO_WEBHOOK_SECRET: "whsec_secret_value",
      ANDROID_TWA_PACKAGE: "ph.jurisforge.twa",
      ANDROID_TWA_SHA256: "AA:BB:CC:DD",
    } as const;
    for (const [key, value] of Object.entries(values)) {
      vi.stubEnv(key, value);
    }

    const res = await health.GET();
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");

    const raw = await res.text();
    const body = JSON.parse(raw);
    expect(body.ok).toBe(true);
    expect(body.checks.mode).toBe("live");
    expect(body.checks.env).toEqual({
      supabase: "configured",
      ai: "configured",
      paymongo: "configured",
      twa: "configured",
    });

    for (const value of Object.values(values)) {
      expect(raw).not.toContain(value);
    }
    expect(raw).not.toMatch(
      /secret|AIza|sk_live|service_role|NEXT_PUBLIC|GEMINI|PAYMONGO|ANDROID_TWA/
    );
  });

  it("recognizes the documented alias env names in live mode", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://project.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon_key_value");
    vi.stubEnv("SUPABASE_SECRET_KEY", "sb_secret_value");
    vi.stubEnv("GEMINI_API_KEY", "gemini_key_value");
    vi.stubEnv("PAYMONGO_SECRET_KEY", "sk_test_value");
    vi.stubEnv("PAYMONGO_WEBHOOK_SECRET", "whsec_test_value");
    vi.stubEnv("ANDROID_TWA_PACKAGE_NAME", "ph.jurisforge.alias");
    vi.stubEnv("ANDROID_TWA_SHA256_FINGERPRINTS", "11:22:33");

    const body = await (await health.GET()).json();

    expect(body.checks.mode).toBe("live");
    expect(body.checks.env).toEqual({
      supabase: "configured",
      ai: "configured",
      paymongo: "configured",
      twa: "configured",
    });
  });
});

describe("GET /.well-known/assetlinks.json", () => {
  it("returns an empty list when TWA env vars are unset", async () => {
    const res = await assetlinks.GET();

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual([]);
  });

  it("serves a Digital Asset Links entry from ANDROID_TWA_PACKAGE and ANDROID_TWA_SHA256", async () => {
    const first =
      "AA:BB:CC:DD:EE:FF:00:11:22:33:44:55:66:77:88:99:AA:BB:CC:DD:EE:FF:00:11:22:33:44:55:66:77:88:99";
    const second =
      "11:22:33:44:55:66:77:88:99:00:AA:BB:CC:DD:EE:FF:11:22:33:44:55:66:77:88:99:00:AA:BB:CC:DD:EE:FF";
    vi.stubEnv("ANDROID_TWA_PACKAGE", "ph.jurisforge.twa");
    vi.stubEnv("ANDROID_TWA_SHA256", `${first}, ${second}`);

    const res = await assetlinks.GET();

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual([
      {
        relation: ["delegate_permission/common.handle_all_urls"],
        target: {
          namespace: "android_app",
          package_name: "ph.jurisforge.twa",
          sha256_cert_fingerprints: [first, second],
        },
      },
    ]);
  });

  it("supports ANDROID_TWA_PACKAGE_NAME and ANDROID_TWA_SHA256_FINGERPRINTS", async () => {
    vi.stubEnv("ANDROID_TWA_PACKAGE_NAME", "ph.jurisforge.alias");
    vi.stubEnv("ANDROID_TWA_SHA256_FINGERPRINTS", "AA:BB:CC, DD:EE:FF");

    const res = await assetlinks.GET();

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual([
      {
        relation: ["delegate_permission/common.handle_all_urls"],
        target: {
          namespace: "android_app",
          package_name: "ph.jurisforge.alias",
          sha256_cert_fingerprints: ["AA:BB:CC", "DD:EE:FF"],
        },
      },
    ]);
  });
});
