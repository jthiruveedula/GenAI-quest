/**
 * Content types — GenAI Quest M1-T5.
 *
 * These interfaces MIRROR content/schemas/level.schema.json (architecture §5.2/§5.3),
 * which is the source of truth: content files are AJV-validated against the
 * schema at build time (scripts/validate-content.mjs), so the loader may
 * trust the shape after its light runtime guard (see loader.ts).
 * GraderSpec is NOT redefined here — it is imported from the frozen
 * M1-T4 seam (src/graders), whose submission contract lives in grade.ts.
 */

import type { GraderSpec } from "../graders/index";

export type { GraderSpec };

export type WorldId = "world-01" | "world-02" | "world-03" | "world-04" | "world-05" | "world-06";
/**
 * Release scope of a world (worlds.json `releaseStatus`). "published"
 * worlds ship in the current release: their levels load in the app and
 * the release gates (lab registration, fact-check sign-off) apply.
 * "forthcoming" worlds may carry fully written content on disk, but
 * the loader treats them as having no content yet and the validator
 * downgrades the release gates to warnings for them. v1.0.0 publishes
 * World 1 only; Worlds 2–6 are forthcoming.
 */
export type WorldReleaseStatus = "published" | "forthcoming";
export type LevelType = "level" | "boss";
export type Difficulty = "beginner" | "intermediate" | "advanced" | "expert";
export type ContentStatus = "published" | "outline";

export type LabType =
  | "tokenizer"
  | "sampling-visualizer"
  | "embedding-map"
  | "chunking-retrieval"
  | "attention-heatmap"
  | "agent-stepper"
  | "injection-game"
  | "cost-calculator"
  | "prompt-builder"
  | "pipeline-debug"
  | "generic-quiz";

export type ConceptBlock =
  | { kind: "paragraph"; text: string }
  | { kind: "callout"; variant: "key" | "warning" | "myth"; text: string }
  | { kind: "formula"; latex: string; caption: string }
  | { kind: "code"; language: string; code: string; caption: string }
  | { kind: "comparison"; columns: string[]; rows: { label: string; cells: string[] }[] }
  | { kind: "figure"; figureId: string; alt: string; caption: string }
  | { kind: "tryIt"; labAnchor: string };

export interface Concept {
  minutes: number;
  blocks: ConceptBlock[];
}

/** Panel M1-13 transfer audit: how a planted boss fault manifests. */
export type FaultKind = "direct" | "combination" | "symptom-only";

export interface BossFault {
  id: string;
  /** Learner-facing name for fail feedback — feedback never renders the raw `id` (R2 Game Designer #1). */
  label?: string;
  description: string;
  sourceLevel: string;
  /**
   * M1-13 classification. Optional for pre-M1-13 content; the validator
   * enforces the per-boss quotas (≥1 combination, ≥1 symptom-only) as a
   * warning in dev builds and an error in release builds until content
   * migrates, then as an error whenever any fault declares a kind.
   */
  kind?: FaultKind;
  /** For kind "combination": ids of the other faults it interacts with. */
  interactsWith?: string[];
  /** For kind "symptom-only": the surface cue that points the wrong way. */
  misleadingCue?: string;
}

/**
 * Predict-Then-Play (panel M1-4): the committed prediction the lab
 * shell's PredictionGate reads from `lab.config.prediction`. Mirrors
 * the schema's predictionConfig definition; the gate supports numeric
 * and multiple-choice graders only (validator: lab-config-prediction).
 */
export interface PredictionConfig {
  id: string;
  prompt: string;
  grader: GraderSpec;
  reveal: string;
  calibrationNote?: string;
}

/**
 * Retrieval opener (panel R2 Game Designer #3): a micro-challenge
 * sourced from an earlier level, fired first in its level. Mirrors
 * the schema's openerConfig definition.
 */
export interface RetrievalOpener {
  id?: string;
  sourceLevel: string;
  /**
   * Panel R3: the Leitner concept this opener quizzes. The player
   * records the opener outcome against exactly this tag, so it must
   * name a concept the source level teaches (validator:
   * opener-concept-tag).
   */
  conceptTag?: string;
  xpBonus: number;
  prompt: string;
  grader: GraderSpec;
  note?: string;
}

/** Mastery grade cut points (panel M1-17). Mirrors masteryConfig. */
export interface MasteryConfig {
  metric: string;
  thresholds: Partial<Record<"C" | "B" | "A" | "S", number>>;
  note?: string;
}

/** Surveyor's Shortcut (panel M1-16). Mirrors shortcutVariantConfig. */
export interface ShortcutVariant {
  id?: string;
  label?: string;
  rule?: string;
  challenge: {
    prompt: string;
    grader: GraderSpec;
    passXp?: number;
    artefactLabel?: string;
  };
}

/** One bench station of a multi-station lab. Mirrors labStation. */
export interface LabStation {
  id: string;
  label?: string;
  /** Field name → human-readable type/range, e.g. "number 0..2". */
  stateShape: Record<string, string>;
}

export interface LabConfig {
  simulatedDataLabel: string;
  faults?: BossFault[];
  /** Bench mode for mode-driven labs (e.g. prompt-builder benches). */
  mode?: string;
  prediction?: PredictionConfig;
  opener?: RetrievalOpener;
  mastery?: MasteryConfig;
  shortcutVariant?: ShortcutVariant;
  stations?: LabStation[];
  /** Declared state shape a state-predicate challenge grades against. */
  targetState?: Record<string, unknown>;
  [key: string]: unknown;
}

