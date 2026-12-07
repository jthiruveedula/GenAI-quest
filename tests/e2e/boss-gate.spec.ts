import { test, expect } from "@playwright/test";
import { BOSS_URL } from "./helpers";

/**
 * M1-T11 #5 — boss gate honesty: a fresh profile that deep-links
 * straight at the World 1 boss sees the locked gate itemised (spine
 * and fork counts), never the boss challenge itself.
 */
test("fresh profile sees the locked Gatekeeper gate, not the challenge", async ({
  page,
}) => {
  await page.goto(BOSS_URL);

  await expect(
    page.getByRole("heading", { name: "The gate is not yet open" }),
  ).toBeVisible();
  await expect(
    page.getByText("Spine — every lab charted (0 of 5)"),
  ).toBeVisible();
  await expect(
    page.getByText(/Fork branches — any 2 of 3 charted \(0 of 3\)/),
  ).toBeVisible();
  await expect(
    page.getByText("XP alone does not open this gate."),
  ).toBeVisible();

  // No way to attempt the boss from here: no submit, no fault picks.
  await expect(
    page.getByRole("button", { name: "Submit survey" }),
  ).toHaveCount(0);
  await expect(page.locator('input[type="checkbox"]')).toHaveCount(0);
});
