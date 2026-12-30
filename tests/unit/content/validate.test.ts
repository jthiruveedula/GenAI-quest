/**
 * Content-validation suite — M1-T5 (architecture §5.4).
 * The valid fixture set must pass clean; each negative test mutates
 * exactly one thing and asserts the targeted rule id fires.
 */

import { describe, expect, it } from "vitest";
// @ts-expect-error — plain-ESM validation core shared with the CLI; no TS types ship with it.
import { RANK_LADDER, parseRegisteredFigures, parseRegisteredLabs, validateAll, validateContentSet, validateLevelSchema } from "../../../scripts/lib/content-core.mjs";
import type { Level } from "../../../src/content/types";
import { RANKS } from "../../../src/engine/ranks";
import { GOOD_OPTIONS, makeForkedSet, makeLevel, makePlacementV2, makeWorlds, validSet } from "./fixtures";

interface Finding { file: string; field: string; rule: string; message: string }
interface Result { errors: Finding[]; warnings: Finding[] }

const run = (set: ReturnType<typeof validSet>, options = GOOD_OPTIONS): Result =>
  validateAll(set, options) as Result;

const cloneSet = (): ReturnType<typeof validSet> => structuredClone(validSet());

function expectRule(set: ReturnType<typeof validSet>, rule: string, options = GOOD_OPTIONS) {
  const { errors } = run(set, options);
  expect(
    errors.map((e) => e.rule),
    `expected rule "${rule}" in ${JSON.stringify(errors, null, 2)}`,
  ).toContain(rule);
}

describe("valid fixture set", () => {
  it("passes schema + cross-file validation with zero errors (release mode)", () => {
    const { errors } = run(cloneSet());
    expect(errors).toEqual([]);
  });

  it("validateLevelSchema accepts a valid level", () => {
    expect(validateLevelSchema(makeLevel())).toEqual([]);
  });
});

describe("layer 1 — schema", () => {
  it("rejects a level missing a required field", () => {
    const set = cloneSet();
    delete (set.levels[0].data as Partial<Level>).title;
    expectRule(set, "schema");
  });

  it("rejects an unknown labType", () => {
    const set = cloneSet();
    (set.levels[0].data.lab as { labType: string }).labType = "holodeck";
    expectRule(set, "schema");
  });

  it("accepts the R2 narrative fields (departureLine / epilogue / nextWorldTeaser)", () => {
    const lv = makeLevel({
      departureLine: "The coast is charted. The terraces wait.",
      epilogue: "The bot answers again — quietly, within budget.",
      nextWorldTeaser: "Next: teach the machine to take instruction.",
    });
    expect(validateLevelSchema(lv)).toEqual([]);
  });

  it("rejects an empty departureLine", () => {
    expect(validateLevelSchema(makeLevel({ departureLine: "" })).length).toBeGreaterThan(0);
  });

  it("accepts a learner-facing label on a boss fault (and faults without one)", () => {
    const boss = cloneSet().levels[2].data;
    const faults = boss.lab.config.faults ?? [];
    faults[0] = { ...faults[0], label: "The stuffed context" };
    expect(validateLevelSchema(boss)).toEqual([]);
  });
});

describe("layer 2 — identity & structure rules", () => {
  it("unique-id: duplicate level id fails", () => {
    const set = cloneSet();
    set.levels.push(structuredClone(set.levels[0]));
    expectRule(set, "unique-id");
  });

  it("unique-slug: duplicate slug in a world fails", () => {
    const set = cloneSet();
    set.levels[1].data.slug = set.levels[0].data.slug;
    expectRule(set, "unique-slug");
  });

  it("unique-order: duplicate order in a world fails", () => {
    const set = cloneSet();
    set.levels[1].data.order = 1;
    expectRule(set, "unique-order");
  });

  it("folder-world-mismatch: file in the wrong world folder fails", () => {
    const set = cloneSet();
    set.levels[1].folder = "world-02-prompting";
    expectRule(set, "folder-world-mismatch");
  });

  it("id-world-mismatch: id prefix must match worldId", () => {
    const set = cloneSet();
    set.levels[1].data.id = "w2-l2";
    expectRule(set, "id-world-mismatch");
  });

  it("worlds-missing: worlds.json must list all six worlds", () => {
    const worlds = makeWorlds();
    worlds.worlds = worlds.worlds.filter((w) => w.id !== "world-06");
    const { errors } = validateContentSet(
      { worlds, levels: [] },
      GOOD_OPTIONS,
    ) as Result;
    expect(errors.map((e) => e.rule)).toContain("worlds-missing");
  });

  it("boss-not-max-order: boss must carry the world's max order", () => {
    const set = cloneSet();
    set.levels[2].data.order = 2;
    set.levels[1].data.order = 3;
    expectRule(set, "boss-not-max-order");
  });

  it("boss-prereq-incomplete: boss must require every level in its world", () => {
    const set = cloneSet();
    set.levels[2].data.prerequisites = ["w1-l1"];
    expectRule(set, "boss-prereq-incomplete");
  });
});

describe("layer 2 — prerequisite graph rules", () => {
  it("prereq-missing: prerequisite must exist", () => {
    const set = cloneSet();
    set.levels[1].data.prerequisites = ["w1-l7"];
    expectRule(set, "prereq-missing");
  });

  it("prereq-cycle: a cycle fails", () => {
    const set = cloneSet();
    set.levels[0].data.prerequisites = ["w1-l2"];
    expectRule(set, "prereq-cycle");
  });

  it("prereq-not-backward: same-world prerequisites must point backwards", () => {
    const set = cloneSet();
    set.levels[0].data.order = 2;
    set.levels[1].data.order = 1;
    expectRule(set, "prereq-not-backward");
  });

  it("prereq-later-world: prerequisites cannot point to a later world", () => {
    const set = cloneSet();
    const w2 = makeLevel({
      id: "w2-l1",
      worldId: "world-02",
      slug: "anatomy-of-a-prompt",
      order: 1,
      prerequisites: [],
    });
    set.levels.push({ data: w2, file: "content/worlds/world-02-prompting/01-anatomy-of-a-prompt.json", folder: "world-02-prompting" });
    set.levels[0].data.prerequisites = ["w2-l1"];
    expectRule(set, "prereq-later-world");
  });
});

