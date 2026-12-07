import { test, expect } from "@playwright/test";
import {
  completeLevelOne,
  lifetimeXp,
  LEVEL_ONE_URL,
  LEVEL_TWO_URL,
} from "./helpers";

/**
 * M1-T11 #2 — persistence: a completed Level 1 survives a reload with
 * rank/XP untouched, and the fork structure unlocks Level 2 (spine #2)
 * behind it.
 */
test("progress survives reload; Level 2 unlocks on the spine", async ({
  page,
}) => {
  await completeLevelOne(page);
  const xpBefore = await lifetimeXp(page);
  expect(xpBefore).toBeGreaterThan(0);
  const rankBefore = await page
    .getByRole("img", { name: /Rank seal:/ })
    .getAttribute("aria-label");

  await page.reload();

  // Same page, same truth: still charted, seal already set (static),
  // XP and rank unchanged.
  await expect(page.getByText("Waypoint 1 charted")).toBeVisible();
  await expect(page.locator('[data-seal-state="set-static"]')).toBeVisible();
  expect(await lifetimeXp(page)).toBe(xpBefore);
  await expect(
    page.getByRole("img", { name: /Rank seal:/ }),
  ).toHaveAttribute("aria-label", rankBefore as string);

  // Level 2 is spine #2: unlocked now that Level 1 is charted — the
  // level renders its survey, not the fog.
  await page.goto(LEVEL_TWO_URL);
  await expect(
    page.getByRole("heading", { name: "Tokens & Tokenizers (BPE)" }),
  ).toBeVisible();
  await expect(page.getByText("This waypoint is still under fog.")).toHaveCount(0);

  // And Level 1 itself still reads as charted on a fresh navigation.
  await page.goto(LEVEL_ONE_URL);
  await expect(page.getByText("Waypoint 1 charted")).toBeVisible();
});
