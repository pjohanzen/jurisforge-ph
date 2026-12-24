import type { Page } from "@playwright/test";
import { PROFILE, expect, reviewedAttempt, seed, storedStudy, test, watchErrors } from "./fixtures";

const ANSWER =
  "No. Under Article 1159 of the Civil Code, obligations arising from contracts have the force of law between the parties. " +
  "Here, the buyer paid the price in full and the seller refused to deliver on the agreed date, so the seller breached the contract. " +
  "Therefore, the buyer may demand specific performance or rescission with damages.";

const onlyProfile = { ...storedStudy, attempts: [], sprints: [], flaggedQuestionIds: [], profile: PROFILE };

async function showAnswerPane(page: Page) {
  await expect(page.locator("h1")).toBeVisible();
  const tab = page.getByRole("button", { name: /^Write Answer/ });
  if (await tab.isVisible()) await tab.click();
}

async function writeAnswer(page: Page, text: string) {
  await showAnswerPane(page);
  const editor = page.getByRole("textbox", { name: "Your answer" });
  await editor.click();
  await page.keyboard.insertText(text);
  await expect(editor).toContainText(text.slice(-40));
}

async function submit(page: Page) {
  await page.getByRole("button", { name: "Submit", exact: true }).click();
  await page.getByRole("button", { name: "Submit answer" }).click();
}

test("write, reload, submit, review, rewrite and find it in history", async ({ page }) => {
  const errors = watchErrors(page);
  await seed(page, { study: onlyProfile });
  await page.goto("/exam/civil-004");
  await writeAnswer(page, ANSWER);

  await page.reload();
  await showAnswerPane(page);
  await expect(page.getByRole("textbox", { name: "Your answer" })).toContainText("force of law");

  await submit(page);
  await page.waitForURL(/\/review\//, { timeout: 20_000 });
  await expect(page.getByRole("heading", { name: "Examiner's Diagnostic Report" })).toBeVisible();
  await expect(page.getByText("Demo check only.", { exact: false })).toBeVisible();
  const firstReview = page.url();

  const rewrite = page.getByRole("textbox", { name: "Revised answer" });
  await rewrite.fill(`${ANSWER} The seller's claim that notarization was required has no basis, because a sale is perfected by consent.`);
  await page.getByRole("button", { name: /Re-grade rewrite/ }).click();
  await page.waitForURL((url) => /\/review\//.test(url.href) && url.href !== firstReview, { timeout: 20_000 });

  await page.goto(firstReview);
  await expect(page.getByRole("heading", { name: "Examiner's Diagnostic Report" })).toBeVisible();

  const saved = await page.evaluate(
    () => JSON.parse(localStorage.getItem("jurisforge-study-v4:local") ?? "{}").attempts.length
  );
  expect(saved).toBe(2);
  expect(errors).toEqual([]);
});

test("a failed grade keeps the essay, and the retry reuses the same attempt", async ({ page }) => {
  await seed(page, { study: onlyProfile });
  const ids: string[] = [];
  let fail = true;
  await page.route("**/api/exam/grade", async (route) => {
    ids.push(route.request().postDataJSON().attemptId);
    if (fail) return route.abort("connectionfailed");
    return route.continue();
  });

  await page.goto("/exam/civil-004");
  await writeAnswer(page, ANSWER);
  await submit(page);
  await expect(page.getByText("Not graded. Your answer is safe here.")).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Your answer" })).toContainText("force of law");

  fail = false;
  await page.getByRole("button", { name: /try again/i }).click();
  await page.waitForURL(/\/review\//, { timeout: 20_000 });
  expect(ids).toHaveLength(2);
  expect(ids[0]).toBe(ids[1]);
});

test("reaching the daily limit offers an upgrade and keeps the essay", async ({ page }) => {
  await seed(page, { study: onlyProfile });
  await page.route("**/api/exam/grade", (route) =>
    route.fulfill({
      status: 429,
      json: {
        error: {
          code: "quota_exceeded",
          message: "You have used all 6 free essay grades for today.",
          retryable: false,
          kind: "essay_grade",
          used: 6,
          limit: 6,
          resetAt: new Date(Date.now() + 3_600_000).toISOString(),
        },
      },
    })
  );
  await page.goto("/exam/civil-004");
  await writeAnswer(page, ANSWER);
  await submit(page);
  const upgrade = page.locator('[role="dialog"]:not([inert])');
  await expect(upgrade).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("textbox", { name: "Your answer" })).toContainText("force of law");
});

test("time running out asks for submission and keeps the text", async ({ page }) => {
  await seed(page, { study: onlyProfile });
  await page.clock.install();
  await page.goto("/exam/civil-004");
  await writeAnswer(page, ANSWER);
  await page.clock.fastForward("12:30");
  await expect(page.getByRole("dialog", { name: "Time is up" })).toBeVisible();
  await page.getByRole("button", { name: "Keep writing" }).click();
  await expect(page.getByRole("textbox", { name: "Your answer" })).toContainText("force of law");
});

test("codals are locked in Bar Mode and open after switching to Practice Mode", async ({ page }) => {
  await seed(page, { study: onlyProfile });
  await page.goto("/exam/civil-004");
  await page.getByTitle("Codals locked in Bar Mode").click();
  const drawer = page.getByRole("dialog", { name: "Philippine Codal Library" });
  await expect(drawer.getByRole("textbox")).toHaveCount(0);
  await drawer.getByRole("button", { name: "Switch to Practice Mode" }).click();
  await drawer.getByRole("textbox", { name: "Search codals" }).fill("1544");
  await expect(drawer.getByText("1544").first()).toBeVisible();
});

test("an official question names its source and claims no official answer", async ({ page }) => {
  await seed(page, { study: onlyProfile });
  await page.goto("/exam/sc-2026-civil-01");
  await expect(page.getByRole("link", { name: /Official questionnaire/ })).toHaveAttribute(
    "href",
    /^https:\/\/sc\.judiciary\.gov\.ph\//
  );
  await expect(page.getByText("The Court publishes no official answer.")).toBeVisible();
});

test("unknown question, review and sprint links explain themselves", async ({ page }) => {
  await seed(page, { study: onlyProfile });
  for (const path of [
    "/exam/no-such-question",
    "/review/99999999-9999-4999-8999-999999999999",
    "/sprint/99999999-9999-4999-8999-999999999999",
  ]) {
    await page.goto(path);
    await expect(page.getByText(/could not find|not find/i).first()).toBeVisible();
  }
});

test("a saved review survives a reload", async ({ page }) => {
  await seed(page, { study: storedStudy });
  await page.goto(`/review/${reviewedAttempt.id}`);
  await page.reload();
  await expect(page.getByRole("textbox", { name: "Revised answer" })).toHaveValue(reviewedAttempt.answer);
});
