import { test, expect, type Page } from "@playwright/test";
import { PROGRESS_KEY } from "./helpers";

/**
 * The record pages (Profile, Placement, chart card, not-found): their
 * structure holds, controls stay reachable and big enough to tap, and
 * nothing overflows the viewport.
 */
const NOW = "2026-12-28T12:00:00.000Z";

async function seedFirstTerritory(page: Page): Promise<void> {
  const done = {
    status: "completed",
    labCompleted: true,
    challengePassed: true,
    bestScore01: 0.9,
    attempts: 1,
    completedAt: NOW,
  };
  const save = {
    version: 1,
    createdAt: NOW,
    updatedAt: NOW,
    xp: 140,
    lifetimeXp: 640,
    levels: Object.fromEntries(
      [1, 2, 3, 4, 5, 6, 7, 8].map((n) => [`w1-l${n}`, done]),
    ),
    bossesPassed: ["world-01"],
    placement: null,
    streak: {
      lastActivityDate: "2026-12-28",
      current: 3,
      longest: 9,
      freezesBanked: 1,
      freezesUsed: [],
    },
    badges: { "boss-world-01": NOW },
    hintsUsed: {},
    leitner: {},
    settings: {
      theme: "system",
      reducedMotion: null,
      realModelOptIn: false,
      sound: "off",
    },
    modelCache: { embedding: "none", sizeBytes: null, cachedAt: null },
    lastExportAt: null,
  };
  await page.addInitScript(([key, value]) => localStorage.setItem(key, value), [
    PROGRESS_KEY,
    JSON.stringify(save),
  ] as const);
}

async function expectNoOverflow(page: Page): Promise<void> {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
}

test("profile opens only the territory in progress, and grades work by keyboard", async ({
  page,
}) => {
  await page.goto("profile");
  await expect(
    page.getByRole("heading", { level: 1, name: "Profile" }),
  ).toBeVisible();
  const open = page.locator("main details[open]");
  await expect(open).toHaveCount(1);
  await expect(open).toContainText("The Token Coast");

  for (const summary of await page.locator("main summary").all()) {
    const box = await summary.boundingBox();
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
  }
  await page.locator("main summary").nth(1).focus();
  await page.keyboard.press("Enter");
  await expect(open).toHaveCount(2);
  await expectNoOverflow(page);
});

test("seals say in their names whether they are earned", async ({ page }) => {
  await seedFirstTerritory(page);
  await page.goto("profile");
  await expect(
    page.getByRole("img", { name: /Boss Down, Stamped/ }),
  ).toHaveCount(1);
  await expect(
    page.getByRole("img", { name: /Not yet surveyed/ }).first(),
  ).toBeVisible();
  await expect(page.locator('main [aria-current="true"]')).toHaveCount(1);
});

test("the save file exports, and reset still asks first", async ({ page }) => {
  await seedFirstTerritory(page);
  await page.goto("profile");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export progress file" }).click();
  expect((await download).suggestedFilename()).toMatch(/\.json$/);

  await page.getByRole("button", { name: "Reset progress…" }).click();
  await expect(
    page.getByRole("button", { name: "Confirm reset — start a fresh chart" }),
  ).toBeVisible();
});

test("a locked placement page lists the trials by territory", async ({
  page,
}) => {
  await page.goto("placement");
  await expect(
    page.getByRole("heading", { name: "The itinerary" }),
  ).toBeVisible();
  const trials = page
    .getByRole("listitem")
    .filter({ hasText: "Gatekeeper trial" });
  await expect(trials).toHaveCount(5);
  await expect(trials.first()).toContainText("The Token Coast");
  await expectNoOverflow(page);
});

test("the chart card keeps its three actions beside the sheet", async ({
  page,
}) => {
  await seedFirstTerritory(page);
  await page.goto("card");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download PNG" }).click();
  expect((await download).suggestedFilename()).toMatch(/\.png$/);
  await expect(
    page.getByRole("button", { name: "Copy chart link" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Copy progress JSON" }),
  ).toBeVisible();
  await expectNoOverflow(page);
});

test("the not-found sheet leads back to the Atlas", async ({ page }) => {
  await page.goto("no/such/waypoint");
  await expectNoOverflow(page);
  await page.getByRole("link", { name: "Return to the Atlas" }).click();
  await expect(page).toHaveURL(/\/GenAI-quest\/$/);
});
