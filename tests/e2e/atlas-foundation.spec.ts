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
      expect(header.height).toBeLessThanOrEqual(width >= 1120 ? 84 : 108);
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

/** Every rank, plus the save held at Atlas Keeper by an unpassed boss. */
const BOSSES = TOP_SAVE.bossesPassed;
const RANK_SAVES = [
  { rank: "Novice Mapper", xp: 0, bosses: [] },
  { rank: "Wayfinder", xp: 290, bosses: [] },
  { rank: "Surveyor", xp: 780, bosses: [] },
  { rank: "Chartwright", xp: 1500, bosses: [] },
  { rank: "Atlas Keeper", xp: 2300, bosses: [] },
  { rank: "Atlas Keeper", xp: 3200, bosses: [] },
  { rank: "Grand Cartographer of the Latent Atlas", xp: 3200, bosses: BOSSES },
];
const seed = (xp: number, bossesPassed: string[], theme: string) =>
  JSON.stringify({
    ...TOP_SAVE,
    xp,
    lifetimeXp: xp,
    bossesPassed,
    streak: { current: 1000, longest: 1000, freezesBanked: 2, lastActiveDate: null },
    settings: { ...TOP_SAVE.settings, theme },
  });

for (const theme of ["light", "dark"]) {
  for (const { rank, xp, bosses } of RANK_SAVES) {
    test(`masthead holds ${rank} at ${xp} XP, long streak, ${theme}`, async ({ page }, info) => {
      test.skip(info.project.name !== "desktop", "sets its own viewport");
      await page.addInitScript(
        ([key, save]) => window.localStorage.setItem(key, save),
        [PROGRESS_KEY, seed(xp, bosses, theme)],
      );
      await page.goto("./");
      const link = page.locator(".gq-mast__rank");
      await expect(link).toHaveAccessibleName(new RegExp(`^${rank}, ${xp}|^${rank}, \\d+ XP to`));

      for (const width of [320, 375, 390, 430, 699, 700, 1023, 1119, 1120, 1280, 1440]) {
        await page.setViewportSize({ width, height: 800 });
        const at = `${width}px`;
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
          at,
        ).toBeLessThanOrEqual(0);
        const header = (await page.locator("header").boundingBox())!;
        const limit = width >= 1120 ? 84 : width >= 700 ? 108 : 120;
        expect(header.height, at).toBeLessThanOrEqual(limit);
        if (width >= 1120) {
          // Name and progress sentence take three lines at most.
          const caption = (await page.locator(".gq-mast__ranktext").boundingBox())!;
          expect(caption.height, at).toBeLessThanOrEqual(52);
        }
      }
    });
  }
}

for (const width of [320, 390, 699, 700, 1440]) {
  test(`keyboard order follows the masthead at ${width}px`, async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "sets its own viewport");
    await page.setViewportSize({ width, height: 800 });
    await page.goto("./");
    const controls = page.locator("header").locator("a, button");
    await expect(controls).toHaveCount(7);
    const seen: { x: number; y: number }[] = [];
    await controls.first().focus();
    for (let i = 0; i < 7; i++) {
      const box = await page.evaluate(() => {
        const r = document.activeElement!.getBoundingClientRect();
        return { x: r.x, y: r.y + r.height / 2, header: !!document.activeElement!.closest("header") };
      });
      expect(box.header).toBe(true);
      seen.push(box);
      await page.keyboard.press("Tab");
    }
    // Reading order: down the rows, then left to right along one.
    const reading = [...seen].sort((a, b) => (Math.abs(a.y - b.y) > 24 ? a.y - b.y : a.x - b.x));
    expect(seen).toEqual(reading);
  });
}

test("keyboard focus in the sticky masthead does not move the page", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "the masthead is sticky from 700px");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("./");
  await page.evaluate(() => window.scrollTo({ top: 600, behavior: "instant" }));
  await page.locator("header a").first().focus();
  for (let i = 0; i < 6; i++) {
    await page.keyboard.press("Tab");
    await page.waitForTimeout(100);
    expect(await page.evaluate(() => window.scrollY), `after tab ${i + 1}`).toBe(600);
  }
});

test("footer emblems keep six territory colours in dark theme", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("./");
  const marks = page.locator(".gq-gazetteer__mark");
  await expect(marks).toHaveCount(6);
  const colours = await marks.evaluateAll((all) => all.map((mark) => getComputedStyle(mark).color));
  expect(new Set(colours).size).toBe(6);
});

for (const path of ["./world/world-01", "./card"]) {
  test(`footer stays below the fold while ${path} loads`, async ({ page }) => {
    // Hold the route's own chunk so the loading state is on screen.
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    await page.route(/\/assets\/(WorldPage|CardPage)-[^/]*\.js/, async (route) => {
      await held;
      await route.continue();
    });
    await page.goto(path, { waitUntil: "commit" });
    await expect(page.getByText("Charting…")).toBeVisible();
    const footerTop = () =>
      page.locator(".gq-foot").evaluate((foot) => foot.getBoundingClientRect().top - window.innerHeight);
    expect(await footerTop()).toBeGreaterThanOrEqual(0);
    release();
    await expect(page.locator("main h1")).toBeVisible();
    expect(await footerTop()).toBeGreaterThanOrEqual(0);
  });
}
