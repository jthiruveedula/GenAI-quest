/**
 * Profile derivations (M1-T10): ladder standing, honest import
 * messages, Leitner due/upcoming rows, per-level grades.
 */

import { beforeAll, describe, expect, it } from "vitest";
import {
  loadLevels,
  loadLevelsAsync,
  loadPublishedLevels,
  loadWorlds,
  type Level,
  type WorldInfo,
} from "../../../src/content/loader";
import type { ImportResult, ProgressV1 } from "../../../src/storage/progress";
import { createFreshProgress } from "../../../src/storage/progress";
import {
  badgeRows,
  dueRows,
  gradeRows,
  importReasonMessage,
  ladderRows,
  upcomingRows,
} from "../../../src/features/profile/profile-lib";
import { buildStructureFrom } from "../../../src/routes/structure";

let worlds: WorldInfo[];
let levels: Level[];

beforeAll(async () => {
  await loadLevelsAsync();
  worlds = loadWorlds();
  levels = loadLevels();
});

const fresh = (): ProgressV1 =>
  createFreshProgress(new Date("2026-12-06T12:00:00.000Z"));

describe("rank ladder", () => {
  it("a fresh chart stands on the first rung with the next distance shown", () => {
    const rows = ladderRows(fresh(), worlds.map((w) => w.id));
    expect(rows[0]).toMatchObject({ name: "Novice Mapper", state: "current" });
    expect(rows[1]).toMatchObject({ name: "Wayfinder", state: "ahead", xpToGo: 290 });
    expect(rows).toHaveLength(6);
  });

  it("780 lifetime XP stands at Surveyor (the R2-tuned threshold)", () => {
    const rows = ladderRows(
      { ...fresh(), lifetimeXp: 780 },
      worlds.map((w) => w.id),
    );
    expect(rows.find((r) => r.name === "Surveyor")!.state).toBe("current");
    expect(rows.find((r) => r.name === "Wayfinder")!.state).toBe("earned");
  });
});

describe("import messages — every failure is honest and changes nothing", () => {
  const cases: [ImportResult, string][] = [
    [{ ok: false, reason: "invalid-json" }, "not valid JSON"],
    [{ ok: false, reason: "wrong-app" }, "not a GenAI Quest progress export"],
    [{ ok: false, reason: "wrong-kind" }, "not a GenAI Quest progress export"],
    [{ ok: false, reason: "unsupported-version" }, "newer version"],
    [{ ok: false, reason: "invalid-data" }, "could not be read"],
    [{ ok: false, reason: "quota" }, "storage full"],
    [{ ok: false, reason: "unavailable" }, "unavailable"],
  ];
  for (const [result, fragment] of cases) {
    it(`reason ${result.ok ? "ok" : result.reason} mentions “${fragment}”`, () => {
      expect(importReasonMessage(result)).toContain(fragment);
      expect(importReasonMessage(result)).toContain("Nothing was changed.");
    });
  }
  it("success names the backup", () => {
    const msg = importReasonMessage({ ok: true, progress: fresh() });
    expect(msg).toContain("backed up");
  });
});

describe("Leitner rows", () => {
  it("splits due from upcoming, most-overdue first", () => {
    const progress: ProgressV1 = {
      ...fresh(),
      leitner: {
        tokens: { box: 2, dueOn: "2026-12-04", lastReviewedOn: null, lastBonusOn: null },
        sampling: { box: 1, dueOn: "2026-12-06", lastReviewedOn: null, lastBonusOn: null },
        rag: { box: 3, dueOn: "2026-12-20", lastReviewedOn: null, lastBonusOn: null },
      },
    };
    const due = dueRows(progress, "2026-12-06");
    expect(due.map((r) => r.tag)).toEqual(["tokens", "sampling"]);
    expect(due[0].overdueBy).toBe(2);
    expect(due[1].overdueBy).toBe(0);
    expect(upcomingRows(progress, "2026-12-06")).toEqual([
      { tag: "rag", box: 3, dueOn: "2026-12-20" },
    ]);
  });
});

describe("grades + badges over real content", () => {
  it("a passed level carries its grade; an untouched one carries none", () => {
    const published = loadPublishedLevels();
    const target = published[0];
    const progress: ProgressV1 = {
      ...fresh(),
      levels: {
        [target.id]: {
          status: "completed",
          labCompleted: true,
          challengePassed: true,
          bestScore01: 1,
          extrasBanked: false,
          attempts: 1,
          completedAt: "2026-12-05T00:00:00.000Z",
          contentVersion: target.contentVersion,
        },
      },
    };
    const rows = gradeRows(progress, published);
    const row = rows.find((r) => r.levelId === target.id)!;
    expect(row.passed).toBe(true);
    expect(row.grade).not.toBeNull();
    expect(rows.filter((r) => r.grade !== null)).toHaveLength(1);
  });

  it("badge rows include the World 1 boss seal, earned only on the pass", () => {
    const byWorld: Record<string, Level[]> = {};
    for (const w of worlds) {
      byWorld[w.id] = levels.filter((l) => l.worldId === w.id);
    }
    const structure = buildStructureFrom(worlds, byWorld);
    const unearned = badgeRows(fresh(), structure);
    const bossRow = unearned.find((r) => r.def.id === "boss-world-01")!;
    expect(bossRow.earnedAt).toBeNull();
    const earned = badgeRows(
      {
        ...fresh(),
        bossesPassed: ["world-01"],
        badges: { "boss-world-01": "2026-12-05T00:00:00.000Z" },
      },
      structure,
    );
    expect(
      earned.find((r) => r.def.id === "boss-world-01")!.earnedAt,
    ).not.toBeNull();
  });
});
