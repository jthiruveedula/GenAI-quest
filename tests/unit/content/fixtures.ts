/**
 * Fixtures for the M1-T5 content-validation suite.
 * A small, fully VALID World 1 set (2 levels + boss) modelled on the
 * R3 World 1 outline, plus factories so each negative test can mutate
 * exactly one thing and assert exactly one rule fires.
 */

import type { Level, WorldsIndex } from "../../../src/content/types";

export interface LevelEntry {
  data: Level;
  file: string;
  folder: string;
}

const VERIFIED = "2026-12-06";

function hints(count: number): Level["hints"] {
  const costs = [10, 25, 50, 75, 100];
  return Array.from({ length: count }, (_, i) => ({
    tier: (i + 1) as Level["hints"][number]["tier"],
    costXp: costs[i],
    text: `Hint tier ${i + 1}`,
  }));
}

export function makeLevel(overrides: Partial<Level> = {}): Level {
  const base: Level = {
    schemaVersion: 1,
    id: "w1-l1",
    worldId: "world-01",
    slug: "what-a-language-model-is",
    order: 1,
    type: "level",
    title: "What a Language Model Actually Is",
    subtitle: "Next-token prediction, not a database",
    estimatedMinutes: 5,
    difficulty: "beginner",
    xpReward: 70,
    prerequisites: [],
    learningObjectives: ["Explain an LLM as a next-token probability model"],
    concept: {
      minutes: 4,
      blocks: [
        { kind: "paragraph", text: "A language model assigns probabilities to token sequences." },
        { kind: "tryIt", labAnchor: "tokenizer-intro" },
        { kind: "figure", figureId: "sorting-machine", alt: "Isometric sorting machine feeding tokens into a probability dial", caption: "The Sorting Machine: text in, probabilities out." },
      ],
    },
    lab: {
      labType: "tokenizer",
      title: "Sorting Machine",
      instructions: "Type a sentence and predict its token count before you run it.",
      config: { simulatedDataLabel: "Precomputed token counts — not a live model run" },
      completableOffline: true,
    },
    challenge: {
      prompt: "Predict the token count of the sample sentence.",
      grader: { kind: "numeric", target: 42, tolerancePct: 5, unit: "tokens" },
      passXp: 50,
      artefactLabel: "Token count prediction",
    },
    hints: hints(3),
    goDeeper: [
      {
        title: "Attention Is All You Need",
        authorsOrOrg: "Vaswani et al.",
        year: 2017,
        type: "paper",
        url: "https://arxiv.org/abs/1706.03762",
        note: "The original Transformer paper.",
        verifiedOn: VERIFIED,
        status: "verified",
      },
    ],
    concepts: ["llm-basics", "next-token-prediction"],
    status: "published",
    contentVersion: 1,
    factCheck: { status: "signed-off", reviewer: "R-Fact", date: VERIFIED },
  };
  return { ...base, ...overrides };
}

export function makeWorlds(): WorldsIndex {
  const defs: [string, string, string, string][] = [
    ["world-01", "world-01-foundations", "Foundations", "The Broken Chatbot Budget"],
    ["world-02", "world-02-prompting", "Prompting", "Rescue the Invoice Extractor"],
    ["world-03", "world-03-rag", "Embeddings & RAG", "Fix This Failing RAG Pipeline"],
    ["world-04", "world-04-agents", "Agents & Tools", "The Runaway Research Agent"],
    ["world-05", "world-05-production", "Building for Production", "Ship It Under Budget"],
    ["world-06", "world-06-advanced", "Advanced", "The Expert Review"],
  ];
  return {
    schemaVersion: 1,
    worlds: defs.map(([id, folder, title, bossTitle], i) => ({
      id: id as Level["worldId"],
      order: i + 1,
      folder,
      title,
      subtitle: `${title} subtitle`,
      bossId: `w${i + 1}-boss`,
      bossTitle,
      // Mirrors the real worlds.json release scope: World 1 published,
      // Worlds 2–6 forthcoming.
      releaseStatus: (i === 0 ? "published" : "forthcoming") as "published" | "forthcoming",
    })),
  };
}

