import { expect, type Page } from "@playwright/test";

/**
 * Shared E2E helpers (M1-T11).
 *
 * The golden path is played with REAL interactions — prediction gate,
 * lab, challenge, seal — because that is the path a learner walks.
 * Helpers exist so the persistence spec can reach the same state
 * without duplicating the choreography; nothing here reaches into
 * app internals beyond reading the header's XP readout and the
 * versioned localStorage save the architecture defines (§6).
 */

export const PROGRESS_KEY = "genai-quest.progress.v1";

export const LEVEL_ONE_URL = "world/world-01/level/w1-l1";
export const LEVEL_TWO_URL = "world/world-01/level/w1-l2";
export const BOSS_URL = "world/world-01/boss";

/** Lifetime XP as the header's progressbar reports it (aria-valuenow). */
export async function lifetimeXp(page: Page): Promise<number> {
  const bar = page.getByRole("progressbar", { name: "Experience progress" });
  await expect(bar).toBeVisible();
  const now = await bar.getAttribute("aria-valuenow");
  return Number(now ?? "0");
}

/** The raw save envelope, exactly as the storage module wrote it. */
export async function savedProgress(page: Page): Promise<Record<string, unknown>> {
  const raw = await page.evaluate(
    (key) => window.localStorage.getItem(key),
    PROGRESS_KEY,
  );
  expect(raw, "expected a saved progress envelope in localStorage").toBeTruthy();
  return JSON.parse(raw as string) as Record<string, unknown>;
}

/**
 * Play Level 1 end to end from the map: Level 0 doorway → prediction
 * gate → Sorting Machine → numeric challenge (0.5 × 0.2 = 0.1) →
 * Press Your Seal (a real 600 ms press-and-hold; the seal needs
 * 400 ms). Ends on the charted level page with the seal set.
 */
export async function completeLevelOne(page: Page): Promise<void> {
  await page.goto("");
  await expect(
    page.getByRole("heading", { name: "The Latent Atlas" }),
  ).toBeVisible();

  // Level 0 — the playable landing — is on screen for a fresh visitor,
  // and its always-present doorway link leads to Waypoint 1.
  await expect(
    page.getByRole("heading", { name: "Break the tokenizer" }),
  ).toBeVisible();
  await page
    .getByRole("link", { name: "Begin Waypoint 1", exact: true })
    .click();

  await expect(
    page.getByRole("heading", {
      name: "What a Language Model Actually Is",
    }),
  ).toBeVisible();

  // Predict-Then-Play gate: the most likely continuation of "The cat"
  // in the lab's curated distribution is " sat" (the first option).
  const gate = page.locator('section[aria-label="Predict before you play"]');
  await gate.locator('input[type="radio"]').first().check();
  await gate.getByRole("button", { name: "Commit your call" }).click();
  await expect(gate.getByText("Your call landed.")).toBeVisible();

  // Work the machine: feeding it text emits lab state, which charts
  // the lab through the engine.
  await page.locator("#tok-text").fill("The cat sat down.");
  await expect(page.getByText("Lab charted ✓")).toBeVisible();

  // Challenge: P(' sat') 0.50 × P(' down') 0.20 = 0.10.
  await page.getByLabel("Answer in probability").fill("0.1");
  await page.getByRole("button", { name: "Submit survey" }).click();
  await expect(page.getByText("Survey proved.")).toBeVisible();

  // The pass section renders only after the engine has saved the pass.
  await expect(page.getByText("Waypoint 1 charted")).toBeVisible();

  // Press Your Seal — press-and-hold (click with a hold delay ≥ the
  // seal's 400 ms), never a bare tap in this suite.
  const seal = page.getByRole("button", { name: /Press your seal/ });
  await seal.scrollIntoViewIfNeeded();
  await seal.click({ delay: 600 });
  await expect(page.getByText("Seal set — this survey is charted.")).toBeVisible();
}
