import { expect, test } from "@playwright/test";
import { PROGRESS_KEY } from "./helpers";

/** Masthead and colophon layout, at the widest words the shell has to hold. */

const TOP_SAVE = {
  version: 1,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  xp: 3200,
  lifetimeXp: 3200,
  levels: {},
  bossesPassed: [1, 2, 3, 4, 5, 6].map((n) => `world-0${n}`),
  placement: null,
  streak: { current: 12, longest: 14, freezesBanked: 2, lastActiveDate: null },
  badges: {},
  hintsUsed: {},
  leitner: {},
  settings: { theme: "system", reducedMotion: null, realModelOptIn: false, sound: "off" },
};

// 700-727px once scrolled sideways; 1024 and 1120 are the layout steps.
const WIDTHS = [320, 390, 699, 700, 727, 768, 1023, 1024, 1119, 1120, 1440];

for (const width of WIDTHS) {
  test(`shell fits at ${width}px`, async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "sets its own viewport");
    await page.setViewportSize({ width, height: 800 });
    await page.addInitScript(
      ([key, save]) => window.localStorage.setItem(key, save),
      [PROGRESS_KEY, JSON.stringify(TOP_SAVE)],
    );
    await page.goto("./");
    await expect(page.locator(".gq-foot")).toBeVisible();

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);

    // One letter fits the 28px inner ring.
    await expect(page.locator(".gq-ring__seal")).toHaveAttribute("data-initials", "G");

    // The gold arc has words on screen at every width, and so does the log.
    const words =
      width >= 1120 ? page.locator(".gq-mast__ranktext") : page.locator(".gq-mast__words");
    await expect(words).toContainText("3200 XP");
    expect((await words.boundingBox())!.width).toBeGreaterThan(40);
    const log = page.locator(".gq-mast__log");
    await expect(log).toContainText("2 weather days");
    expect((await log.boundingBox())!.width).toBeGreaterThan(40);

    // One row from 1120px; one status line under it from 700px.
    if (width >= 700) {
      const header = (await page.locator("header").boundingBox())!;
      expect(header.height).toBeLessThanOrEqual(width >= 1120 ? 84 : 132);
    }

    for (const target of await page.locator("header, footer").locator("a, button").all()) {
      const box = (await target.boundingBox())!;
      expect(box.width).toBeGreaterThanOrEqual(44);
      expect(box.height).toBeGreaterThanOrEqual(44);
    }
  });
}

test("phone masthead stays within 120px for a new learner", async ({ page }, info) => {
  test.skip(info.project.name !== "phone", "phone only");
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto("./");
  await expect(page.locator(".gq-mast__words")).toContainText("XP to Wayfinder");
  expect((await page.locator("header").boundingBox())!.height).toBeLessThanOrEqual(120);

  // The smallest phone keeps brand, ring and theme on one row.
  await page.setViewportSize({ width: 320, height: 700 });
  const brand = (await page.locator(".gq-mast__brand").boundingBox())!;
  const theme = (await page.locator(".gq-mast__theme").boundingBox())!;
  expect(Math.abs(brand.y - theme.y)).toBeLessThan(4);
});
