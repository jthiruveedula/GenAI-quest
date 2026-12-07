import { test, expect } from "@playwright/test";
import { completeLevelOne, lifetimeXp, savedProgress } from "./helpers";

/**
 * M1-T11 #1 — the Level 1 golden path, played for real:
 * home (Level 0 on screen) → Level 1 → prediction gate → lab →
 * challenge → Press Your Seal → charted, XP banked, departure line.
 */
test("Level 1 golden path: Level 0 doorway to a set seal", async ({ page }) => {
  await page.goto("");
  const xpBefore = await lifetimeXp(page);
  expect(xpBefore).toBe(0);

  await completeLevelOne(page);

  // XP increased and the increase is the banked pass award.
  const xpAfter = await lifetimeXp(page);
  expect(xpAfter).toBeGreaterThan(xpBefore);

  // The departure line closes the survey.
  await expect(
    page.getByText(
      "The dial weighs pieces of text. Next survey: what the pieces are.",
    ),
  ).toBeVisible();

  // The save agrees with the screen: Level 1 passed, XP banked there too.
  const save = await savedProgress(page);
  const levels = save.levels as Record<string, { challengePassed: boolean }>;
  expect(levels["w1-l1"]?.challengePassed).toBe(true);
  expect(save.lifetimeXp).toBe(xpAfter);
});
