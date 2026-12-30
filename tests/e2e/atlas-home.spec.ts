import { expect, test, type Page } from "@playwright/test";
import { completeLab } from "../../src/engine/xp";
import { createFreshProgress } from "../../src/storage/progress";
import { PROGRESS_KEY } from "./helpers";

/**
 * Home: the atlas plate and the gazetteer. The plate's labels stay legible
 * and apart, the gazetteer lists the route with named 44px targets, and a
 * returning visitor's reload does not move the page under them.
 */

async function seed(page: Page): Promise<void> {
  const ids = [..."12345678"].map((n) => `w1-l${n}`);
  const save = ids.reduce(
    (p, id) => completeLab(p, id, 1).progress,
    createFreshProgress(new Date("2026-12-07T00:00:00.000Z")),
  );
  for (const id of ids) {
    save.levels[id] = { ...save.levels[id], challengePassed: true, status: "completed" };
  }
  save.bossesPassed = ["world-01"];
  await page.addInitScript(
    ([key, value]) => window.localStorage.setItem(key, value),
    [PROGRESS_KEY, JSON.stringify(save)],
  );
}

type Box = { x: number; y: number; width: number; height: number };
const overlap = (a: Box, b: Box) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

for (const [width, height] of [
  [1440, 900],
  [1024, 768],
]) {
  for (const returning of [false, true]) {
    test(`plate labels stay apart at ${width} wide (${returning ? "returning" : "fresh"})`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height });
      if (returning) await seed(page);
      await page.goto("");
      await expect(page.locator(".gq-atlas__cart .gq-cta")).toBeVisible();
      await page.evaluate(() => document.fonts.ready);

      const links = page.getByRole("navigation", { name: "Chart of territories" }).getByRole("link");
      await expect(links).toHaveCount(6);
      const cartouche = (await page.locator(".gq-atlas__cart").boundingBox())!;
      const boxes: Box[] = [];
      for (const link of await links.all()) boxes.push((await link.boundingBox())!);

      boxes.forEach((box, i) => {
        expect(box.height).toBeGreaterThanOrEqual(44);
        expect(overlap(box, cartouche), `label ${i + 1} under the cartouche`).toBe(false);
        boxes.slice(i + 1).forEach((other, j) => {
          expect(overlap(box, other), `labels ${i + 1} and ${i + j + 2} collide`).toBe(false);
        });
        if (width === 1440) {
          expect(box.x).toBeGreaterThanOrEqual(0);
          expect(box.x + box.width).toBeLessThanOrEqual(width);
          expect(box.y + box.height).toBeLessThanOrEqual(height);
        }
      });
    });
  }
}

test("the gazetteer lists the route with named 44px waypoint targets", async ({ page }) => {
  await seed(page);
  await page.goto("");
  const list = page.getByRole("list", { name: "Territories along the route" });
  await expect(list.getByRole("heading", { level: 2 })).toHaveText([
    "The Token Coast",
    "The Script Terraces",
    "The Vector Archipelago",
    "The Toolworks Highlands",
    "The Observatory Plateau",
    "The Deep Latent",
  ]);

  const waypoints = list.getByRole("link", { name: /waypoint \d/i });
  await expect(waypoints.first()).toBeVisible();
  for (const link of await waypoints.all()) {
    await expect(link).toHaveAccessibleName(/ — \S+/);
    const box = (await link.boundingBox())!;
    expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44 - 0.01);
  }
});

test("nothing on the plate moves under reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await seed(page);
  await page.goto("");
  await expect(page.locator(".gq-atlas__cart .gq-cta")).toBeVisible();
  await page.waitForLoadState("networkidle");
  const plate = page.locator(".gq-atlas-frame");
  const first = await plate.screenshot();
  await page.waitForTimeout(1000);
  expect((await plate.screenshot()).equals(first)).toBe(true);
});

test("the home page never scrolls sideways", async ({ page }) => {
  await seed(page);
  for (const width of [375, 390, 768, 1023, 1024, 1440]) {
    for (const colorScheme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme });
      await page.setViewportSize({ width, height: 844 });
      await page.goto("");
      await expect(page.locator("#current-waypoint")).toHaveCount(1);
      const spill = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(spill, `${width}px ${colorScheme}`).toBeLessThanOrEqual(0);
    }
  }
});

test.describe("reload with a restored scroll position", () => {
  // Route interception below must see every request.
  test.use({ serviceWorkers: "block" });

  for (const width of [390, 768]) {
    test(`does not shift the layout at ${width} wide`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      await seed(page);
      await page.addInitScript(() => {
        const w = window as unknown as { shift: number };
        w.shift = 0;
        new PerformanceObserver((entries) => {
          for (const e of entries.getEntries() as unknown as {
            value: number;
            hadRecentInput: boolean;
          }[]) {
            if (!e.hadRecentInput) w.shift += e.value;
          }
        }).observe({ type: "layout-shift", buffered: true });
      });
      // Slow scripts keep the loading frame on screen long enough to be seen.
      await page.route("**/*.js", async (route) => {
        await new Promise((resolve) => setTimeout(resolve, 300));
        await route.continue();
      });
      const loaded = page.getByRole("link", { name: /^Waypoint 1: / }).first();

      await page.goto("");
      await expect(loaded).toBeVisible();
      await page.evaluate(() => window.scrollTo({ top: 1600, behavior: "instant" }));
      await page.reload();
      await expect(loaded).toBeVisible();
      await page.waitForTimeout(800);

      const shift = await page.evaluate(() => (window as unknown as { shift: number }).shift);
      expect(shift).toBeLessThan(0.1);
    });
  }
});
