import { test, expect, type Page } from "@playwright/test";
import { PROGRESS_KEY } from "./helpers";

/**
 * World pages: the header plate (landform and stations) and the two survey
 * columns below it. Geometry is checked on the rendered page, so the spec
 * sets its own viewport and runs once, in the desktop project.
 */
const WORLDS = [1, 2, 3, 4, 5, 6];

test.skip(({ isMobile }) => isMobile, "viewports are set per test");

async function openWorld(page: Page, world: number) {
  await page.goto(`world/world-0${world}`);
  await expect(page.locator("#world-title")).toBeVisible();
}

/** A save with World 1 passed and the first two World 2 waypoints charted. */
async function seedCharted(page: Page) {
  const at = "2026-12-07T00:00:00.000Z";
  const level = {
    status: "completed",
    challengePassed: true,
    completedAt: at,
    bestScore01: 1,
    attempts: 1,
    predictionMade: true,
    labCompleted: true,
    xpAwarded: 70,
    hintsUsed: 0,
  };
  const save = JSON.stringify({
    version: 1,
    createdAt: at,
    updatedAt: at,
    xp: 0,
    lifetimeXp: 0,
    levels: { "w2-l1": level, "w2-l2": level },
    bossesPassed: ["world-01"],
    placement: null,
    streak: { lastActivityDate: "", current: 0, longest: 0, freezesBanked: 0, freezesUsed: [] },
    badges: {},
    hintsUsed: {},
    leitner: {},
    surveyKit: { ownedInstrumentIds: [], equippedByWorld: {} },
    settings: { theme: "system", reducedMotion: null, realModelOptIn: false, sound: "off" },
    modelCache: { embedding: "none", sizeBytes: null, cachedAt: null },
    lastExportAt: null,
  });
  await page.addInitScript(([key, value]) => localStorage.setItem(key!, value!), [PROGRESS_KEY, save]);
}

test("stations are 44px, apart from each other and clear of the title", async ({ page }) => {
  for (const width of [1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const world of WORLDS) {
      await openWorld(page, world);
      await expect(page.locator(".gq-port")).toHaveCount(6);
      const problems = await page.evaluate(() => {
        const boxes = (selector: string) =>
          [...document.querySelectorAll(selector)].map((el) => el.getBoundingClientRect());
        const hit = (a: DOMRect, b: DOMRect) =>
          a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
        const ports = boxes(".gq-port");
        const title = boxes(".gq-plate__title > *");
        return ports.flatMap((a, i) => [
          ...(a.width < 44 || a.height < 44 ? [`station ${i} is small`] : []),
          ...ports.slice(i + 1).filter((b) => hit(a, b)).map(() => `station ${i} meets another`),
          ...(title.some((t) => hit(a, t)) ? [`station ${i} meets the title`] : []),
        ]);
      });
      expect(problems, `world ${world} at ${width}`).toEqual([]);
    }
  }
});

test("a locked world fogs its landform and keeps the lock sentence", async ({ page }) => {
  await openWorld(page, 3);
  await expect(page.getByText(/^Locked — pass World 2 boss/)).toBeVisible();
  await expect(page.locator(".gq-plate .gq-art")).toHaveCSS("opacity", "0.55");
});

test("a phone lists every stop once and keeps the plate free of links", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const world of WORLDS) {
    await openWorld(page, world);
    await expect(page.locator(".gq-plate a:visible")).toHaveCount(0);
    const hrefs = await page
      .locator(".gq-surveys a.gq-survey__link")
      .evaluateAll((links) => links.map((a) => a.getAttribute("href")));
    expect(hrefs).toHaveLength(await page.locator(".gq-survey__stop").count());
    expect(new Set(hrefs).size).toBe(hrefs.length);
    expect(hrefs.filter((h) => h?.includes("/boss"))).toHaveLength(1);
  }
});

test("charted connectors are solid on first paint", async ({ page }) => {
  await seedCharted(page);
  await openWorld(page, 2);
  const legs = await page
    .locator('.gq-survey__stop[data-state="charted"]:not(:last-child)')
    .evaluateAll((items) => items.map((li) => getComputedStyle(li, "::after").borderLeftStyle));
  expect(legs).toEqual(["solid", "solid"]);
  await expect(page.locator(".gq-plate__route line[data-walked]")).toHaveCount(2);
});

test("no horizontal overflow at any width in either theme", async ({ page }) => {
  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme });
    for (const width of [375, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: 844 });
      for (const world of WORLDS) {
        await openWorld(page, world);
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        );
        expect(overflow, `world ${world} at ${width} ${colorScheme}`).toBeLessThanOrEqual(0);
      }
    }
  }
});

test("every station shows the focus ring, the current one and the Gatekeeper too", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await seedCharted(page);
  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme });
    await openWorld(page, 2);
    await expect(page.locator('.gq-port[data-state="current"]')).toHaveCount(1);
    await page.locator(".gq-port").first().focus();
    // Shift+Tab then Tab puts the first station under keyboard focus.
    await page.keyboard.press("Shift+Tab");
    for (let i = 0; i < 6; i++) {
      await page.keyboard.press("Tab");
      const ring = await page.locator(".gq-port").nth(i).evaluate((el) => {
        const probe = document.createElement("i");
        probe.style.boxShadow = "var(--focus-ring)";
        document.body.append(probe);
        const wanted = getComputedStyle(probe).boxShadow;
        probe.remove();
        const pseudo = el.hasAttribute("data-gate") ? "::before" : null;
        return { focused: el.matches(":focus-visible"), shadow: getComputedStyle(el, pseudo).boxShadow, wanted };
      });
      expect(ring.focused, `station ${i} ${colorScheme}`).toBe(true);
      expect(ring.shadow, `station ${i} ${colorScheme}`).toBe(ring.wanted);
    }
  }
});

test("only the current waypoint in the list carries a halo", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await seedCharted(page);
  await openWorld(page, 2);
  const shadows = await page
    .locator(".gq-survey__stop")
    .evaluateAll((items) =>
      items.map((li) => [li.getAttribute("data-state"), getComputedStyle(li.querySelector(".gq-survey__marker")!).boxShadow]),
    );
  expect(shadows.filter(([, shadow]) => shadow !== "none").map(([state]) => state)).toEqual(["current"]);
});

test("the plate summarises the route for assistive technology", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await seedCharted(page);
  await openWorld(page, 2);
  await expect(page.locator(".gq-plate__svg")).toHaveAccessibleName(
    /^Route through \d+ waypoints and the Gatekeeper, 2 charted\.$/,
  );
});
