// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { sanitizeNextPath } from "./safe-next";
import {
  EnvError,
  getSiteUrl,
  getSupabasePublicEnv,
  isDemoMode,
} from "@/lib/env";
import {
  getGeminiEnv,
  getPayMongoEnv,
  getServiceRoleKey,
} from "@/lib/env.server";
import { isPublicPath, updateSession } from "./middleware";
import * as callbackRoute from "@/app/auth/callback/route";
import * as signoutRoute from "@/app/auth/signout/route";

const mockAuth = {
  getClaims: vi.fn(),
  exchangeCodeForSession: vi.fn(),
  verifyOtp: vi.fn(),
  signOut: vi.fn(),
};

let lastSetAll:
  | ((
      cookies: { name: string; value: string; options: Record<string, unknown> }[],
      headers: Record<string, string>
    ) => void)
  | undefined;

vi.mock("@supabase/ssr", () => ({
  createServerClient: vi.fn(
    (
      _url: string,
      _key: string,
      options: {
        cookies: {
          setAll?: (
            cookies: { name: string; value: string; options: Record<string, unknown> }[],
            headers: Record<string, string>
          ) => void;
        };
      }
    ) => {
      lastSetAll = options.cookies.setAll;
      return { auth: mockAuth };
    }
  ),
  createBrowserClient: vi.fn(() => ({ auth: mockAuth })),
}));

const ENV_KEYS = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  "SUPABASE_SERVICE_ROLE_KEY",
  "SUPABASE_SECRET_KEY",
  "NEXT_PUBLIC_SITE_URL",
  "GEMINI_API_KEY",
  "GEMINI_MODEL",
  "GEMINI_EMBEDDING_MODEL",
  "PAYMONGO_SECRET_KEY",
  "PAYMONGO_WEBHOOK_SECRET",
] as const;

const originalEnv = new Map<string, string | undefined>(
  ENV_KEYS.map((k) => [k, process.env[k]])
);

function resetEnv() {
  vi.unstubAllEnvs();
  for (const key of ENV_KEYS) {
    const val = originalEnv.get(key);
    if (val === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = val;
    }
  }
}

afterEach(() => {
  resetEnv();
  vi.clearAllMocks();
  lastSetAll = undefined;
});

describe("sanitizeNextPath", () => {
  it("allows valid same-origin relative paths with query and hash", () => {
    expect(sanitizeNextPath("/")).toBe("/");
    expect(sanitizeNextPath("/subjects")).toBe("/subjects");
    expect(sanitizeNextPath("/exam/sc-2026-civil-01?mode=SC_BAR#prompt")).toBe(
      "/exam/sc-2026-civil-01?mode=SC_BAR#prompt"
    );
    expect(sanitizeNextPath("/review/abc-123?tab=alac")).toBe(
      "/review/abc-123?tab=alac"
    );
  });

  it("rejects protocol-relative, backslash, absolute, javascript, and control-char paths", () => {
    const unsafe = [
      null,
      undefined,
      "",
      "//evil.com",
      "///evil.com/path",
      "/\\evil.com",
      "\\/evil.com",
      "/foo\\bar",
      "https://evil.com",
      "http://evil.com/login",
      "javascript:alert(1)",
      "data:text/html,hi",
      "evil.com/path",
      " /subjects",
      "/subjects\r\nSet-Cookie: a=1",
      "/subjects\nLocation: https://evil.com",
      "/subjects\u0000",
      "/subjects\tfoo",
      "/subjects\u007f",
    ];

    for (const candidate of unsafe) {
      expect(sanitizeNextPath(candidate)).toBe("/");
      expect(sanitizeNextPath(candidate, "/dashboard")).toBe("/dashboard");
    }
  });
});

