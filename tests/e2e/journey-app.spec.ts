import type { Page } from "@playwright/test";
import { expect, seed, storedStudy, test, watchErrors } from "./fixtures";

const cat = (page: Page) => page.getByRole("button", { name: /^Codal Cat study companion/ });
const popover = (page: Page) => page.getByRole("dialog", { name: "Codal Cat study companion menu" });

async function insideViewport(page: Page, box: { x: number; y: number; width: number; height: number } | null) {
  const size = page.viewportSize();
  expect(box).not.toBeNull();
  expect(size).not.toBeNull();
  expect(box!.x).toBeGreaterThanOrEqual(-1);
  expect(box!.y).toBeGreaterThanOrEqual(-1);
  expect(box!.x + box!.width).toBeLessThanOrEqual(size!.width + 1);
  expect(box!.y + box!.height).toBeLessThanOrEqual(size!.height + 1);
}

test("a new student can finish setup, and it stays finished", async ({ page }) => {
  const errors = watchErrors(page);
  await seed(page);
  await page.goto("/");
  const setup = page.getByRole("dialog", { name: "Set up your workbench" });
  await expect(setup).toBeVisible();
  await setup.getByText("Law student").click();
  await setup.getByText("2L", { exact: true }).click();
  await setup.getByRole("button", { name: "Continue" }).click();
  await setup.getByText("3 essays").click();
  await setup.getByRole("button", { name: "Continue" }).click();
  await setup.getByRole("textbox").fill("Ana");
  await setup.getByRole("button", { name: "Save preferences" }).click();
  await expect(setup).toHaveCount(0);
  await page.reload();
  await expect(page.locator("h1").first()).toBeVisible();
  await expect(setup).toHaveCount(0);
  await expect(page.getByText("Welcome back, Ana")).toBeVisible();
  expect(errors).toEqual([]);
});

test("the cat opens one floating menu without dimming the page, and can be dragged", async ({ page }) => {
  await seed(page, { study: storedStudy });
  await page.goto("/subjects");
  await expect(cat(page)).toHaveCount(1);
  await insideViewport(page, await cat(page).boundingBox());

  await cat(page).click();
  await expect(popover(page)).toHaveCount(1);
  await expect(popover(page)).toBeVisible();
  await page.waitForTimeout(500);
  await insideViewport(page, await popover(page).boundingBox());
  const dimmed = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>("div")].some((el) => {
      const style = getComputedStyle(el);
      const rect = el.getBoundingClientRect();
      const alpha = Number(style.backgroundColor.match(/rgba\(.*, ([\d.]+)\)/)?.[1] ?? 0);
      return (
        style.position === "fixed" &&
        rect.width >= innerWidth &&
        rect.height >= innerHeight &&
        alpha > 0.05
      );
    })
  );
  expect(dimmed).toBe(false);
  await page.keyboard.press("Escape");
  await expect(popover(page)).toHaveCount(0);

  const before = (await cat(page).boundingBox())!;
  await page.mouse.move(before.x + before.width / 2, before.y + before.height / 2);
  await page.mouse.down();
  await page.mouse.move(120, 300, { steps: 8 });
  await page.mouse.up();
  await expect
    .poll(async () => Math.abs((await cat(page).boundingBox())!.y - before.y))
    .toBeGreaterThan(40);
  await insideViewport(page, await cat(page).boundingBox());
});

test("the cat can be hidden, and stays hidden", async ({ page }) => {
  await seed(page, { study: storedStudy });
  await page.goto("/settings");
  await page.getByRole("switch", { name: "Codal Cat" }).click();
  await expect(cat(page)).toHaveCount(0);
  await page.goto("/subjects");
  await expect(page.locator("h1").first()).toBeVisible();
  await expect(cat(page)).toHaveCount(0);
});

test("settings are kept after a reload", async ({ page }) => {
  await seed(page, { study: storedStudy });
  await page.goto("/settings");
  const name = page.getByRole("textbox", { name: "Name" });
  await name.fill("Maria");
  await name.blur();
  await page.locator('main [role="radio"]', { hasText: "Dark" }).click();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await page.reload();
  await expect(name).toHaveValue("Maria");
  await expect(page.locator("html")).toHaveClass(/dark/);
});

test("every main page is reachable from the navigation", async ({ page }) => {
  const errors = watchErrors(page);
  await seed(page, { study: storedStudy });
  await page.goto("/");
  for (const [label, path] of [
    ["Subjects", "/subjects"],
    ["Practice Lab", "/practice-lab"],
    ["Progress", "/progress"],
    ["History", "/history"],
  ]) {
    await page.locator(`nav a[href="${path}"]:visible`).first().click();
    await page.waitForURL(`**${path}`);
    await expect(page.locator("h1").first(), label).toBeVisible();
  }
  expect(errors).toEqual([]);
});

test("the app can be installed: manifest, icons and mascot files load", async ({ page, request }) => {
  const manifest = await (await request.get("/manifest.webmanifest")).json();
  expect(manifest.id).toBe("/");
  expect(manifest.display).toBe("standalone");
  const sizes = manifest.icons.map((i: { sizes: string; purpose?: string }) => `${i.sizes} ${i.purpose ?? "any"}`);
  expect(sizes).toEqual(expect.arrayContaining(["192x192 any", "512x512 any", "512x512 maskable"]));
  for (const icon of manifest.icons) {
    const response = await request.get(icon.src);
    expect(response.status(), icon.src).toBe(200);
    expect(response.headers()["content-type"]).toContain("image/png");
  }
  await page.goto("/privacy");
  await expect(page.locator('meta[name="viewport"]')).toHaveAttribute("content", /width=device-width/);
  await expect(page.locator('meta[name="theme-color"]').first()).toBeAttached();
});