describe("layer 2 — boss rules", () => {
  it("boss-fault-count: fewer than 3 planted faults fails", () => {
    const set = cloneSet();
    const faults = set.levels[2].data.lab.config.faults ?? [];
    set.levels[2].data.lab.config.faults = faults.slice(0, 2);
    expectRule(set, "boss-fault-count");
  });

  it("boss-fault-source-world: fault sourceLevel must be in the boss's world", () => {
    const set = cloneSet();
    const faults = set.levels[2].data.lab.config.faults ?? [];
    faults[0] = { ...faults[0], sourceLevel: "w2-l1" };
    expectRule(set, "boss-fault-source-world");
  });

  it("boss-grader-kind: boss challenges must use state-predicate or set-match", () => {
    const set = cloneSet();
    set.levels[2].data.challenge.grader = { kind: "numeric", target: 3, tolerancePct: 0, unit: "faults" };
    expectRule(set, "boss-grader-kind");
  });

  it("set-match-wrong-option: a set-match needs an option that is not correct", () => {
    const set = cloneSet();
    const grader = set.levels[2].data.challenge.grader as { labels: Record<string, string> };
    delete grader.labels["not-temperature-low"];
    expectRule(set, "set-match-wrong-option");
  });

  it("set-match-label: every expected item needs a label", () => {
    const set = cloneSet();
    const grader = set.levels[2].data.challenge.grader as { labels: Record<string, string> };
    delete grader.labels["fault-temperature"];
    expectRule(set, "set-match-label");
  });
});

describe("layer 2 — XP rules (§7.1)", () => {
  it("xp-sum: xpReward must equal passXp + lab XP", () => {
    const set = cloneSet();
    set.levels[0].data.xpReward = 75;
    expectRule(set, "xp-sum");
  });

  it("xp-pass-range: level passXp must be 40–60", () => {
    const set = cloneSet();
    set.levels[0].data.challenge.passXp = 30;
    set.levels[0].data.xpReward = 50;
    expectRule(set, "xp-pass-range");
  });

  it("xp-boss: boss xpReward must be 200", () => {
    const set = cloneSet();
    set.levels[2].data.challenge.passXp = 170;
    set.levels[2].data.xpReward = 190;
    expectRule(set, "xp-boss");
  });

  it("mc-xp-cap: multiple-choice passXp is capped at 15", () => {
    const set = cloneSet();
    set.levels[0].data.challenge.grader = {
      kind: "multiple-choice",
      options: ["Tokens", "Words"],
      correctIndex: 0,
      explanation: "Models predict tokens.",
    };
    expectRule(set, "mc-xp-cap");
  });

  it("mc-correct-index: correctIndex must be inside options", () => {
    const set = cloneSet();
    set.levels[0].data.challenge.grader = {
      kind: "multiple-choice",
      options: ["Tokens", "Words"],
      correctIndex: 5,
      explanation: "Models predict tokens.",
    };
    set.levels[0].data.challenge.passXp = 10;
    set.levels[0].data.xpReward = 30;
    expectRule(set, "mc-correct-index");
  });

  it("world-xp-total: a complete world must total 680–840 XP", () => {
    const levels = Array.from({ length: 8 }, (_, i) =>
      makeLevel({
        id: `w1-l${i + 1}`,
        slug: `mc-level-${i + 1}`,
        order: i + 1,
        prerequisites: i === 0 ? [] : [`w1-l${i}`],
        xpReward: 35,
        challenge: {
          prompt: "Pick one.",
          grader: { kind: "multiple-choice", options: ["a", "b"], correctIndex: 0, explanation: "Because." },
          passXp: 15,
          artefactLabel: "Warm-up answer",
        },
      }),
    );
    const boss = makeLevel({
      id: "w1-boss",
      slug: "boss",
      order: 9,
      type: "boss",
      xpReward: 200,
      prerequisites: levels.map((l) => l.id),
      challenge: {
        prompt: "Find faults.",
        grader: { kind: "set-match", expected: ["f1"], allowExtras: false },
        passXp: 180,
        artefactLabel: "Fault report",
      },
      lab: {
        labType: "pipeline-debug",
        title: "Debug",
        instructions: "Find faults.",
        config: {
          simulatedDataLabel: "Simulated",
          faults: [
            { id: "f1", description: "d", sourceLevel: "w1-l1" },
            { id: "f2", description: "d", sourceLevel: "w1-l2" },
            { id: "f3", description: "d", sourceLevel: "w1-l3" },
          ],
        },
        completableOffline: true,
      },
      hints: [
        { tier: 1, costXp: 10, text: "h1" },
        { tier: 2, costXp: 25, text: "h2" },
        { tier: 3, costXp: 50, text: "h3" },
        { tier: 4, costXp: 75, text: "h4" },
      ],
    });
    const set = {
      worlds: makeWorlds(),
      levels: [...levels, boss].map((data) => ({
        data,
        file: `content/worlds/world-01-foundations/${data.slug}.json`,
        folder: "world-01-foundations",
      })),
    };
    const { errors } = run(set);
    expect(errors.map((e) => e.rule)).toContain("world-xp-total");
    expect(errors.map((e) => e.rule)).not.toContain("xp-sum");
  });
});

