/**
 * Content-validation suite — M1-T5 (architecture §5.4).
 * The valid fixture set must pass clean; each negative test mutates
 * exactly one thing and asserts the targeted rule id fires.
 */

import { describe, expect, it } from "vitest";
// @ts-expect-error — plain-ESM validation core shared with the CLI; no TS types ship with it.
import { RANK_LADDER, validateAll, validateContentSet, validateLevelSchema } from "../../../scripts/lib/content-core.mjs";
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
      grader: { kind: "set-match", expected: ["f1", "f2", "f3"], allowExtras: false },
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
