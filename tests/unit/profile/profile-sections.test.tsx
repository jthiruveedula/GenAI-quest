/**
 * Profile sections + first-boss prompt (M1-T10) — SSR smoke: the
 * sections render the save they are given (ladder standing, seals,
 * grades, due queue, save-file controls), and the first-boss prompt
 * carries the panel's win framing (M1-14).
 */

import { createElement, type ReactElement } from "react";
import { renderToString } from "react-dom/server";
import { beforeAll, describe, expect, it } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { ProgressProvider } from "../../../src/components/ProgressContext";
import {
  loadLevelsAsync,
  loadPublishedLevels,
  loadWorlds,
  type Level,
  type WorldInfo,
} from "../../../src/content/loader";
import {
  createFreshProgress,
  type ProgressV1,
} from "../../../src/storage/progress";
import {
  BadgeSeals,
  LeitnerQueue,
  MasteryGrades,
  RankLadder,
  SaveFileControls,
} from "../../../src/features/profile/ProfileSections";
import { FirstBossSavePrompt } from "../../../src/features/profile/FirstBossSavePrompt";
import { buildStructureFrom } from "../../../src/routes/structure";

const ssr = (el: ReactElement): string =>
  renderToString(el).replace(/<!-- -->/g, "");

const noopUpdate = () => undefined;

let worlds: WorldInfo[];
let published: Level[];

beforeAll(async () => {
  await loadLevelsAsync();
  worlds = loadWorlds();
  published = loadPublishedLevels();
});

const fresh = (): ProgressV1 =>
  createFreshProgress(new Date("2026-12-06T12:00:00.000Z"));

describe("profile sections", () => {
  it("the ladder stamps the current rank and prices the next", () => {
    const html = ssr(
      createElement(RankLadder, { progress: fresh(), worlds }),
    );
    expect(html).toContain("Cartographer rank");
    expect(html).toContain("Your rank");
    expect(html).toContain("290 XP to go");
    expect(html).toContain("Grand Cartographer of the Latent Atlas");
  });

  it("seals render earned and un-surveyed states in text, not colour alone", () => {
    const byWorld: Record<string, Level[]> = {};
    const all = published;
    for (const w of worlds) byWorld[w.id] = all.filter((l) => l.worldId === w.id);
    const structure = buildStructureFrom(worlds, byWorld);
    const html = ssr(
      createElement(BadgeSeals, {
        progress: {
          ...fresh(),
          bossesPassed: ["world-01"],
          badges: { "boss-world-01": "2026-12-05T00:00:00.000Z" },
        },
        structure,
        worlds,
      }),
    );
    expect(html).toContain("Survey seals");
    expect(html).toContain("Stamped");
    expect(html).toContain("Not yet surveyed");
    expect(html).toContain("The Token Coast");
    // Territory names start with "The"; the description must not add its own.
    expect(html).toContain("Boss challenge passed: The Token Coast.");
    expect(html).not.toMatch(/the the\b/i);
  });

  it("grades list every published waypoint with its state", () => {
    const html = ssr(
      createElement(MasteryGrades, {
        progress: fresh(),
        levels: published,
        worlds,
      }),
    );
    expect(html).toContain("Mastery grades");
    expect(html).toContain("Not yet charted");
  });

  it("the Leitner queue reports due concepts with box and date", () => {
    const progress: ProgressV1 = {
      ...fresh(),
      leitner: {
        tokens: { box: 2, dueOn: "2026-12-05", lastReviewedOn: null, lastBonusOn: null },
      },
    };
    const html = ssr(
      createElement(
        MemoryRouter,
        null,
        createElement(
          ProgressProvider,
          null,
          createElement(LeitnerQueue, { progress, today: "2026-12-06" }),
        ),
      ),
    );
    expect(html).toContain('href="/review"');
    expect(html).toContain("1 due now");
    expect(html).toContain("tokens");
    expect(html).toContain("Box 2");
    expect(html).toContain("1 d overdue");
  });

  it("save-file controls offer export, import and a two-step reset", () => {
    const html = ssr(
      createElement(SaveFileControls, { progress: fresh(), update: noopUpdate }),
    );
    expect(html).toContain("Export progress file");
    expect(html).toContain("Import progress file");
    expect(html).toContain("Reset progress");
    expect(html).toContain("Last exported:");
    expect(html).toContain("never");
  });
});

describe("FirstBossSavePrompt (M1-14 win framing)", () => {
  it("frames the save as a win, with the panel's Safari line", () => {
    const html = ssr(
      createElement(FirstBossSavePrompt, { territoryName: "The Token Coast" }),
    );
    expect(html).toContain("You charted a world.");
    expect(html).toContain("save your chart so Safari");
    expect(html).toContain("Export your progress file");
  });
});
