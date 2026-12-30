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

for (const width of [320, 390, 1440]) {
  for (const route of ["placement", "profile"]) {
    test(`${route} loads without layout shift at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      await page.addInitScript(() => {
        const w = window as unknown as { cls: number };
        w.cls = 0;
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            const shift = entry as unknown as { value: number; hadRecentInput: boolean };
            if (!shift.hadRecentInput) w.cls += shift.value;
          }
        }).observe({ type: "layout-shift", buffered: true });
      });
      await page.goto(route);
      await expect(page.locator("main .gq-section").first()).toBeVisible();
      await page.waitForLoadState("networkidle");
      const cls = await page.evaluate(() => (window as unknown as { cls: number }).cls);
      expect(cls).toBeLessThan(0.05);
    });
  }
}

test("survey seals stay inside their plots at 320px", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await seedFirstTerritory(page);
  await page.goto("profile");
  await expect(page.locator(".rec-pair").first()).toBeVisible();
  const spilled = await page.locator(".rec-pair").evaluateAll((pairs) =>
    pairs.filter((pair) => {
      const bounds = pair.getBoundingClientRect();
      const boxes = [...pair.querySelectorAll(".rec-stamp, .rec-mono")].map((el) => {
        const range = document.createRange();
        range.selectNodeContents(el);
        return el.matches(".rec-mono") ? range.getBoundingClientRect() : el.getBoundingClientRect();
      });
      const outside = boxes.some((b) => b.left < bounds.left - 0.5 || b.right > bounds.right + 0.5);
      const overlap = boxes.some((a, i) =>
        boxes.slice(i + 1).some(
          (b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom,
        ),
      );
      return outside || overlap;
    }).length,
  );
  expect(spilled).toBe(0);
});

test("an exported save file imports back after a reset", async ({ page }, testInfo) => {
  await seedFirstTerritory(page);
  await page.goto("profile");
  const lifetime = () =>
    page.evaluate(
      (key) => JSON.parse(localStorage.getItem(key) ?? "{}").lifetimeXp as number,
      PROGRESS_KEY,
    );
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export progress file" }).click();
  const file = testInfo.outputPath("progress.json");
  await (await download).saveAs(file);

  await page.getByRole("button", { name: "Reset progress…" }).click();
  await page.locator(".rec-btn--confirm").click();
  await expect.poll(lifetime).toBe(0);

  await page.getByLabel("Choose a progress file to import").setInputFiles(file);
  await expect.poll(lifetime).toBe(640);
});