export function validSet(): { worlds: WorldsIndex; levels: LevelEntry[] } {
  const l1 = makeLevel();
  const l2 = makeLevel({
    id: "w1-l2",
    slug: "tokens-and-tokenizers",
    order: 2,
    title: "Tokens & Tokenizers (BPE)",
    subtitle: "Subwords, merges, and why tokens are not words",
    prerequisites: ["w1-l1"],
    learningObjectives: ["Split text with a BPE tokenizer and predict token counts"],
    concept: {
      minutes: 4,
      blocks: [
        { kind: "paragraph", text: "BPE learns subword merges from data." },
        { kind: "tryIt", labAnchor: "tokenizer-merges" },
      ],
    },
    challenge: {
      prompt: "Select every idea that BPE relies on.",
      grader: {
        kind: "set-match",
        expected: ["subword-merges", "learned-from-data"],
        allowExtras: true,
        labels: {
          "subword-merges": "Merges of frequent pairs",
          "learned-from-data": "Learned from data",
          "whole-words": "One token per word",
        },
      },
      passXp: 50,
      artefactLabel: "BPE concept set",
    },
    goDeeper: [
      {
        title: "Neural Machine Translation of Rare Words with Subword Units",
        authorsOrOrg: "Sennrich et al.",
        year: 2016,
        type: "paper",
        url: "https://arxiv.org/abs/1508.07909",
        note: "The BPE-for-NMT paper.",
        verifiedOn: VERIFIED,
        status: "verified",
      },
    ],
    concepts: ["tokens", "bpe"],
  });
  const boss = makeLevel({
    id: "w1-boss",
    slug: "the-broken-chatbot-budget",
    order: 3,
    type: "boss",
    title: "The Broken Chatbot Budget",
    subtitle: "Diagnose three faults in a flaky support bot",
    estimatedMinutes: 12,
    xpReward: 200,
    prerequisites: ["w1-l1", "w1-l2"],
    learningObjectives: ["Diagnose token-budget, sampling, and context faults in one pipeline"],
    concept: {
      minutes: 3,
      blocks: [{ kind: "paragraph", text: "The support bot is over budget and unreliable. Find out why." }],
    },
    lab: {
      labType: "pipeline-debug",
      title: "Broken Chatbot",
      instructions: "Inspect the pipeline state and find every planted fault.",
      config: {
        simulatedDataLabel: "Simulated pipeline state — not a live system",
        faults: [
          { id: "fault-context-overflow", description: "Prompt plus history exceeds the context window.", sourceLevel: "w1-l1", kind: "combination", interactsWith: ["fault-temperature"] },
          { id: "fault-temperature", description: "Temperature 1.8 on factual answers.", sourceLevel: "w1-l2", kind: "direct" },
          { id: "fault-char-pricing", description: "Budget priced in characters, not tokens.", sourceLevel: "w1-l1", kind: "symptom-only", misleadingCue: "The invoice looks like a pricing-tier change, not a counting error" },
        ],
      },
      completableOffline: true,
    },
    challenge: {
      prompt: "Find all planted faults.",
      grader: {
        kind: "set-match",
        expected: ["fault-context-overflow", "fault-temperature", "fault-char-pricing"],
        allowExtras: false,
        labels: {
          "fault-context-overflow": "Context overflow",
          "fault-temperature": "Temperature too high",
          "fault-char-pricing": "Priced in characters",
          "not-temperature-low": "Temperature too low",
        },
      },
      passXp: 180,
      artefactLabel: "Fault report",
    },
    hints: hints(4),
    goDeeper: [
      {
        title: "Lost in the Middle: How Language Models Use Long Contexts",
        authorsOrOrg: "Liu et al.",
        year: 2023,
        type: "paper",
        url: "https://arxiv.org/abs/2307.03172",
        note: "Position bias in long contexts.",
        verifiedOn: VERIFIED,
        status: "verified",
      },
    ],
    concepts: ["diagnosis", "token-budget"],
  });
  return {
    worlds: makeWorlds(),
    levels: [
      { data: l1, file: "content/worlds/world-01-foundations/01-what-a-language-model-is.json", folder: "world-01-foundations" },
      { data: l2, file: "content/worlds/world-01-foundations/02-tokens-and-tokenizers.json", folder: "world-01-foundations" },
      { data: boss, file: "content/worlds/world-01-foundations/boss.json", folder: "world-01-foundations" },
    ],
  };
}

