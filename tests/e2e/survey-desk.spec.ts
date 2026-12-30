import { test, expect, type Page } from "@playwright/test";
import { PROGRESS_KEY, completeLevelOne } from "./helpers";

/**
 * The survey desk: level and boss layouts hold their shape, the route
 * marks one step, the fault report stays in reach and nothing scrolls
 * sideways on a phone. Progress is seeded explicitly (same envelope as
 * the other world specs).
 */

const done = { status: "completed", labCompleted: true, challengePassed: true, bestScore01: 1 };

function range(world: number, to: number): Record<string, unknown> {
  return Object.fromEntries(Array.from({ length: to }, (_, i) => [`w${world}-l${i + 1}`, done]));
}

async function seed(page: Page, bossesPassed: string[], levels: Record<string, unknown>): Promise<void> {
  const save = JSON.stringify({
    version: 1,
    createdAt: "2026-12-07T00:00:00.000Z",
    updatedAt: "2026-12-07T00:00:00.000Z",
    xp: 0,
    lifetimeXp: 0,
    levels,
    bossesPassed,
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
  await page.addInitScript(
    ([key, value]) => window.localStorage.setItem(key, value),
    [PROGRESS_KEY, save],
  );
}

const sidewaysScroll = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

test.describe("at 390px wide", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("the World 2 boss page does not scroll sideways", async ({ page }) => {
    await seed(page, ["world-01"], range(2, 9));
    await page.goto("world/world-02/boss");
    await expect(page.getByRole("group", { name: /Fault report/ })).toBeVisible();
    await expect(page.getByText("Current Prompt", { exact: true })).toBeVisible();
    expect(await sidewaysScroll(page)).toBeLessThanOrEqual(0);
  });

  test("World 3 waypoint 6 does not scroll sideways and keeps a wide lab", async ({ page }) => {
    await seed(page, ["world-01", "world-02"], range(3, 5));
    await page.goto("world/world-03/level/w3-l6");
    const lab = page.locator(".lab-shell");
    await expect(lab).toBeVisible();
    expect(await sidewaysScroll(page)).toBeLessThanOrEqual(0);
    expect((await lab.boundingBox())!.width).toBeGreaterThanOrEqual(326);
  });
});

for (const [name, record] of [
  ["fresh", null],
  ["lab done", { status: "available", labCompleted: true, challengePassed: false, bestScore01: 0 }],
  ["passed", done],
] as const) {
  test(`the survey route marks exactly one step: ${name}`, async ({ page }) => {
    await seed(page, [], { "w1-l1": done, ...(record ? { "w1-l2": record } : {}) });
    await page.goto("world/world-01/level/w1-l2");
    const steps = page.getByRole("list", { name: "Survey steps" });
    await expect(steps).toBeVisible();
    await expect(steps.locator('[aria-current="step"]')).toHaveCount(1);
  });
}

test("token tiles carry the same ids as the table", async ({ page }) => {
  await seed(page, [], { "w1-l1": done });
  await page.goto("world/world-01/level/w1-l2");
  const gate = page.locator('section[aria-label="Predict before you play"]');
  await gate.getByRole("spinbutton").fill("7");
  await gate.getByRole("button", { name: "Commit your call" }).click();
  await page.locator("#tok-text").fill("Tokenizers do not read words.");
  const tiles = page.locator(".lab-token small");
  await expect(tiles.first()).toBeVisible();
  const fromTiles = (await tiles.allTextContents()).map((t) => t.replace("#", ""));
  const fromTable = await page.locator(".lab-shell table tbody tr td:nth-child(3)").allTextContents();
  expect(fromTiles.length).toBeGreaterThan(0);
  expect(fromTiles).toEqual(fromTable);
});

test("the fault report stays beside the evidence on wide screens", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await seed(page, ["world-01"], range(2, 9));
  await page.goto("world/world-02/boss");
  const report = page.getByRole("group", { name: /Fault report/ });
  await expect(report).toBeVisible();
  await page.getByText("Output Sample", { exact: true }).scrollIntoViewIfNeeded();
  await expect(report).toBeInViewport();

  await page.setViewportSize({ width: 390, height: 844 });
  const evidence = await page.getByText("Output Sample", { exact: true }).boundingBox();
  const fields = await report.boundingBox();
  expect(fields!.y).toBeGreaterThan(evidence!.y);
});

test("with reduced motion the completion plate arrives finished", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await completeLevelOne(page);
  const plate = page.locator("#survey-charted");
  await expect(plate).toBeVisible();
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
  for (const control of await plate.locator("a, button").all()) {
    expect((await control.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  }
});

test("the lab is in view on arrival on wide screens, after the lesson in order", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await seed(page, [], { "w1-l1": done });
  await page.goto("world/world-01/level/w1-l2");
  const lab = page.locator(".lab-shell");
  await expect(lab).toBeVisible();
  await expect(lab).toBeInViewport();
  await expect(page.getByRole("list", { name: "Survey steps" })).toBeInViewport();
  const lesson = (await page.locator("#survey-lesson").boundingBox())!;
  const bench = (await page.locator("#survey-lab").boundingBox())!;
  expect(lesson.x + lesson.width).toBeLessThanOrEqual(bench.x);
});

test("answer controls are full touch targets", async ({ page }) => {
  await seed(page, ["world-01"], { "w1-l1": done, ...range(2, 2) });
  await page.goto("world/world-02/level/w2-l3");
  const controls = page.locator("#survey-challenge").locator("fieldset label, button, select");
  await expect(controls.first()).toBeVisible();
  for (const control of await controls.all()) {
    expect((await control.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  }
  await page.goto("world/world-01/level/w1-l2");
  const answer = page.locator("#survey-challenge").getByRole("spinbutton");
  expect((await answer.boundingBox())!.height).toBeGreaterThanOrEqual(44);
});