describe("env and env.server helpers", () => {
  it("treats empty NEXT_PUBLIC_SUPABASE_URL as demo mode and accepts legacy/new key names", () => {
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    expect(isDemoMode()).toBe(true);
    expect(() => getSupabasePublicEnv()).toThrow(EnvError);

    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://proj.supabase.co/";
    delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon-key-123";
    expect(isDemoMode()).toBe(false);
    expect(getSupabasePublicEnv()).toEqual({
      url: "https://proj.supabase.co",
      key: "anon-key-123",
    });

    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_xyz";
    expect(getSupabasePublicEnv().key).toBe("sb_publishable_xyz");
  });

  it("supports SUPABASE_SERVICE_ROLE_KEY and SUPABASE_SECRET_KEY", () => {
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    delete process.env.SUPABASE_SECRET_KEY;
    expect(() => getServiceRoleKey()).toThrow(EnvError);

    process.env.SUPABASE_SECRET_KEY = "sb_secret_1";
    expect(getServiceRoleKey()).toBe("sb_secret_1");

    process.env.SUPABASE_SERVICE_ROLE_KEY = "service_role_1";
    expect(getServiceRoleKey()).toBe("service_role_1");
  });

  it("withholds GEMINI_API_KEY in production demo mode and returns null PayMongo when incomplete", () => {
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    process.env.GEMINI_API_KEY = "AIza-secret";
    vi.stubEnv("NODE_ENV", "production");

    expect(getGeminiEnv()).toEqual({
      apiKey: null,
      model: "gemini-3.8-flash",
      embeddingModel: "gemini-embedding-001",
    });

    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://proj.supabase.co";
    expect(getGeminiEnv().apiKey).toBe("AIza-secret");

    delete process.env.PAYMONGO_SECRET_KEY;
    delete process.env.PAYMONGO_WEBHOOK_SECRET;
    expect(getPayMongoEnv()).toBeNull();

    process.env.PAYMONGO_SECRET_KEY = "sk_test_1";
    expect(getPayMongoEnv()).toBeNull();

    process.env.PAYMONGO_WEBHOOK_SECRET = "whsk_test_1";
    expect(getPayMongoEnv()).toEqual({
      secretKey: "sk_test_1",
      webhookSecret: "whsk_test_1",
    });

    process.env.NEXT_PUBLIC_SITE_URL = "https://jurisforge.ph///";
    expect(getSiteUrl()).toBe("https://jurisforge.ph");
    vi.unstubAllEnvs();
  });
});

describe("middleware updateSession", () => {
  it("identifies public paths accurately", () => {
    expect(isPublicPath("/login")).toBe(true);
    expect(isPublicPath("/signup")).toBe(true);
    expect(isPublicPath("/reset-password")).toBe(true);
    expect(isPublicPath("/privacy")).toBe(true);
    expect(isPublicPath("/terms")).toBe(true);
    expect(isPublicPath("/auth/callback")).toBe(true);
    expect(isPublicPath("/auth/signout")).toBe(true);
    expect(isPublicPath("/manifest.webmanifest")).toBe(true);
    expect(isPublicPath("/.well-known/assetlinks.json")).toBe(true);
    expect(isPublicPath("/api/billing/paymongo/webhook")).toBe(true);
    expect(isPublicPath("/api/health")).toBe(true);
    expect(isPublicPath("/robots.txt")).toBe(true);
    expect(isPublicPath("/sitemap.xml")).toBe(true);

    expect(isPublicPath("/")).toBe(false);
    expect(isPublicPath("/subjects")).toBe(false);
    expect(isPublicPath("/api/me")).toBe(false);
    expect(isPublicPath("/api/exam/grade")).toBe(false);
  });

  it("passes straight through in demo mode and misconfigured live mode", async () => {
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    const demoRes = await updateSession(new NextRequest("http://localhost:3000/subjects"));
    expect(demoRes.status).toBe(200);
    expect(mockAuth.getClaims).not.toHaveBeenCalled();

    // URL set, key missing: should not crash
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://proj.supabase.co";
    delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    const misconfiguredRes = await updateSession(
      new NextRequest("http://localhost:3000/login")
    );
    expect(misconfiguredRes.status).toBe(200);
    expect(mockAuth.getClaims).not.toHaveBeenCalled();
  });

  it("redirects signed-out page requests to /login?next=<path> and returns 401 ApiErrorBody for /api/*", async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://proj.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_pub_1";
    mockAuth.getClaims.mockImplementation(async () => {
      lastSetAll?.(
        [{ name: "sb-refreshed", value: "1", options: { path: "/" } }],
        {
          "Cache-Control": "private, no-cache, no-store, must-revalidate, max-age=0",
          Expires: "0",
          Pragma: "no-cache",
        }
      );
      return { data: null, error: null };
    });

    const pageRes = await updateSession(
      new NextRequest("http://localhost:3000/subjects?tab=civil")
    );
    expect(pageRes.status).toBe(307);
    expect(pageRes.headers.get("location")).toBe(
      "http://localhost:3000/login?next=%2Fsubjects%3Ftab%3Dcivil"
    );
    expect(pageRes.cookies.get("sb-refreshed")?.value).toBe("1");
    expect(pageRes.headers.get("cache-control")).toContain("no-store");
    expect(pageRes.headers.get("pragma")).toBe("no-cache");

    const apiRes = await updateSession(
      new NextRequest("http://localhost:3000/api/me")
    );
    expect(apiRes.status).toBe(401);
    const json = await apiRes.json();
    expect(json).toEqual({
      error: {
        code: "unauthenticated",
        message: "Sign in to continue.",
        retryable: false,
      },
    });
    expect(apiRes.headers.get("cache-control")).toContain("no-store");
  });

  it("redirects signed-in users visiting /login or /signup to safe next or /", async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://proj.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_pub_1";
    mockAuth.getClaims.mockResolvedValue({
      data: { claims: { sub: "11111111-1111-4111-8111-111111111111" } },
      error: null,
    });

    const okNext = await updateSession(
      new NextRequest("http://localhost:3000/login?next=%2Fpractice-lab")
    );
    expect(okNext.status).toBe(307);
    expect(okNext.headers.get("location")).toBe(
      "http://localhost:3000/practice-lab"
    );

    const evilNext = await updateSession(
      new NextRequest("http://localhost:3000/signup?next=%2F%2Fevil.com")
    );
    expect(evilNext.status).toBe(307);
    expect(evilNext.headers.get("location")).toBe("http://localhost:3000/");
  });
});

