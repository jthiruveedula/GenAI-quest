import { expect, test, type Page } from "@playwright/test";
import { PROGRESS_KEY } from "./helpers";
import { createFreshProgress } from "../../src/storage/progress";

/**
 * Learner-facing wording: grader metric keys, author commentary and
 * build-tool names stay out of the rendered pages.
 */

/** Seed a save with w1-l1 and w1-l2 charted and graded. */
async function seedCharted(page: Page): Promise<void> {
  const progress = createFreshProgress(new Date());
  const charted = {
    labCompleted: true,
    challengePassed: true,
    bestScore01: 1,
    attempts: 1,
    completedAt: progress.createdAt,
  };
  progress.levels = { "w1-l1": charted, "w1-l2": charted };
  await page.addInitScript(
    ([key, value]) => window.localStorage.setItem(key, value),
    [PROGRESS_KEY, JSON.stringify(progress)] as const,
  );
}

// w1-l1 is the game-first player, w1-l2 the standard level player.
for (const levelId of ["w1-l1", "w1-l2"]) {
  test(`${levelId} shows the survey grade without the metric key`, async ({ page }) => {
    await seedCharted(page);
    await page.goto(`world/world-01/level/${levelId}`);
    await expect(page.getByText(/^Survey grade [SABC]$/)).toBeVisible();
    await expect(page.locator("main")).not.toContainText(/score01/i);
  });
}

test("an answered opener shows the verdict and no author note", async ({ page }) => {
  await seedCharted(page);
  await page.goto("world/world-01/level/w1-l3");
  const opener = page.locator('section[aria-labelledby="opener-w1-l3-opener"]');
  await opener.getByRole("spinbutton").or(opener.getByRole("textbox")).fill("5");
  await opener.getByRole("button", { name: "Answer the opener" }).click();
  await expect(opener.getByRole("status")).toContainText("Retrieved.");
  await expect(opener).not.toContainText("micro-challenge on new surface data");
});

test("the card page footnote names no build tooling", async ({ page }) => {
  await seedCharted(page);
  await page.goto("card");
  await expect(page.getByText("This release shares a still chart")).toBeVisible();
  await expect(page.locator("main")).not.toContainText(/remotion|pipeline/i);
});
