/**
 * Placement runner logic (M1-T10 / panel M1-15) — the rules that make
 * the survey honest: mini-labs are the only band evidence, MC scores
 * provably cannot move a band, the first filed answer stands, an
 * early stop places at the last proven boundary, and the door stays
 * shut until Level 1 is complete (M1-14).
 */

import { describe, expect, it } from "vitest";
import { loadPlacement } from "../../../src/content/loader";
import type { QuestStructure } from "../../../src/engine";
import {
  createFreshProgress,
  type LevelState,
  type ProgressV1,
} from "../../../src/storage/progress";
import {
  boundaryResults,
  fileEvidence,
  itemHasMountedLab,
  labForItem,
  placementAvailable,
  placementSteps,
  placementVerdict,
  type FiledEvidence,
} from "../../../src/features/placement/placement-lib";

const index = loadPlacement();

const structure: QuestStructure = [1, 2, 3, 4, 5, 6].map((n) => ({
  worldId: `world-0${n}`,
  levelIds: [`w${n}-l1`],
  bossLevelId: `w${n}-boss`,
}));

function filedWith(entries: [string, number, boolean][]): Map<string, FiledEvidence> {
  let filed = new Map<string, FiledEvidence>();
  for (const [itemId, score01, pass] of entries) {
    filed = fileEvidence(filed, itemId, { score01, pass });
  }
  return filed;
}

const miniLabId = (worldId: string) =>
  index.items.find((i) => i.worldId === worldId && i.kind === "mini-lab")!.id;
const mcIds = (worldId: string) =>
  index.items.filter((i) => i.worldId === worldId && i.kind === "multiple-choice").map((i) => i.id);

describe("survey shape (real placement.json v2)", () => {
  it("is v2 with 5 boundary bands, all at full-pass", () => {
    expect(index.schemaVersion).toBe(2);
    expect(index.bands).toHaveLength(5);
    expect(index.bands!.every((b) => b.minScore01 === 1)).toBe(true);
  });

  it("orders steps mini-lab first per boundary, MC screens after", () => {
    const steps = placementSteps(index);
    expect(steps).toHaveLength(11); // 5 mini-labs + 6 screen questions
    expect(steps[0].kind).toBe("mini-lab");
    expect(steps[0].worldId).toBe("world-01");
    // world-01 carries 2 MC items; both follow its mini-lab.
    expect(steps[1].kind).toBe("multiple-choice");
    expect(steps[2].kind).toBe("multiple-choice");
    expect(steps[3].kind).toBe("mini-lab");
    expect(steps[3].worldId).toBe("world-02");
  });

  it("mounts live machines only where a lab exists in M1", () => {
    const byId = (id: string) => index.items.find((i) => i.id === id)!;
    expect(itemHasMountedLab(byId("p-gate-tokenizer"))).toBe(true);
    expect(itemHasMountedLab(byId("p-gate-sampling"))).toBe(true);
    expect(itemHasMountedLab(byId("p-gate-retrieval"))).toBe(false);
    expect(itemHasMountedLab(byId("p-gate-agent-trace"))).toBe(false);
    expect(itemHasMountedLab(byId("p-gate-cost"))).toBe(false);
  });

  it("builds the tokenizer trial lab with the trial text as starter text", () => {
    const item = index.items.find((i) => i.id === "p-gate-tokenizer")!;
    const lab = labForItem(item)!;
    expect(lab.labType).toBe("tokenizer");
    expect((lab.config as Record<string, unknown>).starterText).toBe(
      "The chef's knife gleamed beneath café lights.",
    );
  });
});

describe("filing rule", () => {
  it("the first filed answer stands; later practice changes nothing", () => {
    let filed = fileEvidence(new Map(), "x", { score01: 0, pass: false });
    filed = fileEvidence(filed, "x", { score01: 1, pass: true });
    expect(filed.get("x")).toEqual({ itemId: "x", score01: 0, pass: false });
  });
});

describe("verdicts (engine scoring only)", () => {
  it("all boundaries proven places the learner at World 6, challenge World 5", () => {
    const filed = filedWith(
      ["world-01", "world-02", "world-03", "world-04", "world-05"].map(
        (w) => [miniLabId(w), 1, true] as [string, number, boolean],
      ),
    );
    const verdict = placementVerdict(index, filed, structure);
    expect(verdict.attempted).toBe(true);
    expect(verdict.recommendedWorld).toBe("world-06");
    expect(verdict.challengeWorld).toBe("world-05");
    expect(Object.values(verdict.verdicts).every(Boolean)).toBe(true);
  });

  it("MC scores cannot move a band: identical mini-labs, opposite MC, identical verdict", () => {
    const miniPass = ["world-01", "world-02"].map(
      (w) => [miniLabId(w), 1, true] as [string, number, boolean],
    );
    const mcAllRight = ["world-01", "world-02"].flatMap((w) =>
      mcIds(w).map((id) => [id, 1, true] as [string, number, boolean]),
    );
    const mcAllWrong = ["world-01", "world-02"].flatMap((w) =>
      mcIds(w).map((id) => [id, 0, false] as [string, number, boolean]),
    );
    const a = placementVerdict(index, filedWith([...miniPass, ...mcAllRight]), structure);
    const b = placementVerdict(index, filedWith([...miniPass, ...mcAllWrong]), structure);
    expect(a.recommendedWorld).toBe("world-03");
    expect(b.recommendedWorld).toBe(a.recommendedWorld);
    expect(b.verdicts).toEqual(a.verdicts);
    // …but the screen is still reported, honestly labelled as a screen.
    expect(a.results[0].mcScore01).toBe(1);
    expect(b.results[0].mcScore01).toBe(0);
  });

  it("a failed first boundary places at World 1 even with perfect MC", () => {
    const filed = filedWith([
      [miniLabId("world-01"), 0, false],
      ...mcIds("world-01").map(
        (id) => [id, 1, true] as [string, number, boolean],
      ),
    ]);
    const verdict = placementVerdict(index, filed, structure);
    expect(verdict.recommendedWorld).toBe("world-01");
    expect(verdict.challengeWorld).toBeNull();
  });

  it("early stop: only the first boundary filed and proven places at World 2", () => {
    const filed = filedWith([[miniLabId("world-01"), 1, true]]);
    const verdict = placementVerdict(index, filed, structure);
    expect(verdict.recommendedWorld).toBe("world-02");
    expect(verdict.results).toHaveLength(1);
  });

  it("nothing filed is not an attempt — no placement may be recorded", () => {
    const verdict = placementVerdict(index, new Map(), structure);
    expect(verdict.attempted).toBe(false);
    expect(boundaryResults(index, new Map(), structure)).toEqual([]);
  });
});

describe("the M1-14 gate", () => {
  const passedState: LevelState = {
    status: "completed",
    labCompleted: true,
    challengePassed: true,
    bestScore01: 1,
    extrasBanked: false,
    attempts: 1,
    completedAt: "2026-12-06T00:00:00.000Z",
    contentVersion: 1,
  };

  it("is shut for a fresh chart and opens when Level 1 is complete", () => {
    const fresh: ProgressV1 = createFreshProgress(new Date("2026-12-06T12:00:00Z"));
    expect(placementAvailable(fresh, structure)).toBe(false);
    const afterL1: ProgressV1 = {
      ...fresh,
      levels: { "w1-l1": passedState },
    };
    expect(placementAvailable(afterL1, structure)).toBe(true);
  });
});