describe("layer 2 — difficulty, hints, labs, figures", () => {
  it("difficulty-decreasing: difficulty may not drop within a world", () => {
    const set = cloneSet();
    set.levels[0].data.difficulty = "intermediate";
    expectRule(set, "difficulty-decreasing");
  });

  it("difficulty-world6-floor: World 6 must be advanced+", () => {
    const lv = makeLevel({ id: "w6-l1", worldId: "world-06", slug: "lora-in-depth", order: 1, prerequisites: [], difficulty: "beginner" });
    const set = {
      worlds: makeWorlds(),
      levels: [{ data: lv, file: "content/worlds/world-06-advanced/01-lora.json", folder: "world-06-advanced" }],
    };
    expectRule(set, "difficulty-world6-floor");
  });

  it("hints-cost: hint costs are fixed by tier (§7.4)", () => {
    const set = cloneSet();
    set.levels[0].data.hints[1] = { ...set.levels[0].data.hints[1], costXp: 20 };
    expectRule(set, "hints-cost");
  });

  it("hints-count: a level has exactly 3 hints", () => {
    const set = cloneSet();
    set.levels[0].data.hints = set.levels[0].data.hints.slice(0, 2);
    expectRule(set, "hints-count");
  });

  it("hints-count: a boss has exactly 4 hint tiers — the engine's boss table length (R2)", () => {
    const short = cloneSet();
    short.levels[2].data.hints = short.levels[2].data.hints.slice(0, 3);
    expectRule(short, "hints-count");
    const long = cloneSet();
    long.levels[2].data.hints = [
      ...long.levels[2].data.hints,
      { tier: 5, costXp: 100, text: "A fifth tier the engine would sell with nothing behind it" },
    ];
    expectRule(long, "hints-count");
  });

  it("hints-cost: boss tier costs follow the boss table [10, 25, 50, 75] (R2)", () => {
    const set = cloneSet();
    set.levels[2].data.hints[3] = { ...set.levels[2].data.hints[3], costXp: 100 };
    expectRule(set, "hints-cost");
  });

  it("generic-quiz-forbidden: no generic-quiz main lab in Worlds 3–6", () => {
    const lv = makeLevel({
      id: "w3-l1",
      worldId: "world-03",
      slug: "what-an-embedding-is",
      order: 1,
      prerequisites: [],
      difficulty: "intermediate",
      lab: {
        labType: "generic-quiz",
        title: "Quiz",
        instructions: "Answer.",
        config: { simulatedDataLabel: "Simulated" },
        completableOffline: true,
      },
    });
    const set = {
      worlds: makeWorlds(),
      levels: [{ data: lv, file: "content/worlds/world-03-rag/01-embeddings.json", folder: "world-03-rag" }],
    };
    expectRule(set, "generic-quiz-forbidden");
  });

  it("lab-not-registered: labType must have a registered component", () => {
    expectRule(cloneSet(), "lab-not-registered", { ...GOOD_OPTIONS, registeredLabs: ["sampling-visualizer"] });
  });

  it("figure-unknown: figureId must exist in the figure registry", () => {
    expectRule(cloneSet(), "figure-unknown", { ...GOOD_OPTIONS, knownFigures: [] });
  });

  it("comparison-shape: comparison rows must match the column count", () => {
    const set = cloneSet();
    set.levels[0].data.concept.blocks.push({
      kind: "comparison",
      columns: ["A", "B"],
      rows: [{ label: "row", cells: ["only-one"] }],
    });
    expectRule(set, "comparison-shape");
  });
});

describe("layer 2 — source & fact-check gates (§5.2/§5.3)", () => {
  it("godeeper-unconfirmed: a published level may not cite an unconfirmed source", () => {
    const set = cloneSet();
    set.levels[0].data.goDeeper[0] = { ...set.levels[0].data.goDeeper[0], status: "unconfirmed" };
    expectRule(set, "godeeper-unconfirmed");
  });

  it("godeeper-stale-world5: World 5 sources must be verified within 12 months", () => {
    const lv = makeLevel({
      id: "w5-l1",
      worldId: "world-05",
      slug: "evals-first",
      order: 1,
      prerequisites: [],
      difficulty: "intermediate",
      lab: {
        labType: "cost-calculator",
        title: "Cost lab",
        instructions: "Price a feature.",
        config: { simulatedDataLabel: "Simulated prices" },
        completableOffline: true,
      },
      goDeeper: [
        {
          title: "Some Official Doc",
          authorsOrOrg: "Provider",
          year: 2024,
          type: "official-doc",
          url: "https://example.com/doc",
          note: "Operational guidance.",
          verifiedOn: "2024-01-01",
          status: "verified",
        },
      ],
    });
    const set = {
      worlds: makeWorlds(),
      levels: [{ data: lv, file: "content/worlds/world-05-production/01-evals.json", folder: "world-05-production" }],
    };
    expectRule(set, "godeeper-stale-world5");
  });

  it("factcheck-gate: unsigned published levels fail release builds but only warn in dev", () => {
    const set = cloneSet();
    set.levels[0].data.factCheck = { status: "pending", reviewer: null, date: null };
    expectRule(set, "factcheck-gate", { ...GOOD_OPTIONS, release: true });
    const dev = run(set, { ...GOOD_OPTIONS, release: false });
    expect(dev.errors.map((e) => e.rule)).not.toContain("factcheck-gate");
    expect(dev.warnings.map((e) => e.rule)).toContain("factcheck-gate");
  });

  it("release scope: a forthcoming world's gates downgrade to warnings in BOTH modes", () => {
    const set = cloneSet();
    // World 1 becomes forthcoming: its levels keep their shape checks,
    // but the release gates no longer apply to them.
    set.worlds.worlds[0].releaseStatus = "forthcoming";
    set.levels[0].data.factCheck = { status: "pending", reviewer: null, date: null };
    for (const mode of [true, false]) {
      const { errors, warnings } = run(set, {
        ...GOOD_OPTIONS,
        release: mode,
        registeredLabs: ["sampling-visualizer"], // the boss's pipeline-debug is unregistered
      });
      expect(errors.map((e) => e.rule)).not.toContain("lab-not-registered");
      expect(errors.map((e) => e.rule)).not.toContain("factcheck-gate");
      const lab = warnings.filter((w) => w.rule === "lab-not-registered");
      expect(lab.length).toBeGreaterThan(0);
      expect(lab.every((w) => w.message.includes("forthcoming"))).toBe(true);
      const fact = warnings.filter((w) => w.rule === "factcheck-gate");
      expect(fact.length).toBeGreaterThan(0);
      expect(fact.every((w) => w.message.includes("forthcoming"))).toBe(true);
    }
    // …and flipping the same world back to published restores the errors.
    set.worlds.worlds[0].releaseStatus = "published";
    const rel = run(set, { ...GOOD_OPTIONS, release: true, registeredLabs: ["sampling-visualizer"] });
    expect(rel.errors.map((e) => e.rule)).toContain("lab-not-registered");
    expect(rel.errors.map((e) => e.rule)).toContain("factcheck-gate");
  });

  it("worlds-release-status: an unknown releaseStatus value is an error", () => {
    const set = cloneSet();
    (set.worlds.worlds[1] as { releaseStatus: string }).releaseStatus = "draft";
    expectRule(set, "worlds-release-status");
  });
});

