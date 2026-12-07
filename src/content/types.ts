/**
 * Content types — GenAI Quest M1-T5.
 *
 * These interfaces MIRROR schemas/level.schema.json (architecture §5.2/§5.3),
 * which is the source of truth: content files are AJV-validated against the
 * schema at build time (scripts/validate-content.mjs), so the loader may
 * trust the shape after its light runtime guard (see loader.ts).
 * GraderSpec is NOT redefined here — it is imported from the frozen
 * M1-T4 seam (src/graders), whose submission contract lives in grade.ts.
 */

import type { GraderSpec } from "../graders/index";

export type { GraderSpec };

export type WorldId = "world-01" | "world-02" | "world-03" | "world-04" | "world-05" | "world-06";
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

export interface BossFault {
  id: string;
  description: string;
  sourceLevel: string;
}

export interface LabConfig {
  simulatedDataLabel: string;
  faults?: BossFault[];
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
}

export interface WorldInfo {
  id: WorldId;
  order: number;
  folder: string;
  title: string;
  subtitle: string;
  bossId: string;
  bossTitle: string;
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
