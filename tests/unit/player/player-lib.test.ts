import { recordOpenerOutcome } from "../../../src/engine/leitner";
/**
 * Player pure-logic tests (M1-T8) — the fork-aware structure builder,
 * the lab-config readers, answer-surface helpers, and the forward
 * hooks, exercised against the REAL World 1 content and the REAL
 * engine (no fixtures where the shipped content can speak for itself).
 */

import { readdirSync, readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { getLevel, levelsForWorld, loadWorldLevelsAsync, loadWorlds } from "../../../src/content/loader";
import type { Level } from "../../../src/content/types";
import {
  completeLab,
  isBossAttemptable,
  seedLeitnerConcepts,
} from "../../../src/engine";
import { createFreshProgress, type ProgressV1 } from "../../../src/storage/progress";
import {
  HINT_FRAME,
  answerReady,
  buildPlayerStructure,
  initialAnswer,
  nextAfterBoss,
  nextAfterLevel,
  openerConceptTag,
  localToday,
  parseBossFaults,
  parseMastery,
  parseOpener,
  parsePipelineState,
  parseShortcut,
  toSubmission,
} from "../../../src/components/player/player-lib";

let levels: Level[];
let structure: ReturnType<typeof buildPlayerStructure>;

beforeAll(async () => {
  await loadWorldLevelsAsync("world-01");
  levels = levelsForWorld("world-01");
  const worlds = loadWorlds();
  const byWorld: Record<string, Level[]> = {};
  for (const w of worlds) byWorld[w.id] = levelsForWorld(w.id);
  structure = buildPlayerStructure(worlds, byWorld);
});

const level = (id: string): Level => {
  const found = getLevel(id);
  if (!found) throw new Error(`missing level ${id}`);
  return found;
};

describe("buildPlayerStructure (M1-16 fork data)", () => {
  it("keeps all six worlds in order, so the unlock chain indices are right", () => {
    expect(structure.map((w) => w.worldId)).toEqual([
      "world-01",
      "world-02",
      "world-03",
      "world-04",
      "world-05",
      "world-06",
    ]);
  });

  it("derives the W1 spine, fork group + quota, and shortcut marker from content", () => {
    const w1 = structure[0];
    expect(w1.spineLevelIds).toEqual(["w1-l1", "w1-l2", "w1-l4", "w1-l5", "w1-l6"]);
    expect(w1.fork?.levelIds).toEqual(["w1-l3", "w1-l7", "w1-l8"]);
    expect(w1.fork?.required).toBe(2);
    expect(w1.shortcutLevelIds).toEqual(["w1-l2"]);
    expect(w1.bossLevelId).toBe("w1-boss");
  });

  it("gates the boss on spine + fork quota through the real engine", () => {
    const chart = (p: ProgressV1, id: string) =>
      completeLab(p, id, level(id).contentVersion).progress;
    let p = createFreshProgress(new Date());
    expect(isBossAttemptable(p, structure, "world-01")).toBe(false);
    for (const id of ["w1-l1", "w1-l2", "w1-l4", "w1-l5", "w1-l6"]) p = chart(p, id);
    expect(isBossAttemptable(p, structure, "world-01")).toBe(false); // fork quota unmet
    p = chart(p, "w1-l3");
    expect(isBossAttemptable(p, structure, "world-01")).toBe(false); // 1 of 3
    p = chart(p, "w1-l8");
    expect(isBossAttemptable(p, structure, "world-01")).toBe(true); // 2 of 3 — gate opens
  });
});

describe("lab-config readers", () => {
  it("parses the retrieval opener where authored, and only there", () => {
    const opener = parseOpener(level("w1-l3"));
    expect(opener?.sourceLevel).toBe("w1-l2");
    expect(opener?.grader.kind).toBe("numeric");
    expect(opener?.xpBonus).toBe(5);
    expect(parseOpener(level("w1-l1"))).toBeNull();
    expect(parseOpener(level("w1-boss"))?.sourceLevel).toBe("w1-l5");
  });

  it("converts letter-keyed mastery cut points to engine thresholds", () => {
    expect(parseMastery(level("w1-l2"))?.thresholds).toEqual({ s: 1.0, a: 0.9, b: 0.75 });
    // Boss pattern { B: 0.8, A: 1.0, S: 1.0 } — no C rung authored.
    expect(parseMastery(level("w1-boss"))?.thresholds).toEqual({ s: 1.0, a: 1.0, b: 0.8 });
  });

  it("parses the Surveyor's Shortcut only on the flagged waypoint", () => {
    const shortcut = parseShortcut(level("w1-l2"));
    expect(shortcut?.label).toBe("Surveyor's Shortcut");
    expect(shortcut?.challenge.passXp).toBe(55);
    expect(shortcut?.challenge.grader).toMatchObject({ kind: "numeric", tolerancePct: 0 });
    expect(parseShortcut(level("w1-l1"))).toBeNull();
  });

  it("reads the boss artefact: 5 labelled faults + the pipeline sections", () => {
    const faults = parseBossFaults(level("w1-boss"));
    expect(faults).toHaveLength(5);
    expect(faults[0].label).toBe("Sampling temperature too high");
    expect(faults.map((f) => f.kind)).toContain("combination");
    expect(faults.map((f) => f.kind)).toContain("symptom-only");
    const sections = parsePipelineState(level("w1-boss"));
    expect(sections.map((s) => s.key)).toEqual([
      "sampling",
      "context",
      "billing",
      "retryWrapper",
      "policyPinning",
    ]);
  });
});

describe("answer-surface helpers", () => {
  it("seeds a sequence answer as a deranged permutation of the expected order", () => {
    const seq = level("w1-l4").challenge.grader;
    if (seq.kind !== "sequence-match") throw new Error("fixture drift");
    const start = initialAnswer(seq, "w1-l4") as string[];
    expect([...start].sort()).toEqual([...seq.expected].sort());
    expect(start).not.toEqual(seq.expected);
    // Deterministic: the same learner sees the same start every visit.
    expect(initialAnswer(seq, "w1-l4")).toEqual(start);
  });

  it("gates readiness per kind and converts submissions to grade() shapes", () => {
    const numeric = level("w1-l2").challenge.grader;
    expect(answerReady(numeric, "", undefined)).toBe(false);
    expect(answerReady(numeric, "16", undefined)).toBe(true);
    expect(toSubmission(numeric, "16", undefined)).toBe(16);
    const stateSpec = level("w1-l3").challenge.grader;
    expect(answerReady(stateSpec, undefined, undefined)).toBe(false);
    expect(answerReady(stateSpec, undefined, { positionAdded: true })).toBe(true);
    expect(toSubmission(stateSpec, undefined, { positionAdded: true })).toEqual({
      positionAdded: true,
    });
  });
});

describe("openerConceptTag", () => {
  it("is null until the source level's concepts are tracked, then picks a tracked tag", () => {
    const fresh = createFreshProgress(new Date());
    expect(openerConceptTag(fresh, levels, { sourceLevel: "w1-l2" })).toBeNull();
    const seeded = seedLeitnerConcepts(fresh, level("w1-l2").concepts, "2026-12-06");
    // One of the source level's tracked tags, deterministically.
    const tag = openerConceptTag(seeded, levels, { sourceLevel: "w1-l2" });
    expect(level("w1-l2").concepts).toContain(tag);
    expect(openerConceptTag(seeded, levels, { sourceLevel: "w1-l2" })).toBe(tag);
    expect(openerConceptTag(seeded, levels, { sourceLevel: "w1-l5" })).toBeNull(); // L5 concepts untracked
  });

  it("records against the opener's authored conceptTag, even when a sibling tag is due", () => {
    const opener = parseOpener(level("w1-l3"))!;
    const seeded = seedLeitnerConcepts(createFreshProgress(new Date()), level("w1-l2").concepts, "2026-12-06");
    // `tokens` was just reviewed; its siblings stay overdue.
    const reviewed = recordOpenerOutcome(seeded, "tokens", true, localToday()).progress;
    expect(openerConceptTag(reviewed, levels, opener)).toBe("tokens");
    expect(recordOpenerOutcome(reviewed, "tokens", true, localToday()).xpAwarded).toBe(0);
  });
});

describe("forward hooks", () => {
  const worlds = loadWorlds();
  const w1 = worlds[0];

  it("walks waypoints in content order and lands on the boss after the last one", () => {
    expect(nextAfterLevel(w1, levels, "w1-l2").to).toBe("/world/world-01/level/w1-l3");
    expect(nextAfterLevel(w1, levels, "w1-l8").to).toBe("/world/world-01/boss");
  });

  it("crosses to the next territory after a boss pass, or to The Chart at the end", () => {
    const hook = nextAfterBoss(worlds, w1, []);
    expect(hook.to).toBe("/world/world-02");
    const w6 = worlds[5];
    expect(nextAfterBoss(worlds, w6, []).to).toBe("/card");
  });
});

describe("the hint frame string (R2 Narrative Finding 3, verbatim)", () => {
  it("matches the ruled string exactly", () => {
    expect(HINT_FRAME).toBe(
      "Field notes — margin notes left by the cartographer who surveyed this route before you. They cost XP. They never lower your rank.",
    );
  });
});

describe("boss evidence", () => {
  it.each([1, 2, 3, 4, 5, 6])("world %i's boss shows the learner evidence to judge", (n) => {
    const dir = readdirSync("content/worlds").find((d) => d.startsWith(`world-0${n}`))!;
    const boss = JSON.parse(readFileSync(`content/worlds/${dir}/boss.json`, "utf8")) as Level;
    const rows = parsePipelineState(boss).flatMap((s) => s.rows);
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every((r) => r.value.length > 0 && r.value !== "—")).toBe(true);
  });
});