describe("layer 2 — boss transfer audit (panel M1-13)", () => {
  it("boss-fault-combination: a boss with no combination fault fails (release)", () => {
    const set = cloneSet();
    for (const f of set.levels[2].data.lab.config.faults ?? []) delete f.kind;
    expectRule(set, "boss-fault-combination");
  });

  it("boss-fault-symptom: a boss with no symptom-only fault fails (release)", () => {
    const set = cloneSet();
    for (const f of set.levels[2].data.lab.config.faults ?? []) delete f.kind;
    expectRule(set, "boss-fault-symptom");
  });

  it("boss transfer rules only warn in dev for legacy (kind-less) bosses", () => {
    const set = cloneSet();
    for (const f of set.levels[2].data.lab.config.faults ?? []) delete f.kind;
    const dev = run(set, { ...GOOD_OPTIONS, release: false });
    expect(dev.errors.map((e) => e.rule)).not.toContain("boss-fault-combination");
    expect(dev.warnings.map((e) => e.rule)).toContain("boss-fault-combination");
    expect(dev.warnings.map((e) => e.rule)).toContain("boss-fault-symptom");
  });

  it("boss-fault-interacts-missing: a combination fault must name real sibling faults", () => {
    const set = cloneSet();
    const faults = set.levels[2].data.lab.config.faults ?? [];
    (faults[0] as { interactsWith: string[] }).interactsWith = ["fault-does-not-exist"];
    expectRule(set, "boss-fault-interacts-missing");
  });

  it("boss-fault-combination: a combination fault without interactsWith fails", () => {
    const set = cloneSet();
    const faults = set.levels[2].data.lab.config.faults ?? [];
    delete (faults[0] as { interactsWith?: string[] }).interactsWith;
    expectRule(set, "boss-fault-combination");
  });

  it("boss-fault-symptom: a symptom-only fault without a misleading cue fails", () => {
    const set = cloneSet();
    const faults = set.levels[2].data.lab.config.faults ?? [];
    delete (faults[2] as { misleadingCue?: string }).misleadingCue;
    expectRule(set, "boss-fault-symptom");
  });

  it("boss-artefact-reuse: a boss reusing a level's artefact fails", () => {
    const set = cloneSet();
    const boss = set.levels[2].data;
    const l1 = set.levels[0].data;
    boss.lab = { ...structuredClone(l1.lab), config: structuredClone(l1.lab.config) };
    boss.challenge = { ...boss.challenge, prompt: l1.challenge.prompt };
    expectRule(set, "boss-artefact-reuse");
  });
});

describe("layer 2 — forked route (panel M1-16)", () => {
  it("a complete route-declared world (5 spine + fork of 3) passes clean", () => {
    const { errors } = run(makeForkedSet());
    expect(errors).toEqual([]);
  });

  it("fork-role-count: 6 spine + 2 fork fails", () => {
    const set = makeForkedSet();
    set.levels[6].data.role = "spine";
    delete set.levels[6].data.forkGroup;
    expectRule(set, "fork-role-count");
  });

  it("fork-group-multiple: two fork groups in one world fails", () => {
    const set = makeForkedSet();
    set.levels[7].data.forkGroup = "w1-fork-b";
    expectRule(set, "fork-group-multiple");
  });

  it("fork-group-missing: a fork level without a forkGroup fails", () => {
    const set = makeForkedSet();
    delete set.levels[6].data.forkGroup;
    expectRule(set, "fork-group-missing");
  });

  it("fork-group-on-spine: a spine level carrying a forkGroup fails", () => {
    const set = makeForkedSet();
    set.levels[0].data.forkGroup = "w1-fork-a";
    expectRule(set, "fork-group-on-spine");
  });

  it("fork-quota-range: a quota larger than the fork group fails", () => {
    const set = makeForkedSet();
    const w = set.worlds.worlds[0] as { route: { forkQuota: number } };
    w.route.forkQuota = 4;
    expectRule(set, "fork-quota-range");
  });

  it("boss-fork-prereq: fork levels must not be boss prerequisites", () => {
    const set = makeForkedSet();
    set.levels[8].data.prerequisites = [...set.levels[8].data.prerequisites, "w1-l6"];
    expectRule(set, "boss-fork-prereq");
  });

  it("boss-prereq-incomplete still fires for a missing spine level in a forked world", () => {
    const set = makeForkedSet();
    set.levels[8].data.prerequisites = set.levels[8].data.prerequisites.filter((p) => p !== "w1-l3");
    expectRule(set, "boss-prereq-incomplete");
  });
});

describe("layer 2 — placement v2 (panel M1-15)", () => {
  const runPlacement = (placement: unknown) =>
    validateAll({ placement }, GOOD_OPTIONS) as Result;

  it("a valid v2 placement passes with zero errors", () => {
    const { errors } = runPlacement(makePlacementV2());
    expect(errors).toEqual([]);
  });

  it("placement-mini-lab-count: fewer than 5 mini-labs fails", () => {
    const p = makePlacementV2();
    p.items = p.items.filter((i) => i.id !== "p-boundary-cost");
    expect(runPlacement(p).errors.map((e) => e.rule)).toContain("placement-mini-lab-count");
  });

  it("placement-boundary-coverage: a missing boundary world fails", () => {
    const p = makePlacementV2();
    (p.items[4] as { worldId: string }).worldId = "world-03";
    expect(runPlacement(p).errors.map((e) => e.rule)).toContain("placement-boundary-coverage");
  });

  it("placement-boundary-grader: each boundary has its named grader kind", () => {
    const p = makePlacementV2();
    (p.items[2] as { grader: unknown }).grader = { kind: "numeric", target: 2, tolerancePct: 5, unit: "docs" };
    expect(runPlacement(p).errors.map((e) => e.rule)).toContain("placement-boundary-grader");
  });

  it("placement-mini-lab-type: a mini-lab without labType fails", () => {
    const p = makePlacementV2();
    delete (p.items[0] as { labType?: string }).labType;
    expect(runPlacement(p).errors.map((e) => e.rule)).toContain("placement-mini-lab-type");
  });

  it("placement-mc-cap: more than 6 MC screen items fails", () => {
    const p = makePlacementV2();
    const mc = p.items[p.items.length - 1];
    for (let n = 0; n < 6; n++) p.items.push({ ...structuredClone(mc), id: `p-screen-extra-${n}` });
    expect(runPlacement(p).errors.map((e) => e.rule)).toContain("placement-mc-cap");
  });

  it("placement-mc-screen-flag: an MC item without screenOnly fails", () => {
    const p = makePlacementV2();
    delete (p.items[p.items.length - 1] as { screenOnly?: boolean }).screenOnly;
    expect(runPlacement(p).errors.map((e) => e.rule)).toContain("placement-mc-screen-flag");
  });

  it("placement-bands: missing bands fails", () => {
    const p = makePlacementV2() as Partial<ReturnType<typeof makePlacementV2>>;
    delete p.bands;
    expect(runPlacement(p).errors.map((e) => e.rule)).toContain("placement-bands");
  });

  it("placement-v1-deprecated: a v1 file warns but does not error", () => {
    const { errors, warnings } = runPlacement({
      schemaVersion: 1,
      items: [
        {
          id: "p-legacy",
          worldId: "world-01",
          kind: "multiple-choice",
          prompt: "Legacy item?",
          grader: { kind: "multiple-choice", options: ["a", "b"], correctIndex: 0, explanation: "Legacy." },
        },
      ],
    });
    expect(errors).toEqual([]);
    expect(warnings.map((e) => e.rule)).toContain("placement-v1-deprecated");
  });
});

