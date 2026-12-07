import { defineConfig, devices } from "@playwright/test";

/**
 * M1-T11 — Playwright E2E against the PRODUCTION build.
 *
 * The suite never runs against `vite dev`: it builds the app and serves
 * `dist/` with `vite preview`, so what is tested is what ships —
 * including the service worker, the precache, and the /GenAI-quest/
 * base path (case-sensitive, architecture §3).
 *
 * Determinism rules:
 * - one worker, no retries locally (a retry that passes is a bug report,
 *   not a green run); CI may retry once to absorb runner noise;
 * - every test gets a fresh browser context (fresh localStorage), so
 *   progress is either played through for real or seeded explicitly —
 *   never inherited from another test;
 * - the golden path uses real interactions end to end.
 */
export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 90_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL: "http://localhost:4173/GenAI-quest/",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "phone",
      use: { ...devices["Pixel 7"] },
    },
    {
      name: "desktop",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 } },
    },
  ],
  webServer: {
    command: "npm run build && npm run preview -- --port 4173 --strictPort",
    url: "http://localhost:4173/GenAI-quest/",
    reuseExistingServer: !process.env.CI,
    timeout: 300_000,
  },
});
