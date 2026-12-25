import { expect, test } from "@playwright/test";

/** A build made with Supabase settings and no session. Nothing may crash and nothing may leak. */

test("private pages lead to sign in and remember where the student was going", async ({ page }) => {
  await page.goto("/subjects");
  await page.waitForURL(/\/login/);
  expect(new URL(page.url()).searchParams.get("next")).toBe("/subjects");
  await expect(page.locator("h1").first()).toBeVisible();
});

test("public pages stay public", async ({ page }) => {
  for (const path of ["/login", "/signup", "/privacy", "/terms"]) {
    await page.goto(path);
    expect(new URL(page.url()).pathname).toBe(path);
    await expect(page.locator("h1").first()).toBeVisible();
  }
});

test("private API routes answer 401 without a session", async ({ request }) => {
  const id = "11111111-1111-4111-8111-111111111111";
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
      headers: { origin: new URL(test.info().project.use.baseURL ?? "http://localhost:3108").origin },
    });
    expect(response.status(), `${method} ${path}`).toBe(401);
    const body = await response.json();
    expect(body.error.code).toBe("unauthenticated");
    expect(JSON.stringify(body)).not.toMatch(/stack|node_modules|SUPABASE|PAYMONGO|GEMINI/);
  }
});

test("the payment webhook refuses unsigned calls", async ({ request }) => {
  const response = await request.post("/api/billing/paymongo/webhook", { data: { data: {} } });
  expect([401, 503]).toContain(response.status());
});