describe("layer 2 — rank ladder drift guard (panel R2, Game Designer #2)", () => {
  it("the validator's RANK_LADDER mirrors src/engine/ranks.ts exactly", () => {
    expect(RANK_LADDER).toEqual(
      RANKS.map((r) => ({ name: r.name, minLifetimeXp: r.minLifetimeXp })),
    );
  });
});

/** A complete world of 8 sequential levels + boss at a given passXp. */
function makeCompleteWorld(worldNum: 1 | 2, passXp: number) {
  const w = `w${worldNum}`;
  const folder = worldNum === 1 ? "world-01-foundations" : "world-02-prompting";
  const worldId = worldNum === 1 ? "world-01" : "world-02";
  const hints = (count: number) =>
    [10, 25, 50, 75].slice(0, count).map((costXp, i) => ({ tier: i + 1, costXp, text: `Hint ${i + 1}` }));
  const levels: Level[] = Array.from({ length: 8 }, (_, i) =>
    makeLevel({
      id: `${w}-l${i + 1}`,
      worldId: worldId as Level["worldId"],
      slug: `supply-level-${i + 1}`,
      order: i + 1,
      prerequisites: i === 0 ? [] : [`${w}-l${i}`],
      xpReward: passXp + 20,
      challenge: {
        prompt: "Predict the token count of the sample sentence.",
        grader: { kind: "numeric", target: 42, tolerancePct: 5, unit: "tokens" },
        passXp,
        artefactLabel: "Token count prediction",
      },
    }),
  );
  const boss = makeLevel({
    id: `${w}-boss`,
    worldId: worldId as Level["worldId"],
    slug: "supply-boss",
    order: 9,
    type: "boss",
    xpReward: 200,
    prerequisites: levels.map((l) => l.id),
    lab: {
      labType: "pipeline-debug",
      title: "Debug",
      instructions: "Find faults.",
      config: {
        simulatedDataLabel: "Simulated",
        faults: [
          { id: "f1", description: "d", sourceLevel: `${w}-l1`, kind: "combination", interactsWith: ["f2"] },
          { id: "f2", description: "d", sourceLevel: `${w}-l2`, kind: "direct" },
          { id: "f3", description: "d", sourceLevel: `${w}-l1`, kind: "symptom-only", misleadingCue: "The invoice looks like a pricing-tier change" },
        ],
      },
      completableOffline: true,
    },
    challenge: {
      prompt: "Find all planted faults.",
      grader: {
        kind: "set-match",
        expected: ["f1", "f2", "f3"],
        allowExtras: false,
        labels: { f1: "Fault 1", f2: "Fault 2", f3: "Fault 3", x1: "Not a fault" },
      },
      passXp: 180,
      artefactLabel: "Fault report",
    },
    hints: hints(4) as Level["hints"],
  });
  return [...levels, boss].map((data) => ({
    data,
    file: `content/worlds/${folder}/${data.slug}.json`,
    folder,
  }));
}

describe("layer 2 — rank supply (panel R2, Game Designer #2)", () => {
  it("rank-supply: a minimum-XP world cannot fund the rank its boss pass grants", () => {
    const set = { worlds: makeWorlds(), levels: makeCompleteWorld(1, 40) };
    const { errors } = run(set as ReturnType<typeof validSet>);
    expect(errors.map((e) => e.rule)).toContain("rank-supply");
    /* 680 XP is inside the §7.1 world band — the failure is the rank, not the band. */
    expect(errors.map((e) => e.rule)).not.toContain("world-xp-total");
  });

  it("a maximum-XP world funds its rank and passes clean", () => {
    const set = { worlds: makeWorlds(), levels: makeCompleteWorld(1, 60) };
    const { errors } = run(set as ReturnType<typeof validSet>);
    expect(errors).toEqual([]);
  });

  it("rank-supply is cumulative: two minimum worlds miss the second boundary too", () => {
    const set = {
      worlds: makeWorlds(),
      levels: [...makeCompleteWorld(1, 40), ...makeCompleteWorld(2, 40)],
    };
    const { errors } = run(set as ReturnType<typeof validSet>);
    const rankErrors = errors.filter((e) => e.rule === "rank-supply");
    expect(rankErrors.map((e) => e.field)).toEqual(
      expect.arrayContaining(["worlds.world-01", "worlds.world-02"]),
    );
  });

  it("rank-supply stops at the first incomplete world (no assertion past a hole)", () => {
    const set = cloneSet(); // validSet: 2 levels + boss — world-01 incomplete
    const { errors } = run(set);
    expect(errors.map((e) => e.rule)).not.toContain("rank-supply");
  });
});

/**
 * A route-declared World 1 mirroring the real W1 graph (R2 Finding 3):
 * spine l1 → l2 → l4 → l5 → l6; fork group {l3, l7, l8} entering from
 * l2; boss gated on the spine only. Every opener below is sourced to a
 * prerequisite or a pre-fork spine level (l1/l2), so the set is valid.
 */
