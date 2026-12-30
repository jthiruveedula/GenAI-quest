/**
 * Grader types — GenAI Quest M1-T4.
 *
 * Source of truth: docs/architecture.md §5.3 (`GraderSpec`) and §4
 * (this folder owns `types.ts` + `grade.ts`).
 *
 * Every grader is a pure, deterministic, client-side function.
 * No grader calls a model, a network, `Date.now()`, or `Math.random()`.
 * The only randomness available anywhere in this folder is the seeded
 * RNG in `rng.ts`, and only when the spec carries a `seed`.
 */

/** Ops shared by `state-predicate` checks and `structured-output` semantic checks. */
export type CheckOp = "eq" | "gte" | "lte" | "in" | "approx";

export interface PredicateCheck {
  /** Dot path into the submission, e.g. "config.chunkSize" or "stages.0.name". */
  path: string;
  op: CheckOp;
  value: unknown;
  /** Required for `approx` (absolute tolerance, same units as the value). Ignored otherwise. */
  tolerance?: number;
  /** Human-readable explanation. Optional for semantic checks (spec §5.3 omits it there). */
  message?: string;
}

/** Optional seed, carried on any spec. Graders stay deterministic with or without it. */
export interface SpecSeed {
  seed?: string | number;
}

export interface StatePredicateSpec extends SpecSeed {
  kind: "state-predicate";
  checks: PredicateCheck[];
}

export interface SetMatchSpec extends SpecSeed {
  kind: "set-match";
  expected: string[];
  allowExtras: boolean;
  /** Fraction of `expected` that must be found, 0..1. Defaults to 1 (all) when omitted. */
  minRecall?: number;
  /**
   * Optional human-readable label per item id (e.g. a boss fault's
   * content-supplied `label`). Feedback strings prefer the label and
   * fall back to the raw id when an item has none. Grading itself is
   * always by id. Ids labelled here but absent from `expected` are the
   * wrong options: the picker offers every labelled id.
   */
  labels?: Record<string, string>;
}

export interface SequenceMatchSpec extends SpecSeed {
  kind: "sequence-match";
  expected: string[];
  /**
   * §5.3 names this field but does not define its pass semantics (flagged in
   * the M1-T4 report). Implemented conservatively: pass always requires the
   * exact ordered sequence; when `allowSubstitutions` is true, `score01`
   * is the position-wise match fraction, otherwise it is the
   * longest-common-subsequence fraction. Feedback detail lists divergences
   * either way.
   */
  allowSubstitutions: boolean;
}

export interface NumericSpec extends SpecSeed {
  kind: "numeric";
  target: number;
  /** Inclusive tolerance as a percentage of |target|, e.g. 10 means ±10%. */
  tolerancePct: number;
  unit: string;
}

export interface MultipleChoiceSpec extends SpecSeed {
  kind: "multiple-choice";
  options: string[];
  correctIndex: number;
  explanation: string;
}

/**
 * The JSON-Schema subset the structured-output grader hand-rolls
 * (architecture §5.3 says "JSON-schema-like"; the task forbids a heavy
 * dependency). Supported keywords — anything else is ignored and
 * documented here so content authors do not rely on it:
 *
 *   type: "string" | "number" | "integer" | "boolean" | "object" | "array" | "null"
 *         (or an array of those)
 *   const, enum
 *   required, properties, additionalProperties (boolean only)
 *   items (single schema applied to every element)
 *   minItems, maxItems, minLength, maxLength
 *   minimum, maximum, pattern (RegExp source, strings only)
 *
 * NOT supported: $ref, allOf/anyOf/oneOf, format, dependentRequired,
 * propertyNames, unevaluatedProperties. Content needing those must be
 * expressed via `semanticChecks` instead.
 */
export interface JsonSchemaSubset {
  type?: string | string[];
  const?: unknown;
  enum?: unknown[];
  required?: string[];
  properties?: Record<string, JsonSchemaSubset>;
  additionalProperties?: boolean;
  items?: JsonSchemaSubset;
  minItems?: number;
  maxItems?: number;
  minLength?: number;
  maxLength?: number;
  minimum?: number;
  maximum?: number;
  pattern?: string;
}

export interface StructuredOutputSpec extends SpecSeed {
  kind: "structured-output";
  jsonSchema: JsonSchemaSubset;
  semanticChecks: PredicateCheck[];
}

export type GraderSpec =
  | StatePredicateSpec
  | SetMatchSpec
  | SequenceMatchSpec
  | NumericSpec
  | MultipleChoiceSpec
  | StructuredOutputSpec;

export type GraderKind = GraderSpec["kind"];

/** One graded unit inside a result — the per-check detail. */
export interface GradeCheck {
  /** Stable id, e.g. "checks[2]" (spec order), "schema", "semantic[0]", "value". */
  id: string;
  pass: boolean;
  /** The spec check's `message` when present, otherwise a generated description. */
  message: string;
  expected?: unknown;
  actual?: unknown;
}

/** Learner-facing feedback. `key` is a stable machine key for i18n/theming. */
export interface GradeFeedback {
  key: string;
  message: string;
  checkId?: string;
}

/**
 * Result of every grader (architecture §5.3 shape, plus detail):
 * grading is pass/fail — `score01` is diagnostic only (e.g. set-match
 * partial recall still fails when it misses `minRecall`).
 */
export interface GradeResult {
  pass: boolean;
  score01: number;
  checks: GradeCheck[];
  feedback: GradeFeedback[];
}

/** Accepted submission shapes per kind (documented per grader in grade.ts). */
export type Submission = unknown;
