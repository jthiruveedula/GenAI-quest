/**
 * Content-validation suite — M1-T5 (architecture §5.4).
 * The valid fixture set must pass clean; each negative test mutates
 * exactly one thing and asserts the targeted rule id fires.
 */

import { describe, expect, it } from "vitest";
// @ts-expect-error — plain-ESM validation core shared with the CLI; no TS types ship with it.
import { validateAll, validateContentSet, validateLevelSchema } from "../../../scripts/lib/content-core.mjs";
import type { Level } from "../../../src/content/types";
import { GOOD_OPTIONS, makeLevel, makeWorlds, validSet } from "./fixtures";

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