function makeOpenerSet() {
  const worlds = makeWorlds();
  worlds.worlds[0] = { ...worlds.worlds[0], route: { spineCount: 5, forkGroupSize: 3, forkQuota: 2 } };
  const lab = (sourceLevel?: string): Level["lab"] => ({
    labType: "tokenizer",
    title: "Lab",
    instructions: "Run the lab.",
    config: {
      simulatedDataLabel: "Simulated",
      ...(sourceLevel
        ? {
            opener: {
              id: "opener",
              sourceLevel,
              xpBonus: 5,
              prompt: "Recall the earlier material.",
              grader: { kind: "numeric", target: 1, tolerancePct: 5, unit: "tokens" },
            },
          }
        : {}),
    },
    completableOffline: true,
  });
  const xp = {
    xpReward: 75,
    challenge: {
      prompt: "Predict the token count of the sample sentence.",
      grader: { kind: "numeric", target: 42, tolerancePct: 5, unit: "tokens" },
      passXp: 55,
      artefactLabel: "Token count prediction",
    },
  } as const;
  const mk = (
    id: string,
    order: number,
    role: "spine" | "fork",
    prerequisites: string[],
    openerSource?: string,
  ): Level =>
    makeLevel({
      id,
      slug: `opener-${id}`,
      order,
      role,
      ...(role === "fork" ? { forkGroup: "w1-fork-a" } : {}),
      prerequisites,
      lab: lab(openerSource),
      ...xp,
    });
  const levels: Level[] = [
    mk("w1-l1", 1, "spine", []),
    mk("w1-l2", 2, "spine", ["w1-l1"]),
    mk("w1-l3", 3, "fork", ["w1-l2"], "w1-l2"),
    mk("w1-l4", 4, "spine", ["w1-l2"], "w1-l2"),
    mk("w1-l5", 5, "spine", ["w1-l4"], "w1-l2"),
    mk("w1-l6", 6, "spine", ["w1-l5"], "w1-l5"),
    mk("w1-l7", 7, "fork", ["w1-l1", "w1-l2"], "w1-l1"),
    mk("w1-l8", 8, "fork", ["w1-l1", "w1-l2"], "w1-l2"),
  ];
  const bossBase = validSet().levels[2].data;
  const boss = makeLevel({
    ...bossBase,
    order: 9,
    prerequisites: ["w1-l1", "w1-l2", "w1-l4", "w1-l5", "w1-l6"],
    lab: {
      ...bossBase.lab,
      config: {
        ...bossBase.lab.config,
        opener: {
          id: "boss-opener",
          sourceLevel: "w1-l5",
          xpBonus: 5,
          prompt: "Recall context windows.",
          grader: { kind: "numeric", target: 1, tolerancePct: 5, unit: "tokens" },
        },
      },
    },
  });
  return {
    worlds,
    levels: [...levels, boss].map((data) => ({
      data,
      file: `content/worlds/world-01-foundations/${data.slug}.json`,
      folder: "world-01-foundations",
    })),
  };
}

function setOpenerSource(set: ReturnType<typeof makeOpenerSet>, id: string, source: string) {
  const entry = set.levels.find((e) => e.data.id === id);
  if (!entry) throw new Error(`fixture level ${id} missing`);
  const config = entry.data.lab.config as { opener: { sourceLevel: string } };
  config.opener.sourceLevel = source;
}

describe("layer 2 — retrieval opener sources (panel R2, Game Designer #3)", () => {
  it("openers sourced to prerequisites / pre-fork spine pass clean", () => {
    const { errors } = run(makeOpenerSet() as ReturnType<typeof validSet>);
    expect(errors).toEqual([]);
  });

  it("opener-source-charted: a spine level may not source a fork level it never requires", () => {
    const set = makeOpenerSet();
    setOpenerSource(set, "w1-l4", "w1-l3"); // the real W1 violation
    expectRule(set as ReturnType<typeof validSet>, "opener-source-charted");
  });

  it("opener-source-charted: a fork level may not source a fork sibling (any-order fork)", () => {
    const set = makeOpenerSet();
    setOpenerSource(set, "w1-l8", "w1-l7"); // the real W1 violation
    expectRule(set as ReturnType<typeof validSet>, "opener-source-charted");
  });

  it("opener-source-charted: a fork level may not source spine past the fork entry", () => {
    const set = makeOpenerSet();
    setOpenerSource(set, "w1-l7", "w1-l6"); // the real W1 violation
    expectRule(set as ReturnType<typeof validSet>, "opener-source-charted");
  });

  it("opener-source-charted: a source level that does not exist fails", () => {
    const set = makeOpenerSet();
    setOpenerSource(set, "w1-l5", "w1-l9");
    expectRule(set as ReturnType<typeof validSet>, "opener-source-charted");
  });
});

