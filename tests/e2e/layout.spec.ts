import AxeBuilder from "@axe-core/playwright";
import { auditLayout } from "./audit";
import {
  expect,
  finishedMock,
  openMock,
  reviewedAttempt,
  seed,
  storedStudy,
  test,
  watchErrors,
} from "./fixtures";

const ROUTES = [
  "/",
  "/subjects",
  "/practice-lab",
  "/progress",
  "/history",
  "/settings",
  "/upgrade",
  "/login",
  "/signup",
  "/reset-password",
  "/privacy",
  "/terms",
  "/exam/civil-004",
  "/exam/sc-2026-civil-01",
  "/exam/civil-004?mode=LAW_SCHOOL",
  `/review/${reviewedAttempt.id}`,
  `/sprint/${openMock.id}`,
  `/sprint/${finishedMock.id}/review`,
  "/this-page-does-not-exist",
];

for (const route of ROUTES) {
  test(`layout ${route}`, async ({ page, hasTouch }, info) => {
    const theme = info.project.metadata.theme as "light" | "dark";
    const errors = watchErrors(page);
    await seed(page, { study: storedStudy, theme });
    await page.goto(route);
    await page.waitForLoadState("networkidle");
    await expect(page.locator("h1").first()).toBeVisible();
    await expect(page.locator("html")).toHaveClass(theme === "dark" ? /dark/ : /^(?!.*\bdark\b)/);

    const problems = (await auditLayout(page, Boolean(hasTouch))).map(
      (p) => `${p.rule}: ${p.detail}`
    );
    const axe = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    for (const violation of axe.violations) {
      for (const node of violation.nodes.slice(0, 6)) {
        problems.push(`axe ${violation.id}: ${node.target.join(" ")} ${node.html.slice(0, 120)}`);
      }
    }
    const missing = route === "/this-page-does-not-exist";
    problems.push(...errors.filter((e) => !(missing && e.includes("404"))));

    if (process.env.E2E_SHOTS) {
      const name = `${info.project.name}${route.replace(/[^a-z0-9]+/gi, "_")}.png`;
      await page.screenshot({ path: `test-results/shots/${name}`, fullPage: false });
    }
    expect(problems).toEqual([]);
  });
}
