import { test, expect, type Page } from "@playwright/test";
import { PROGRESS_KEY, savedProgress } from "./helpers";

/**
 * Wave F2 (W456) — Worlds 4 and 6 are completable end to end.
 *
 * Seeding follows the suite's own rule (see m2-worlds.spec.ts):
 * progress is either played through for real or SEEDED EXPLICITLY.
 * Playing Worlds 1–3 to reach World 4 — and all of World 5 to reach
 * World 6 — would duplicate the golden path at great length, so each
 * test seeds a fresh save in the exact shape createFreshProgress
 * writes, with the prior worlds' bosses passed (the world unlock
 * source of truth, §7.2) and, for W6-L2, its spine prerequisite
 * charted. Everything after the seed is played with real
 * interactions: prediction gate → lab → challenge → Press Your Seal
 * (a real 600 ms press-and-hold).
 */

const W4_LEVEL_ONE_URL = "world/world-04/level/w4-l1";
const W6_LEVEL_TWO_URL = "world/world-06/level/w6-l2";

function seedSave(
  bossesPassed: string[],
  levels: Record<string, unknown> = {},
): string {
  return JSON.stringify({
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
}

async function seed(page: Page, bossesPassed: string[], levels: Record<string, unknown> = {}): Promise<void> {
  await page.addInitScript(
    ([key, value]) => window.localStorage.setItem(key, value),
    [PROGRESS_KEY, seedSave(bossesPassed, levels)],
  );
}

async function pressSeal(page: Page): Promise<void> {
  const seal = page.getByRole("button", { name: /Press your seal/ });
  await seal.scrollIntoViewIfNeeded();
  await seal.click({ delay: 600 });
  await expect(page.getByText("Seal set — this survey is charted.")).toBeVisible();
}

test("W4-L1 From Chatbot to Agent completes end to end (loop-trace)", async ({ page }) => {
  await seed(page, ["world-01", "world-02", "world-03"]);
  await page.goto(W4_LEVEL_ONE_URL);
  await expect(page.getByRole("heading", { name: "From Chatbot to Agent: The Loop" })).toBeVisible();
  await expect(page.getByText("This waypoint is still under fog.")).toHaveCount(0);

  // Prediction gate: multiple-choice, the harness-limits answer is index 1.
  const gate = page.locator('section[aria-label="Predict before you play"]');
  await gate.locator('input[type="radio"]').nth(1).check();
  await gate.getByRole("button", { name: "Commit your call" }).click();
  await expect(gate.getByText("Your call landed.")).toBeVisible();

  // Work the Loop Wheel: step through the trace beats.
  await expect(page.getByText("observe → think → act → observe → stop")).toBeVisible();
  const stepButton = page.getByRole("button", { name: "Step the wheel" });
  for (let i = 0; i < 5; i++) await stepButton.click();
  await expect(page.getByText("Step: 6 of 6")).toBeVisible();

  // Challenge: order one full turn of the wheel plus its exit. The
  // surface starts from a deranged order; bubble the expected
  // sequence into place with the Move buttons (occurrence ranks —
  // "observe" legitimately appears twice).
  const expected = ["observe", "think", "act", "observe", "stop"];
  const rankTable: Record<string, number[]> = { observe: [0, 3], think: [1], act: [2], stop: [4] };
  const list = page.locator('ol[aria-label^="Your ordering"]');
  const currentOrder = async (): Promise<string[]> =>
    page.evaluate(() => {
      const items = document.querySelectorAll('ol[aria-label^="Your ordering"] li');
      return Array.from(items).map((li) => li.querySelectorAll("span")[1]?.textContent?.trim() ?? "");
    });
  const ranksOf = (order: string[]): number[] => {
    const seen: Record<string, number> = {};
    return order.map((x) => {
      const idx = seen[x] ?? 0;
      seen[x] = idx + 1;
      return rankTable[x][idx];
    });
  };
  for (let guard = 0; guard < 20; guard++) {
    const order = await currentOrder();
    if (JSON.stringify(order) === JSON.stringify(expected)) break;
    const ranks = ranksOf(order);
    const i = ranks.findIndex((r, idx) => idx < ranks.length - 1 && r > ranks[idx + 1]);
    expect(i, "expected an adjacent inversion to fix").toBeGreaterThanOrEqual(0);
    await list.locator("li").nth(i).getByRole("button", { name: /later/ }).click();
  }
  expect(await currentOrder()).toEqual(expected);

  await page.getByRole("button", { name: "Submit survey" }).click();
  await expect(page.getByText("Survey proved.")).toBeVisible();
  await expect(page.getByText("Waypoint 1 charted")).toBeVisible();

  await pressSeal(page);

  const saved = await savedProgress(page);
  const levels = saved.levels as Record<string, { challengePassed?: boolean }>;
  expect(levels["w4-l1"]?.challengePassed).toBe(true);
});

test("W6-L2 LoRA & PEFT In Depth completes end to end (lora-loom)", async ({ page }) => {
  await seed(page, ["world-01", "world-02", "world-03", "world-04", "world-05"], {
    "w6-l1": { status: "completed", labCompleted: true, challengePassed: true, bestScore01: 1 },
  });
  await page.goto(W6_LEVEL_TWO_URL);
  await expect(page.getByRole("heading", { name: "LoRA & PEFT In Depth" })).toBeVisible();
  await expect(page.getByText("This waypoint is still under fog.")).toHaveCount(0);

  // Prediction gate: numeric — the benchmark card's own count, 65,536.
  const gate = page.locator('section[aria-label="Predict before you play"]');
  await gate.locator('input[type="number"]').fill("65536");
  await gate.getByRole("button", { name: "Commit your call" }).click();
  await expect(gate.getByText("Your call landed.")).toBeVisible();

  // Work the Loom: move it to the challenge's second matrix,
  // 2048×2048 at rank 8 — the trainable count must travel to 32,768.
  await page.getByLabel(/Matrix rows/).fill("2048");
  await page.getByLabel(/Matrix columns/).fill("2048");
  await expect(page.getByText("Trainable parameters — 8 × (2,048 + 2,048): 32,768")).toBeVisible();

  // Challenge: r(d + k) for the second matrix.
  await page.getByLabel("Answer in trainable parameters").fill("32768");
  await page.getByRole("button", { name: "Submit survey" }).click();
  await expect(page.getByText("Survey proved.")).toBeVisible();
  await expect(page.getByText("Waypoint 2 charted")).toBeVisible();

  await pressSeal(page);

  const saved = await savedProgress(page);
  const levels = saved.levels as Record<string, { challengePassed?: boolean }>;
  expect(levels["w6-l2"]?.challengePassed).toBe(true);
});