describe("layer 2 — lab.config blocks (code review H-3)", () => {
  const cfgOf = (set: ReturnType<typeof validSet>, i = 0): Record<string, unknown> =>
    set.levels[i].data.lab.config as Record<string, unknown>;
  const expectNoRule = (set: ReturnType<typeof validSet>, rule: string) => {
    const { errors } = run(set);
    expect(errors.map((e) => e.rule), JSON.stringify(errors, null, 2)).not.toContain(rule);
  };

  /* ---- prediction ---- */

  it("lab-config-prediction: a valid numeric prediction passes", () => {
    const set = cloneSet();
    cfgOf(set).prediction = {
      id: "p1", prompt: "Commit a count.", reveal: "It was 7.",
      grader: { kind: "numeric", target: 7, tolerancePct: 10, unit: "tokens" },
    };
    expectNoRule(set, "lab-config-prediction");
    expect(validateLevelSchema(set.levels[0].data)).toEqual([]);
  });

  it("lab-config-prediction: a grader kind the gate cannot render fails", () => {
    const set = cloneSet();
    cfgOf(set).prediction = {
      id: "p1", prompt: "Order the steps.", reveal: "The order was…",
      grader: { kind: "sequence-match", expected: ["a", "b"], allowSubstitutions: false },
    };
    expectRule(set, "lab-config-prediction");
  });

  it("lab-config-prediction: a numeric prediction without a target fails", () => {
    const set = cloneSet();
    cfgOf(set).prediction = {
      id: "p1", prompt: "Commit a count.", reveal: "It was 7.",
      grader: { kind: "numeric", tolerancePct: 10, unit: "tokens" },
    };
    expectRule(set, "lab-config-prediction");
  });

  it("lab-config-prediction: a multiple-choice prediction with correctIndex outside its options fails", () => {
    const set = cloneSet();
    cfgOf(set).prediction = {
      id: "p1", prompt: "Pick one.", reveal: "The second.",
      grader: { kind: "multiple-choice", options: ["x", "y"], correctIndex: 5 },
    };
    expectRule(set, "lab-config-prediction");
  });

  it("lab-config-prediction: a prediction without a reveal fails", () => {
    const set = cloneSet();
    cfgOf(set).prediction = {
      id: "p1", prompt: "Commit a count.",
      grader: { kind: "numeric", target: 7, tolerancePct: 10, unit: "tokens" },
    };
    expectRule(set, "lab-config-prediction");
  });

  /* ---- mastery ---- */

  it("lab-config-mastery: rungs out of order fail (C must sit below B)", () => {
    const set = cloneSet();
    cfgOf(set).mastery = { metric: "score01", thresholds: { C: 0.8, B: 0.75, A: 0.9, S: 1.0 } };
    expectRule(set, "lab-config-mastery");
  });

  it("lab-config-mastery: a threshold outside 0..1 fails", () => {
    const set = cloneSet();
    cfgOf(set).mastery = { metric: "score01", thresholds: { C: 0.5, B: 0.75, A: 0.9, S: 1.5 } };
    expectRule(set, "lab-config-mastery");
  });

  it("lab-config-mastery: S below A fails", () => {
    const set = cloneSet();
    cfgOf(set).mastery = { metric: "score01", thresholds: { C: 0.5, B: 0.75, A: 0.9, S: 0.85 } };
    expectRule(set, "lab-config-mastery");
  });

  it("lab-config-mastery: the boss shape (no C, S equal to A) passes — S is extras-gated there", () => {
    const set = cloneSet();
    cfgOf(set).mastery = { metric: "score01 (set-match recall)", thresholds: { B: 0.8, A: 1.0, S: 1.0 } };
    expectNoRule(set, "lab-config-mastery");
  });

  /* ---- shortcutVariant ---- */

  it("lab-config-shortcut: a valid shortcut (tolerance 0 vs the main 5%) passes", () => {
    const set = cloneSet();
    cfgOf(set).shortcutVariant = {
      id: "sc", label: "Surveyor's Shortcut", rule: "Exact or nothing.",
      challenge: { prompt: "Exact count?", grader: { kind: "numeric", target: 42, tolerancePct: 0, unit: "tokens" }, passXp: 50 },
    };
    expectNoRule(set, "lab-config-shortcut");
  });

  it("lab-config-shortcut: a tolerance no tighter than the main challenge fails", () => {
    const set = cloneSet();
    cfgOf(set).shortcutVariant = {
      id: "sc", label: "Shortcut", rule: "Same as the main run.",
      challenge: { prompt: "Count?", grader: { kind: "numeric", target: 42, tolerancePct: 5, unit: "tokens" }, passXp: 50 },
    };
    expectRule(set, "lab-config-shortcut");
  });

  it("lab-config-shortcut: a missing tolerance fails (the runtime cannot tighten an absent one)", () => {
    const set = cloneSet();
    cfgOf(set).shortcutVariant = {
      id: "sc", label: "Shortcut", rule: "Tighter, somehow.",
      challenge: { prompt: "Count?", grader: { kind: "numeric", target: 42, unit: "tokens" }, passXp: 50 },
    };
    expectRule(set, "lab-config-shortcut");
  });

  /* ---- opener shape + conceptTag ---- */

  const openerBase = {
    id: "op", sourceLevel: "w1-l1", xpBonus: 5, prompt: "Recall.",
    grader: { kind: "numeric", target: 1, tolerancePct: 5, unit: "tokens" },
  };

  it("lab-config-opener: xpBonus of zero fails (the engine pays it as the review bonus)", () => {
    const set = cloneSet();
    cfgOf(set, 1).opener = { ...openerBase, xpBonus: 0 };
    expectRule(set, "lab-config-opener");
  });

  it("lab-config-opener: a missing xpBonus fails", () => {
    const set = cloneSet();
    cfgOf(set, 1).opener = {
      id: "op", sourceLevel: "w1-l1", prompt: "Recall.",
      grader: { kind: "numeric", target: 1, tolerancePct: 5, unit: "tokens" },
    };
    expectRule(set, "lab-config-opener");
  });

  it("lab-config-opener: a malformed sourceLevel fails", () => {
    const set = cloneSet();
    cfgOf(set, 1).opener = { ...openerBase, sourceLevel: "level-1" };
    expectRule(set, "lab-config-opener");
  });

  it("opener-concept-tag: a tag the source level teaches passes; one it does not teach fails (panel R3)", () => {
    const set = makeOpenerSet();
    // Fixture levels teach ["llm-basics", "next-token-prediction"] (makeLevel defaults).
    const l3 = set.levels.find((e) => e.data.id === "w1-l3");
    if (!l3) throw new Error("fixture level w1-l3 missing");
    const cfg = l3.data.lab.config as Record<string, unknown>;
    cfg.opener = { ...(cfg.opener as object), conceptTag: "next-token-prediction" };
    expect(run(set as ReturnType<typeof validSet>).errors.map((e) => e.rule)).not.toContain("opener-concept-tag");
    cfg.opener = { ...(cfg.opener as object), conceptTag: "attention-heads" };
    expectRule(set as ReturnType<typeof validSet>, "opener-concept-tag");
  });

  it("schema: conceptTag is accepted on an opener and an empty conceptTag is rejected (panel R3)", () => {
    const set = cloneSet();
    cfgOf(set, 1).opener = { ...openerBase, conceptTag: "tokens" };
    expect(validateLevelSchema(set.levels[1].data)).toEqual([]);
    cfgOf(set, 1).opener = { ...openerBase, conceptTag: "" };
    expect(validateLevelSchema(set.levels[1].data).length).toBeGreaterThan(0);
  });

  /* ---- state-predicate state shape (the L3/L6 bug class) ---- */

  const statePredicateChallenge = (checks: unknown[]) => ({
    prompt: "Set the machine state.",
    grader: { kind: "state-predicate", checks },
    passXp: 50,
    artefactLabel: "Machine state",
  });

  it("lab-config-state-shape: a checked path declared in targetState passes", () => {
    const set = cloneSet();
    set.levels[0].data.challenge = statePredicateChallenge([
      { path: "positionAdded", op: "eq", value: true },
    ]) as Level["challenge"];
    cfgOf(set).targetState = { positionAdded: true };
    expectNoRule(set, "lab-config-state-shape");
  });

  it("lab-config-state-shape: a checked path missing from targetState fails (the L3 bug)", () => {
    const set = cloneSet();
    set.levels[0].data.challenge = statePredicateChallenge([
      { path: "positionAdded", op: "eq", value: true },
    ]) as Level["challenge"];
    cfgOf(set).targetState = { somethingElse: true };
    expectRule(set, "lab-config-state-shape");
  });

  it("lab-config-state-shape: a state-predicate level with no declared shape at all fails", () => {
    const set = cloneSet();
    set.levels[0].data.challenge = statePredicateChallenge([
      { path: "positionAdded", op: "eq", value: true },
    ]) as Level["challenge"];
    expectRule(set, "lab-config-state-shape");
  });

  it("lab-config-state-shape: a station field the station does not declare fails (the L6 bug)", () => {
    const set = cloneSet();
    set.levels[0].data.challenge = statePredicateChallenge([
      { path: "factual.temperature", op: "lte", value: 0.3 },
      { path: "factual.topK", op: "eq", value: 0 },
    ]) as Level["challenge"];
    cfgOf(set).stations = [
      { id: "factual", label: "Station A", stateShape: { temperature: "number 0..2" } },
    ];
    expectRule(set, "lab-config-state-shape");
  });

  it("lab-config-state-shape: station paths fully declared in stateShape pass", () => {
    const set = cloneSet();
    set.levels[0].data.challenge = statePredicateChallenge([
      { path: "factual.temperature", op: "lte", value: 0.3 },
      { path: "creative.topP", op: "gte", value: 0.9 },
    ]) as Level["challenge"];
    cfgOf(set).stations = [
      { id: "factual", label: "Station A", stateShape: { temperature: "number 0..2", topP: "number 0..1" } },
      { id: "creative", label: "Station B", stateShape: { temperature: "number 0..2", topP: "number 0..1" } },
    ];
    expectNoRule(set, "lab-config-state-shape");
  });

  /* ---- prompt-builder bench modes ---- */

  const promptBuilderLab = (config: Record<string, unknown>): Level["lab"] => ({
    labType: "prompt-builder",
    title: "Prompt Bench",
    instructions: "Work the bench.",
    config: { simulatedDataLabel: "Simulated", ...config },
    completableOffline: true,
  });

  it("lab-config-mode: a prompt-builder bench with a mode and scenario data passes", () => {
    const set = cloneSet();
    set.levels[0].data.lab = promptBuilderLab({ mode: "role-bench", messages: [{ role: "system", text: "…" }] });
    expectNoRule(set, "lab-config-mode");
  });

  it("lab-config-mode: a prompt-builder bench with no mode fails", () => {
    const set = cloneSet();
    set.levels[0].data.lab = promptBuilderLab({ messages: [{ role: "system", text: "…" }] });
    expectRule(set, "lab-config-mode");
  });

  it("lab-config-mode: a prompt-builder bench with a mode but no scenario data fails", () => {
    const set = cloneSet();
    set.levels[0].data.lab = promptBuilderLab({ mode: "role-bench" });
    expectRule(set, "lab-config-mode");
  });

  /* ---- unknown keys warn, never error ---- */

  it("lab-config-unknown-key: a typo'd config block warns (and does not error)", () => {
    const set = cloneSet();
    cfgOf(set).prediciton = { prompt: "A typo of prediction" };
    const { errors, warnings } = run(set);
    expect(warnings.map((w) => w.rule)).toContain("lab-config-unknown-key");
    expect(errors.map((e) => e.rule)).not.toContain("lab-config-unknown-key");
  });

  /* ---- figure registry availability (code review M-3) ---- */

  it("figure-registry-unavailable: without a registry the figure check warns that it was skipped", () => {
    const set = cloneSet();
    const { errors, warnings } = run(set, { ...GOOD_OPTIONS, knownFigures: undefined } as typeof GOOD_OPTIONS);
    const fig = warnings.filter((w) => w.rule === "figure-registry-unavailable");
    expect(fig.length).toBeGreaterThan(0);
    expect(fig[0].message).toContain("src/components/figures/registry.ts");
    expect(fig[0].message).toContain("skipped");
    expect(errors.map((e) => e.rule)).not.toContain("figure-unknown");
  });

  it("a figure block whose figureId is registered raises no figure finding", () => {
    const { errors, warnings } = run(cloneSet());
    const rules = [...errors, ...warnings].map((f) => f.rule);
    expect(rules).not.toContain("figure-unknown");
    expect(rules).not.toContain("figure-registry-unavailable");
  });
});

