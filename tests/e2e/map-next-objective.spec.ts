import { expect, test, type Page } from "@playwright/test";
import { completeLab } from "../../src/engine/xp";
import { createFreshProgress } from "../../src/storage/progress";
import { PROGRESS_KEY } from "./helpers";

/**
 * The home map must point at the next real thing: a waiting Gatekeeper
 * is not "All territories charted", and a first-time visitor meets
 * Level 0 before the six-territory route list.
 */

const WORLD_ONE = ["l1", "l2", "l3", "l4", "l5", "l6", "l7", "l8"].map((l) => `w1-${l}`);

async function seedLabs(page: Page, levelIds: string[]): Promise<void> {
  const save = levelIds.reduce(
    (p, id) => completeLab(p, id, 1).progress,
    createFreshProgress(new Date("2026-12-07T00:00:00.000Z")),
  );
  // "Done" levels: lab charted and challenge passed.
  for (const id of levelIds) {
    save.levels[id] = { ...save.levels[id], challengePassed: true, status: "completed" };
  }
  await page.addInitScript(
    ([key, value]) => window.localStorage.setItem(key, value),
    [PROGRESS_KEY, JSON.stringify(save)],
  );
}

test("a waiting Gatekeeper takes the hero's status and CTA", async ({ page }) => {
  await seedLabs(page, WORLD_ONE);
  await page.goto("");

  await expect(
    page.getByText("0 of 6 territories charted. The Gatekeeper is waiting."),
  ).toBeVisible();
  await expect(page.getByText("All 6 territories charted.")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Face the Gatekeeper" })).toHaveAttribute(
    "href",
    "/GenAI-quest/world/world-01/boss",
  );
  // Only the leg leaving territory 1 is lit.
  await expect(page.locator('.gq-stop__fill:not([data-fill="0"])')).toHaveCount(1);
  await expect(page.getByRole("heading", { name: "Break the tokenizer" })).toHaveCount(0);
});

test("a first-time visitor meets Level 0 above the territory route", async ({ page }) => {
  await page.goto("");
  const levelZero = page.getByRole("heading", { name: "Break the tokenizer" });
  await expect(levelZero).toBeVisible();
  const route = page.locator('section[aria-label="The route"]');
  const zeroBox = await levelZero.boundingBox();
  const routeBox = await route.boundingBox();
  expect(zeroBox!.y).toBeLessThan(routeBox!.y);
});
