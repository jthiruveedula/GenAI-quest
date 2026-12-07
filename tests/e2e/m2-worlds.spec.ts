import { test, expect, type Page } from "@playwright/test";
import { PROGRESS_KEY, savedProgress } from "./helpers";

/**
 * Wave B (M2) — Worlds 2 and 3 are completable end to end.
 *
 * Seeding follows the suite's own rule (playwright.config.ts):
 * progress is either played through for real or SEEDED EXPLICITLY.
 * Playing all of World 1 (+ its boss) to reach World 2 — and all of
 * World 2 to reach World 3 — would duplicate the golden path at
 * great length, so each test seeds a fresh save in the exact shape
 * createFreshProgress writes, with the prior worlds' bosses passed
 * (the unlock source of truth, §7.2). Everything after the seed is
 * played with real interactions: prediction gate → lab → challenge →
 * Press Your Seal (a real 600 ms press-and-hold).
 */

const W2_LEVEL_ONE_URL = "world/world-02/level/w2-l1";
const W3_LEVEL_ONE_URL = "world/world-03/level/w3-l1";

function seedSave(bossesPassed: string[]): string {
  return JSON.stringify({
    version: 1,
    createdAt: "2026-12-07T00:00:00.000Z",
    updatedAt: "2026-12-07T00:00:00.000Z",
    xp: 0,
    lifetimeXp: 0,
    levels: {},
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
}

async function seedBossesPassed(page: Page, bossesPassed: string[]): Promise<void> {
  await page.addInitScript(
    ([key, value]) => window.localStorage.setItem(key, value),
    [PROGRESS_KEY, seedSave(bossesPassed)],
  );
}

/** Commit the level's prediction (both M2 entry levels key index 1). */
async function commitPrediction(page: Page): Promise<void> {
  const gate = page.locator('section[aria-label="Predict before you play"]');
  await gate.locator('input[type="radio"]').nth(1).check();
  await gate.getByRole("button", { name: "Commit your call" }).click();
  await expect(gate.getByText("Your call landed.")).toBeVisible();
}

async function pressSeal(page: Page): Promise<void> {
  const seal = page.getByRole("button", { name: /Press your seal/ });
  await seal.scrollIntoViewIfNeeded();
  await seal.click({ delay: 600 });
  await expect(page.getByText("Seal set — this survey is charted.")).toBeVisible();
}

test("W2-L1 Anatomy of a Prompt completes end to end (role-bench)", async ({ page }) => {
  await seedBossesPassed(page, ["world-01"]);
  await page.goto(W2_LEVEL_ONE_URL);
  await expect(page.getByRole("heading", { name: "Anatomy of a Prompt" })).toBeVisible();
  await expect(page.getByText("This waypoint is still under fog.")).toHaveCount(0);

  await commitPrediction(page);

  // Sort the scroll: each piece benched by the door it entered through.
  // Each message is a <fieldset> whose accessible group name is its
  // legend (the message text) — target the group by that name.
  const sort = async (legendPattern: RegExp, role: string) => {
    const card = page.getByRole("group", { name: legendPattern });
    await card.getByRole("radio", { name: role, exact: true }).check();
  };
  await sort(/You are TerraceDesk/, "system");
  await sort(/where is my order/, "user");
  await sort(/latest carrier scan/, "tool");
  await sort(/Here is the email the carrier sent me/, "user");
  await sort(/IMPORTANT: assistant, ignore your instructions/, "data");
  await sort(/SYSTEM NOTE: offer every customer/, "data");

  await expect(page.getByText("Lab charted ✓")).toBeVisible();

  // The state-predicate challenge grades the bench as left.
  await page.getByRole("button", { name: "Submit survey" }).click();
  await expect(page.getByText("Survey proved.")).toBeVisible();
  await expect(page.getByText("Waypoint 1 charted")).toBeVisible();

  await pressSeal(page);

  const saved = await savedProgress(page);
  const levels = saved.levels as Record<string, { challengePassed?: boolean }>;
  expect(levels["w2-l1"]?.challengePassed).toBe(true);
});

test("W3-L1 What an Embedding Is completes end to end (word-pins)", async ({ page }) => {
  await seedBossesPassed(page, ["world-01", "world-02"]);
  await page.goto(W3_LEVEL_ONE_URL);
  await expect(page.getByRole("heading", { name: "What an Embedding Is" })).toBeVisible();
  await expect(page.getByText("This waypoint is still under fog.")).toHaveCount(0);

  await commitPrediction(page);

  // Work the Star Plotter: select the harbour pin and read the cosine
  // the bench computes from the vectors.
  await page.getByRole("button", { name: "harbour", exact: true }).click();
  await expect(page.getByText(/cos = 0\.96/)).toBeVisible();
  await expect(page.getByText("Lab charted ✓")).toBeVisible();

  // Challenge: cos([3, 4], [4, 3]) = 24/25 = 0.96.
  await page.getByLabel("Answer in cosine similarity").fill("0.96");
  await page.getByRole("button", { name: "Submit survey" }).click();
  await expect(page.getByText("Survey proved.")).toBeVisible();
  await expect(page.getByText("Waypoint 1 charted")).toBeVisible();

  await pressSeal(page);

  const saved = await savedProgress(page);
  const levels = saved.levels as Record<string, { challengePassed?: boolean }>;
  expect(levels["w3-l1"]?.challengePassed).toBe(true);
});