/**
 * A complete, route-declared World 1 (panel M1-16): 5 spine + one fork
 * group of 3 + boss whose prerequisites list the spine levels only.
 */
export function makeForkedSet(): { worlds: WorldsIndex; levels: LevelEntry[] } {
  const worlds = makeWorlds();
  worlds.worlds[0] = { ...worlds.worlds[0], route: { spineCount: 5, forkGroupSize: 3, forkQuota: 2 } };
  const entry = (data: Level): LevelEntry => ({
    data,
    file: `content/worlds/world-01-foundations/${data.slug}.json`,
    folder: "world-01-foundations",
  });
  const levels: Level[] = [];
  for (let n = 1; n <= 8; n++) {
    const fork = n > 5;
    levels.push(
      makeLevel({
        id: `w1-l${n}`,
        slug: `waypoint-${n}`,
        order: n,
        title: `Waypoint ${n}`,
        prerequisites: n === 1 ? [] : [`w1-l${n - 1}`],
        role: fork ? "fork" : "spine",
        ...(fork ? { forkGroup: "w1-fork-a" } : {}),
        /* 75 XP per level → the world's 800 XP supply funds the Surveyor
         * threshold its boss pass is tuned to grant (rank-supply, R2). */
        xpReward: 75,
        challenge: {
          prompt: "Predict the token count of the sample sentence.",
          grader: { kind: "numeric", target: 42, tolerancePct: 5, unit: "tokens" },
          passXp: 55,
          artefactLabel: "Token count prediction",
        },
      }),
    );
  }
  const bossBase = validSet().levels[2].data;
  const boss = makeLevel({
    ...bossBase,
    order: 9,
    prerequisites: ["w1-l1", "w1-l2", "w1-l3", "w1-l4", "w1-l5"],
  });
  return { worlds, levels: [...levels.map(entry), entry(boss)] };
}

/** A valid placement v2 file (panel M1-15): 5 boundary mini-labs + 2 MC screen items + bands. */
export function makePlacementV2() {
  const miniLab = (
    id: string,
    worldId: string,
    labType: string,
    grader: unknown,
  ) => ({ id, worldId, kind: "mini-lab", prompt: `Prove the ${worldId} boundary.`, labType, grader });
  return {
    schemaVersion: 2,
    items: [
      miniLab("p-boundary-tokens", "world-01", "tokenizer", { kind: "numeric", target: 10, tolerancePct: 5, unit: "tokens" }),
      miniLab("p-boundary-sampling", "world-02", "sampling-visualizer", {
        kind: "state-predicate",
        checks: [{ path: "temperature", op: "lte", value: 0.3 }],
      }),
      miniLab("p-boundary-retrieval", "world-03", "chunking-retrieval", { kind: "set-match", expected: ["doc-a", "doc-b"], allowExtras: false }),
      miniLab("p-boundary-agent-trace", "world-04", "agent-stepper", { kind: "sequence-match", expected: ["plan", "act", "observe"], allowSubstitutions: false }),
      miniLab("p-boundary-cost", "world-05", "cost-calculator", { kind: "numeric", target: 5, tolerancePct: 10, unit: "usd" }),
      {
        id: "p-screen-tokens",
        worldId: "world-01",
        kind: "multiple-choice",
        prompt: "Which statement about tokens is correct?",
        screenOnly: true,
        grader: { kind: "multiple-choice", options: ["A token is always one word", "A token is a vocabulary piece"], correctIndex: 1, explanation: "Tokens are vocabulary pieces." },
      },
    ],
    bands: ["world-01", "world-02", "world-03", "world-04", "world-05"].map((worldId) => ({ worldId, minScore01: 0.6 })),
  };
}

export const ALL_LAB_TYPES = [
  "tokenizer", "sampling-visualizer", "embedding-map", "chunking-retrieval",
  "attention-heatmap", "agent-stepper", "injection-game", "cost-calculator",
  "prompt-builder", "pipeline-debug", "generic-quiz",
];

export const GOOD_OPTIONS = {
  release: true,
  now: new Date("2026-12-06T00:00:00Z"),
  registeredLabs: ALL_LAB_TYPES,
  knownFigures: ["sorting-machine"],
};
