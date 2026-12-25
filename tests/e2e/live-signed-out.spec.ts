import { expect, test, type Page } from "@playwright/test";

/** A build made with Supabase settings and no session. Nothing may crash and nothing may leak. */

const PRIVATE_PATHS = [
  "/",
  "/subjects",
  "/history",
  "/progress",
  "/practice-lab",
  "/settings",
  "/upgrade",
  "/exam/civil_004",
];

const PUBLIC_PAGES = [
  "/login",
  "/signup",
  "/reset-password",
  "/privacy",
  "/terms",
];

const PUBLIC_ENDPOINTS = [
  "/manifest.webmanifest",
  "/icon.png",
  "/api/health",
  "/.well-known/assetlinks.json",
  "/robots.txt",
  "/sitemap.xml",
];

const MUTATING_API = [
  "/api/exam/grade",
  "/api/practice-lab/generate",
  "/api/sessions",
];

declare global {
  interface Window {
    __cspViolations?: Array<{
      directive: string;
      blockedURI: string;
      sourceFile: string;
    }>;
  }
}

async function installCspCollector(page: Page): Promise<void> {
  await page.addInitScript(() => {
    window.__cspViolations = [];
    document.addEventListener("securitypolicyviolation", (event) => {
      window.__cspViolations?.push({
        directive: event.violatedDirective,
        blockedURI: event.blockedURI,
        sourceFile: event.sourceFile,
      });
    });
  });
}