export interface Lab {
  labType: LabType;
  title: string;
  instructions: string;
  config: LabConfig;
  completableOffline: true;
}

export interface Challenge {
  prompt: string;
  grader: GraderSpec;
  passXp: number;
  artefactLabel: string;
}

export interface Hint {
  tier: 1 | 2 | 3 | 4 | 5;
  costXp: number;
  text: string;
}

export type SourceType = "paper" | "official-doc" | "official-course" | "spec";
export type SourceStatus = "verified" | "unconfirmed";

export interface Source {
  title: string;
  authorsOrOrg: string;
  year: number;
  type: SourceType;
  url: string;
  note: string;
  verifiedOn: string;
  status: SourceStatus;
}

export interface FactCheck {
  status: "pending" | "signed-off";
  reviewer: string | null;
  date: string | null;
}

export interface Level {
  schemaVersion: 1;
  id: string;
  worldId: WorldId;
  slug: string;
  order: number;
  type: LevelType;
  title: string;
  subtitle: string;
  estimatedMinutes: number;
  difficulty: Difficulty;
  xpReward: number;
  prerequisites: string[];
  learningObjectives: string[];
  concept: Concept;
  lab: Lab;
  challenge: Challenge;
  hints: Hint[];
  goDeeper: Source[];
  concepts: string[];
  status: ContentStatus;
  contentVersion: number;
  factCheck: FactCheck;
  /**
   * Panel M1-16 forked route. "spine" waypoints are required for the boss
   * gate; "fork" waypoints form the world's fork group (the engine gates
   * the boss on charting route.forkQuota of them, not on prerequisites).
   * Optional for pre-M1-16 content; enforced once a world declares a route.
   */
  role?: "spine" | "fork";
  /** Fork-group id shared by the fork levels of one world (role "fork"). */
  forkGroup?: string;
  /**
   * Panel R2 (Narrative #1): the departure line that closes every level —
   * one line in the previous-cartographer voice, read as the seal sets.
   */
  departureLine?: string;
  /** Panel R2 (Narrative #2): boss-only closing beat, read after the pass. */
  epilogue?: string;
  /** Panel R2 (Narrative #2): boss-only one-line hook for the next world. */
  nextWorldTeaser?: string;
}

/** Panel M1-16: a world's forked-route declaration (content expresses the quota; the engine enforces it). */
export interface WorldRoute {
  spineCount: number;
  forkGroupSize: number;
  forkQuota: number;
}

export interface WorldInfo {
  id: WorldId;
  order: number;
  folder: string;
  title: string;
  subtitle: string;
  bossId: string;
  bossTitle: string;
  /** Release scope — see WorldReleaseStatus. Required in worlds.json. */
  releaseStatus: WorldReleaseStatus;
  route?: WorldRoute;
  /**
   * Panel R2 (Narrative F2): the territory's place name (design-system
   * §3) — the map renders places, not syllabus labels, so this is the
   * header and `title` is demoted to the secondary line. Optional in the
   * type for pre-R2 fixtures; the shipped worlds.json carries it for
   * all six worlds (pinned by the shell data test).
   */
  territoryName?: string;
  /** Panel R2 (Narrative F1): the one question the whole world answers. */
  surveyQuestion?: string;
  /**
   * Panel R2 (Narrative F1): the expedition brief — newline-separated
   * lines rendered on the map. World 1 carries it in M1.
   */
  expeditionBrief?: string;
}

export interface WorldsIndex {
  schemaVersion: 1;
  worlds: WorldInfo[];
}

export interface PriceRow {
  provider: string;
  model: string;
  inputUsdPer1M: number;
  outputUsdPer1M: number;
  verifiedOn: string;
  sourceUrl: string;
}

export interface PricesIndex {
  schemaVersion: 1;
  note?: string;
  prices: PriceRow[];
}

/* ------------------------------------------------------------------ */
/* Placement (panel M1-15)                                             */
/*                                                                     */
/* MIGRATION NOTE for the T10 runner: placement.json is versioned.     */
/* v1 (legacy) = MC-total bands — do not build new UI on it. v2 = 5    */
/* mini-lab items (one per boundary world-01..world-05, each graded    */
/* by its boundary grader kind) + ≤6 MC screen items (screenOnly,      */
/* never band-moving) + `bands` defined over mini-lab scores only.     */
/* The runner scores each mini-lab with grade() and compares score01   */
/* against bands[] for the per-boundary Proven / Not proven verdict.   */
/* ------------------------------------------------------------------ */

export type PlacementBoundaryWorldId = "world-01" | "world-02" | "world-03" | "world-04" | "world-05";

export interface PlacementItem {
  id: string;
  worldId: WorldId;
  kind: "multiple-choice" | "mini-lab";
  prompt: string;
  grader: GraderSpec;
  /** v2 mini-labs: the lab shell that runs the scenario. */
  labType?: LabType;
  /** v2: true on MC screen items — they never contribute to bands. */
  screenOnly?: boolean;
  /** v2 mini-labs: scenario configuration passed to the lab shell. */
  config?: Record<string, unknown>;
}

export interface PlacementBand {
  worldId: PlacementBoundaryWorldId;
  /** Mini-lab score01 at or above which this boundary is proven. */
  minScore01: number;
}

export interface PlacementIndex {
  schemaVersion: 1 | 2;
  items: PlacementItem[];
  /** v2 only: one band per boundary, defined over mini-lab scores. */
  bands?: PlacementBand[];
}
