import { test, expect } from "@playwright/test";
import { BOSS_URL, PROGRESS_KEY } from "./helpers";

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

test("fault report: nothing to file at zero picks, full-set line only at 5 of 5", async ({
  page,
}) => {
  // A passed boss replays with the brief already open.
  await page.addInitScript(
    ([key, value]) => window.localStorage.setItem(key, value),
    [
      PROGRESS_KEY,
      JSON.stringify({
        version: 1,
        createdAt: "2026-12-07T00:00:00.000Z",
        updatedAt: "2026-12-07T00:00:00.000Z",
        xp: 0,
        lifetimeXp: 0,
        levels: {},
        bossesPassed: ["world-01"],
        placement: null,
        streak: { lastActivityDate: "", current: 0, longest: 0, freezesBanked: 0, freezesUsed: [] },
        badges: {},
        hintsUsed: {},
        leitner: {},
        surveyKit: { ownedInstrumentIds: [], equippedByWorld: {} },
        settings: { theme: "system", reducedMotion: null, realModelOptIn: false, sound: "off" },
        modelCache: { embedding: "none", sizeBytes: null, cachedAt: null },
        lastExportAt: null,
      }),
    ],
  );
  await page.goto(BOSS_URL);

  const submit = page.getByRole("button", { name: "Submit fault report" });
  await expect(submit).toBeDisabled();

  const picks = page.getByRole("group", { name: /Fault report/ }).getByRole("checkbox");
  await expect(picks).toHaveCount(8);
  // Ticking everything is not a report: the wrong options fail it.
  for (const pick of await picks.all()) await pick.check();
  await submit.click();
  await expect(page.getByText(/the gate opens|full fault set/)).toHaveCount(0);
  for (const pick of await picks.all()) await pick.uncheck();

  const faults = [
    "Sampling temperature too high",
    "Context window overflow",
    "Usage priced in characters, not tokens",
    "Compounding retry storm",
  ];
  for (const fault of faults) await page.getByRole("checkbox", { name: fault }).check();
  await submit.click();
  await expect(page.getByText("4 of 5 found, the gate opens.")).toBeVisible();
  await expect(page.getByText(/full fault set/)).toHaveCount(0);

  await page.getByRole("checkbox", { name: "Pinned stale policy" }).check();
  await submit.click();
  await expect(page.getByText(/full fault set, cleanly reported/)).toBeVisible();
});