describe("auth routes (/auth/callback and /auth/signout)", () => {
  it("handles PKCE code, token_hash confirmation, recovery -> /reset-password, and short error codes", async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://proj.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_pub_1";

    mockAuth.exchangeCodeForSession.mockResolvedValueOnce({ data: {}, error: null });
    const pkceRes = await callbackRoute.GET(
      new NextRequest("http://localhost:3000/auth/callback?code=abc&next=/subjects")
    );
    expect(pkceRes.status).toBe(307);
    expect(pkceRes.headers.get("location")).toBe("http://localhost:3000/subjects");

    mockAuth.verifyOtp.mockResolvedValueOnce({ data: {}, error: null });
    const recoveryRes = await callbackRoute.GET(
      new NextRequest(
        "http://localhost:3000/auth/callback?token_hash=tok123&type=recovery&next=/subjects"
      )
    );
    expect(recoveryRes.status).toBe(307);
    expect(recoveryRes.headers.get("location")).toBe(
      "http://localhost:3000/reset-password"
    );

    // Failures never leak raw provider error text
    mockAuth.exchangeCodeForSession.mockResolvedValueOnce({
      data: null,
      error: { message: "Sensitive internal GoTrue stack trace" },
    });
    const failRes = await callbackRoute.GET(
      new NextRequest("http://localhost:3000/auth/callback?code=bad")
    );
    expect(failRes.status).toBe(307);
    expect(failRes.headers.get("location")).toBe(
      "http://localhost:3000/login?error=auth_callback_failed"
    );
  });

  it("enforces POST-only and same-origin on /auth/signout", async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://proj.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_pub_1";
    mockAuth.signOut.mockResolvedValue({ error: null });

    expect("GET" in signoutRoute).toBe(false);

    // Cross-origin rejected with 403
    const crossOrigin = await signoutRoute.POST(
      new NextRequest("http://localhost:3000/auth/signout", {
        method: "POST",
        headers: { origin: "https://evil.example" },
      })
    );
    expect(crossOrigin.status).toBe(403);
    expect(mockAuth.signOut).not.toHaveBeenCalled();

    // Same-origin signs out and redirects 303 to /login
    const sameOrigin = await signoutRoute.POST(
      new NextRequest("http://localhost:3000/auth/signout", {
        method: "POST",
        headers: { origin: "http://localhost:3000" },
      })
    );
    expect(sameOrigin.status).toBe(303);
    expect(sameOrigin.headers.get("location")).toBe("http://localhost:3000/login");
    expect(mockAuth.signOut).toHaveBeenCalledTimes(1);
  });
});
