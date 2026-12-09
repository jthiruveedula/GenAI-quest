import { test, expect, type Page } from "@playwright/test";
import { completeLevelOne, savedProgress, LEVEL_TWO_URL } from "./helpers";

const LEVEL_THREE_URL = "world/world-01/level/w1-l3";

/**
 * Rebuild Wave 1 — the generalized mission loop, played for real on
 * World 1 Levels 2 and 3 (Level 1's path is the golden path spec):
 * field orders tick off from the learner's own play on the machine,
 * field notes are earned by that play, and the final test is the
 * level's own graded challenge.
 */

async function pressSeal(page: Page): Promise<void> {
  const seal = page.getByRole("button", { name: /Press your seal/ });
  await seal.scrollIntoViewIfNeeded();
  await seal.click({ delay: 600 });
  await expect(page.getByText("Seal set — this survey is charted.")).toBeVisible();
}

test("W1-L2 mission: predict the split, make the tables disagree, prove the count", async ({
  page,
}) => {
  await completeLevelOne(page);
  await page.goto(LEVEL_TWO_URL);
  await expect(
    page.getByRole("heading", { name: "Tokens & Tokenizers (BPE)" }),
  ).toBeVisible();
  await expect(page.getByText("Mission — the split is a wager")).toBeVisible();

  // The lab's own gate first (the machine stays locked until the
  // call is committed): 'Tokenizers do not read words.' is 7 tokens.
  const gate = page.locator('section[aria-label="Predict before you play"]');
  await gate.getByLabel(/Your call/).fill("7");
  await gate.getByRole("button", { name: "Commit your call" }).click();
  await expect(gate.getByText("Your call landed.")).toBeVisible();
  // The idle machine — gate committed, nothing played — earns nothing.
  await expect(page.getByText("Field orders 0/3")).toBeVisible();

  // Order 1 — call a split: enter a prediction on the bench's first
  // authored example ("unbelievable" — the machine's count is 4).
  await page.getByLabel("Your prediction (tokens)").first().fill("4");
  await expect(page.getByText("Field orders 1/3")).toBeVisible();

  // Order 2 — face the difference: reveal the count.
  await page.getByRole("button", { name: "Reveal count" }).first().click();
  await expect(page.getByText("Actual:")).toBeVisible();
  await expect(page.getByText("Field orders 2/3")).toBeVisible();
  // The first two field notes are earned by that play.
  await expect(page.getByText("Tokens — pieces, not words")).toBeVisible();
  await expect(page.getByText("BPE — frequency made the pieces")).toBeVisible();

  // Order 3 — make the tables disagree: same text, BERT's table.
  await page.locator('input[name="tokenizer-kind"][value="bert"]').check();
  await expect(page.getByText("Field orders 3/3")).toBeVisible();
  await expect(page.getByText("Two tables, two cuts")).toBeVisible();

  // Final test — the lab's GPT-2 count for the survey sentence is 16.
  await page.getByLabel("Answer in tokens").fill("16");
  await page.getByRole("button", { name: "Submit survey" }).click();
  await expect(page.getByText("Survey proved.")).toBeVisible();
  await expect(page.getByText("Waypoint 2 charted")).toBeVisible();

  await pressSeal(page);

  const saved = await savedProgress(page);
  const levels = saved.levels as Record<string, { challengePassed?: boolean }>;
  expect(levels["w1-l2"]?.challengePassed).toBe(true);
});

test("W1-L3 mission: give the pieces a sense of place, prove order is information", async ({
  page,
}) => {
  await completeLevelOne(page);
  await page.goto(LEVEL_TWO_URL);
  // L2's final test only (the mission choreography is the spec above):
  // the spine must be walked in order for L3 to open.
  await page.getByLabel("Answer in tokens").fill("16");
  await page.getByRole("button", { name: "Submit survey" }).click();
  await expect(page.getByText("Waypoint 2 charted")).toBeVisible();

  await page.goto(LEVEL_THREE_URL);
  await expect(
    page.getByRole("heading", {
      name: "Embeddings Inside the Model & Positional Information",
    }),
  ).toBeVisible();
  await expect(
    page.getByText("Mission — one bag of pieces, two meanings"),
  ).toBeVisible();

  // Commit the gate call — the correct one: with positional
  // information OFF, same tokens give same vectors; nothing in the
  // input records order (the second authored option).
  const gate = page.locator('section[aria-label="Predict before you play"]');
  await gate.locator('input[type="radio"]').nth(1).check();
  await gate.getByRole("button", { name: "Commit your call" }).click();
  await expect(gate.getByText("Your call landed.")).toBeVisible();
  // The idle machine — gate committed, nothing played — earns nothing.
  await expect(page.getByText("Field orders 0/3")).toBeVisible();

  // Order 1 — feed the machine.
  await page.locator("#tok-text").fill("dog bites man");
  await expect(page.getByText("Field orders 1/3")).toBeVisible();
  await expect(page.getByText("Pieces become numbers")).toBeVisible();

  // Orders 2 + 3 — switch positional information on: the same token
  // at two positions enters as different vectors, and the swapped
  // sentences come apart.
  await page.getByLabel("Positional information").check();
  await expect(page.getByText("Field orders 3/3")).toBeVisible();
  await expect(page.getByText("Position is added, not read")).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Field note 3 — Order is information" }),
  ).toBeVisible();

  // Final test — the state-predicate survey grades the bench as left.
  await page.getByRole("button", { name: "Submit survey" }).click();
  await expect(page.getByText("Survey proved.")).toBeVisible();
  await expect(page.getByText("Waypoint 3 charted")).toBeVisible();

  await pressSeal(page);

  const saved = await savedProgress(page);
  const levels = saved.levels as Record<string, { challengePassed?: boolean }>;
  expect(levels["w1-l3"]?.challengePassed).toBe(true);
});