function expectCleanApiError(raw: string, body: { error: Record<string, unknown> }) {
  expect(typeof body.error).toBe("object");
  expect(typeof body.error.code).toBe("string");
  expect(typeof body.error.message).toBe("string");
  expect(typeof body.error.retryable).toBe("boolean");
  expect(raw).not.toMatch(/stack|node_modules|\bat\s+\S+\s+\(/);
  expect(raw).not.toMatch(/SUPABASE|PAYMONGO|GEMINI|placeholder-anon-key|placeholder-project/);
}

test("private pages lead to sign in and remember where the student was going", async ({ page }) => {
  for (const path of PRIVATE_PATHS) {
    await page.goto(path);
    await page.waitForURL(/\/login/);
    const url = new URL(page.url());
    expect(url.pathname, path).toBe("/login");
    const next = url.searchParams.get("next");
    expect(next, `${path} next`).toBeTruthy();
    expect(next!.startsWith("/"), path).toBe(true);
    expect(next!.startsWith("//"), path).toBe(false);
    expect(next!.includes("\\"), path).toBe(false);
    expect(next!, path).not.toMatch(/[\u0000-\u001F\u007F]/);
    expect(next, path).toBe(path);
    await expect(page.locator("h1").first()).toBeVisible();
  }
});

test("public pages stay public", async ({ page }) => {
  for (const path of PUBLIC_PAGES) {
    const response = await page.goto(path);
    expect(response?.status(), path).toBe(200);
    expect(new URL(page.url()).pathname).toBe(path);
    await expect(page.locator("h1").first()).toBeVisible();
  }
});

test("public metadata, manifest, icons and health respond 200", async ({ request }) => {
  for (const path of PUBLIC_ENDPOINTS) {
    const response = await request.get(path, { maxRedirects: 0 });
    expect(response.status(), path).toBe(200);
  }
});

test("health check reports live mode without exposing secret values", async ({ request }) => {
  const response = await request.get("/api/health", { maxRedirects: 0 });
  expect(response.status()).toBe(200);
  expect(response.headers()["cache-control"]).toContain("no-store");
  const text = await response.text();
  expect(text).not.toMatch(/placeholder-anon-key|placeholder-project/);
  expect(text).not.toMatch(
    /SERVICE_ROLE|GEMINI_API_KEY|PAYMONGO_SECRET|sk_(?:test|live)_|AIza[0-9A-Za-z_-]{10,}|eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/
  );
  const body = JSON.parse(text) as {
    ok: boolean;
    checks: { mode: string; env: Record<string, string> };
  };
  expect(body.ok).toBe(true);
  expect(body.checks.mode).toBe("live");
  for (const value of Object.values(body.checks.env)) {
    expect(["configured", "missing"]).toContain(value);
  }
});

test("private API routes answer 401 without a session", async ({ request, baseURL }) => {
  const id = "11111111-1111-4111-8111-111111111111";
  const origin = new URL(baseURL ?? "http://localhost:3108").origin;
  const calls: [string, string][] = [
    ["GET", "/api/me/library"],
    ["PATCH", "/api/me"],
    ["DELETE", "/api/account"],
    ["POST", "/api/exam/grade"],
    ["POST", "/api/exam/generate"],
    ["POST", "/api/practice-lab/generate"],
    ["POST", "/api/sessions"],
    ["PATCH", `/api/sessions/${id}`],
    ["PATCH", `/api/essays/${id}`],
    ["PATCH", `/api/study-packs/${id}`],
    ["POST", "/api/billing/paymongo/checkout"],
  ];
  for (const [method, path] of calls) {
    const response = await request.fetch(path, {
      method,
      data: method === "GET" ? undefined : {},
      headers: { origin },
    });
    expect(response.status(), `${method} ${path}`).toBe(401);
    expect(response.headers()["content-type"] ?? "").toContain("application/json");
    const raw = await response.text();
    const body = JSON.parse(raw) as { error: Record<string, unknown> };
    expect(body.error.code).toBe("unauthenticated");
    expect(body.error.retryable).toBe(false);
    expectCleanApiError(raw, body);
  }
});

test("mutating API routes without a session return 401 JSON and no stack trace", async ({
  request,
  baseURL,
}) => {
  const origin = new URL(baseURL ?? "http://localhost:3108").origin;
  for (const path of MUTATING_API) {
    const response = await request.post(path, {
      data: {},
      headers: { origin },
    });
    expect(response.status(), path).toBe(401);
    expect(response.headers()["content-type"] ?? "").toContain("application/json");
    const raw = await response.text();
    const body = JSON.parse(raw) as { error: Record<string, unknown> };
    expect(body.error.code, path).toBe("unauthenticated");
    expect(body.error.retryable, path).toBe(false);
    expectCleanApiError(raw, body);
  }
});

test("cross-origin mutating API calls are refused with 403", async ({ request }) => {
  for (const path of MUTATING_API) {
    const response = await request.post(path, {
      data: {},
      headers: { origin: "https://evil.example" },
    });
    expect(response.status(), path).toBe(403);
    expect(response.headers()["content-type"] ?? "").toContain("application/json");
    const raw = await response.text();
    const body = JSON.parse(raw) as { error: Record<string, unknown> };
    expect(body.error.code, path).toBe("forbidden");
    expect(body.error.retryable, path).toBe(false);
    expectCleanApiError(raw, body);
  }
});

test("the payment webhook refuses unsigned calls", async ({ request }) => {
  const response = await request.post("/api/billing/paymongo/webhook", { data: { data: {} } });
  expect([401, 503]).toContain(response.status());
});

test("login and signup render without CSP violations, console errors or demo banner", async ({
  page,
}) => {
  const consoleErrors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") {
      consoleErrors.push(message.text());
    }
  });
  page.on("pageerror", (error) => {
    consoleErrors.push(`pageerror: ${error.message}`);
  });
  await installCspCollector(page);

  for (const path of ["/login", "/signup"]) {
    consoleErrors.length = 0;
    await page.goto(path);
    await page.waitForLoadState("networkidle");

    await expect(page.locator('input[type="email"]').first(), path).toBeVisible();
    await expect(page.locator('input[type="password"]').first(), path).toBeVisible();
    await expect(page.locator('form button[type="submit"]').first(), path).toBeVisible();
    await expect(
      page.getByRole("button", { name: /Continue with Google/i }),
      path
    ).toBeVisible();

    await expect(page.getByText("Accounts are not set up on this copy")).toHaveCount(0);
    await expect(page.getByText("Authentication setup incomplete")).toHaveCount(0);

    const violations = await page.evaluate(() => window.__cspViolations ?? []);
    expect(violations, `${path} CSP violations: ${JSON.stringify(violations)}`).toEqual([]);
    expect(consoleErrors, `${path} console errors: ${consoleErrors.join(" | ")}`).toEqual([]);
  }
});