describe("parseRegisteredLabs (code review M-3)", () => {
  it("returns exactly the REGISTRY table's top-level keys", () => {
    const source = `
export const REGISTERED_LAB_TYPES = ["tokenizer"];
const REGISTRY = {
  "tokenizer": {
    labType: "tokenizer",
    load: () => import("./tokenizer/TokenizerLab"),
  },
  "sampling-visualizer": {
    labType: "sampling-visualizer",
    load: () => import("./sampling/SamplingLab"),
  },
};`;
    expect(parseRegisteredLabs(source)).toEqual(["tokenizer", "sampling-visualizer"]);
  });

  it("a lab type merely mentioned elsewhere in the file does not pass (the old substring bug)", () => {
    const source = `
// The "prompt-builder" lab arrives in M2; it is not registered yet.
const REGISTRY = {
  "tokenizer": { labType: "tokenizer", load: () => import("./t") },
};`;
    expect(parseRegisteredLabs(source)).toEqual(["tokenizer"]);
  });

  it("returns null when there is no REGISTRY block", () => {
    expect(parseRegisteredLabs("export const x = 1;")).toBeNull();
    expect(parseRegisteredLabs(null)).toBeNull();
  });
});

describe("parseRegisteredFigures (figure registry)", () => {
  it("returns exactly the typed REGISTRY table's keys, one-line entries included", () => {
    const source = `
import type { ComponentType } from "react";
export interface FigureRegistration { title: string; Component: ComponentType }
const REGISTRY: Record<string, FigureRegistration> = {
  "next-token-dial": { title: "The Next-Token Dial", Component: NextTokenDial },
  "sorting-machine": { title: "The Sorting Machine", Component: SortingMachine },
};
export const REGISTERED_FIGURE_IDS: readonly string[] = Object.keys(REGISTRY);`;
    expect(parseRegisteredFigures(source)).toEqual(["next-token-dial", "sorting-machine"]);
  });

  it("a figureId only mentioned in a comment, even a commented-out entry inside the table, does not pass", () => {
    const source = `
// "roulette-wheel" is drawn in a later pass; it is not registered yet.
const REGISTRY: Record<string, FigureRegistration> = {
  // "token-river": { title: "The Token River", Component: TokenRiver },
  "switchboard": { title: "The Switchboard", Component: Switchboard },
};`;
    expect(parseRegisteredFigures(source)).toEqual(["switchboard"]);
  });

  it("returns null when there is no REGISTRY block", () => {
    expect(parseRegisteredFigures("export const x = 1;")).toBeNull();
    expect(parseRegisteredFigures(undefined)).toBeNull();
  });
});
