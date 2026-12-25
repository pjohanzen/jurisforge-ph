import { defineConfig, devices } from "@playwright/test";

/**
 * Runs against a production build. Build first, then:
 *   npm run test:e2e            demo mode, no keys set
 *   npm run test:e2e:live       signed-out smoke test of a build made with Supabase settings
 */
const LIVE = process.env.E2E_MODE === "live";
const PORT = Number(process.env.E2E_PORT ?? (LIVE ? 3108 : 3107));
const baseURL = `http://localhost:${PORT}`;

/** Foldable cover screen, phones, tablet both ways, laptop. */
const VIEWPORTS = [
  { width: 344, height: 882, touch: true },
  { width: 360, height: 800, touch: true },
  { width: 412, height: 924, touch: true },
  { width: 768, height: 1024, touch: true },
  { width: 1024, height: 768, touch: true },
  { width: 1440, height: 900, touch: false },
];

const viewportUse = ({ width, height, touch }: (typeof VIEWPORTS)[number]) => ({
  ...devices["Desktop Chrome"],
  viewport: { width, height },
  hasTouch: touch,
  isMobile: touch,
});

const layoutProjects = VIEWPORTS.flatMap((viewport) =>
  (["light", "dark"] as const).map((theme) => ({
    name: `layout-${viewport.width}-${theme}`,
    testMatch: /layout\.spec\.ts/,
    use: viewportUse(viewport),
    metadata: { theme },
  }))
);

const journeyProjects = [VIEWPORTS[1], VIEWPORTS[3], VIEWPORTS[5]].map((viewport) => ({
  name: `journey-${viewport.width}`,
  testMatch: /journey.*\.spec\.ts/,
  use: viewportUse(viewport),
}));

export default defineConfig({
  testDir: "tests/e2e",
  outputDir: "test-results",
  fullyParallel: true,
  // The build machine has 8 GB of memory. Raise this in CI.
  workers: Number(process.env.E2E_WORKERS ?? 2),
  timeout: 45_000,
  expect: { timeout: 10_000 },
  reporter: [["list"], ["json", { outputFile: "test-results/report.json" }]],
  use: {
    baseURL,
    timezoneId: "Asia/Manila",
    locale: "en-PH",
    screenshot: "only-on-failure",
    trace: "off",
  },
  projects: LIVE
    ? [
        {
          name: "live-signed-out",
          testMatch: /live-signed-out\.spec\.ts/,
          use: viewportUse(VIEWPORTS[5]),
        },
      ]
    : [...layoutProjects, ...journeyProjects],
  webServer: {
    command: `npx next start -p ${PORT}`,
    url: `${baseURL}/manifest.webmanifest`,
    reuseExistingServer: true,
    timeout: 60_000,
  },
});
