/**
 * Opening a waypoint earns nothing: its lab charts only once the learner
 * commits a call and works the machine. One waypoint per lab type, plus the
 * fixed readouts; set ALL_LABS=1 to sweep every waypoint.
 */

import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { PROGRESS_KEY } from "./helpers";

const WORLDS = join(process.cwd(), "content/worlds");

interface LevelFile { id: string; worldId: string; type: string; order: number; lab: { labType: string; config: { mode?: string } } }

const levels = readdirSync(WORLDS, { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .flatMap((d) =>
    readdirSync(join(WORLDS, d.name)).map(
      (f) => JSON.parse(readFileSync(join(WORLDS, d.name, f), "utf8")) as LevelFile,
    ),
  )
  .filter((l) => l.type === "level");
const READING_MODES = new Set(["judge-bench", "still-and-draft"]);
const isReading = (l: LevelFile) => READING_MODES.has(l.lab.config.mode ?? "");
const firstOfType = new Map(levels.toReversed().map((l) => [l.lab.labType, l]));
const covered = process.env.ALL_LABS ? levels : [...new Set([...firstOfType.values(), ...levels.filter(isReading)])];

const done = {
  status: "completed",
  openerPassed: true,
  challengePassed: true,
  bestScore01: 1,
  attempts: 1,
  predictionMade: true,
  labCompleted: true,
  xpAwarded: 70,
  hintsUsed: 0,
};
const charted = (ids: LevelFile[]) => Object.fromEntries(ids.map((l) => [l.id, done]));

const save = (level: LevelFile) => ({
  version: 1,
  createdAt: "2026-12-07T00:00:00.000Z",
  updatedAt: "2026-12-07T00:00:00.000Z",
  xp: 0,
  lifetimeXp: 0,
  levels: {},
  bossesPassed: [1, 2, 3, 4, 5, 6].map((n) => `world-0${n}`).filter((w) => w !== level.worldId),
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

for (const level of covered) {
  test(`${level.id} (${level.lab.labType}): the lab charts on use, not on open`, async ({ page }) => {
    const prerequisites = levels.filter((l) => l.worldId === level.worldId && l.id !== level.id);
    await page.addInitScript(
      ([key, value]) => window.localStorage.setItem(key, value),
      [PROGRESS_KEY, JSON.stringify({ ...save(level), levels: charted(prerequisites) })],
    );
    await page.goto(`world/${level.worldId}/level/${level.id}`);

    const machine = page.locator(".lab-shell > fieldset");
    const gate = page.locator('section[aria-label="Predict before you play"]');
    await expect(gate).toBeVisible();
    await expect(machine).toBeVisible();
    await expect(page.getByText("Lab not charted yet")).toBeVisible();

    const radio = gate.getByRole("radio").first();
    if (await radio.count()) await radio.check();
    else await gate.getByRole("textbox").or(gate.getByRole("spinbutton")).first().fill("1");
    await gate.getByRole("button", { name: "Commit your call" }).click();

    // Fixed readouts have no control to work, so the commit itself charts them.
    if (isReading(level)) {
      await expect(page.getByText("Lab charted ✓")).toBeVisible();
      return;
    }
    await expect(page.getByText("Lab not charted yet")).toBeVisible();

    // An already-checked radio is skipped: clicking it changes nothing.
    const control = machine
      .locator("button, input:not([type=radio]:checked), select, textarea")
      .and(machine.locator(":enabled:visible"))
      .first();
    await expect(control).toBeVisible();
    const kind = await control.evaluate((el) => (el instanceof HTMLInputElement ? el.type : el.localName));
    if (kind === "range") await control.press("ArrowRight");
    else if (kind === "select") await control.selectOption({ index: 1 });
    else if (kind === "textarea" || kind === "text") await control.fill("The cat sat down.");
    else if (kind === "number") await control.fill("2");
    else await control.click();
    await expect(page.getByText("Lab charted ✓")).toBeVisible();
  });
}
