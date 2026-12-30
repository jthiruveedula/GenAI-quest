/**
 * Graders — GenAI Quest M1-T4. Implements all 6 `GraderSpec` kinds from
 * docs/architecture.md §5.3 as pure deterministic functions behind one
 * entry point: `grade(spec, submission)`.
 *
 * Invariants:
 * - `grade` never throws. A malformed spec or submission returns a
 *   failing GradeResult with a stable feedback key.
 * - No network, no model imports, no `Date.now()`, no `Math.random()`.
 * - Grading is pass/fail. `score01` is diagnostic detail only.
 *
 * Accepted submission shapes (per kind):
 * - state-predicate:  the lab/pipeline state object (any JSON value;
 *                     check paths resolve into it)
 * - set-match:        string[] (the learner's selected/found set)
 * - sequence-match:   string[] (the learner's ordered steps)
 * - numeric:          number, or { value: number, unit?: string }
 * - multiple-choice:  number (chosen index), or { selectedIndex: number }
 * - structured-output: string (JSON text, parsed here) or an already-parsed value
 */

import type {
  GradeCheck,
  GradeFeedback,
  GradeResult,
  GraderSpec,
  JsonSchemaSubset,
  MultipleChoiceSpec,
  NumericSpec,
  PredicateCheck,
  SequenceMatchSpec,
  SetMatchSpec,
  StatePredicateSpec,
  StructuredOutputSpec,
} from "./types";

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

/** Structural equality for JSON-shaped values (object key order ignored). */
export function deepEqual(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((x, i) => deepEqual(x, b[i]));
  }
  if (isRecord(a) && isRecord(b)) {
    const ka = Object.keys(a);
    const kb = Object.keys(b);
    return (
      ka.length === kb.length &&
      ka.every((k) => Object.prototype.hasOwnProperty.call(b, k) && deepEqual(a[k], b[k]))
    );
  }
  return false;
}

/**
 * Resolve a dot path ("config.chunkSize", "stages.0.name") into a value.
 * Returns { found: false } when any segment is missing — a missing path
 * is a failed check, never an exception.
 */
export function getPath(root: unknown, path: string): { found: boolean; value?: unknown } {
  if (path === "" || path === "$") return { found: true, value: root };
  let cur: unknown = root;
  for (const seg of path.split(".")) {
    if (Array.isArray(cur)) {
      if (!/^\d+$/.test(seg)) return { found: false };
      const idx = Number(seg);
      if (idx >= cur.length) return { found: false };
      cur = cur[idx];
    } else if (isRecord(cur)) {
      if (!Object.prototype.hasOwnProperty.call(cur, seg)) return { found: false };
      cur = cur[seg];
    } else {
      return { found: false };
    }
  }
  return { found: true, value: cur };
}

function result(checks: GradeCheck[], feedback: GradeFeedback[]): GradeResult {
  const total = checks.length;
  const passed = checks.filter((c) => c.pass).length;
  return {
    pass: total > 0 && passed === total,
    score01: total === 0 ? 0 : passed / total,
    checks,
    feedback,
  };
}

function failResult(key: string, message: string): GradeResult {
  return {
    pass: false,
    score01: 0,
    checks: [{ id: "grade", pass: false, message }],
    feedback: [{ key, message }],
  };
}

function isFiniteNumber(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}

/* ------------------------------------------------------------------ */
/* Shared predicate evaluation (state-predicate + semantic checks)     */
/* ------------------------------------------------------------------ */

function evalPredicate(
  root: unknown,
  check: PredicateCheck,
  id: string,
  keyPrefix: string,
): { gradeCheck: GradeCheck; feedback: GradeFeedback[] } {
  const label = check.message ?? `${check.path} ${check.op} ${JSON.stringify(check.value)}`;
  const fail = (key: string, message: string, actual?: unknown): ReturnType<typeof evalPredicate> => ({
    gradeCheck: { id, pass: false, message, expected: check.value, actual },
    feedback: [{ key: `${keyPrefix}.${key}`, message, checkId: id }],
  });

  const { found, value: actual } = getPath(root, check.path);
  if (!found) return fail("path-missing", `${label} — "${check.path}" was not found in the submission.`);

  switch (check.op) {
    case "eq":
      return deepEqual(actual, check.value)
        ? { gradeCheck: { id, pass: true, message: label, expected: check.value, actual }, feedback: [] }
        : fail("mismatch", `${label} — got ${JSON.stringify(actual)}.`, actual);
    case "gte":
    case "lte": {
      if (!isFiniteNumber(actual) || !isFiniteNumber(check.value)) {
        return fail("not-a-number", `${label} — both sides must be numbers for ${check.op}.`, actual);
      }
      const ok = check.op === "gte" ? actual >= check.value : actual <= check.value;
      return ok
        ? { gradeCheck: { id, pass: true, message: label, expected: check.value, actual }, feedback: [] }
        : fail("out-of-range", `${label} — got ${actual}.`, actual);
    }
    case "in": {
      if (!Array.isArray(check.value)) {
        return fail("invalid-spec", `${label} — "in" needs an array of allowed values in the spec.`, actual);
      }
      const ok = check.value.some((v) => deepEqual(actual, v));
      return ok
        ? { gradeCheck: { id, pass: true, message: label, expected: check.value, actual }, feedback: [] }
        : fail("not-in-set", `${label} — got ${JSON.stringify(actual)}.`, actual);
    }
    case "approx": {
      if (!isFiniteNumber(check.tolerance)) {
        return fail("missing-tolerance", `${label} — "approx" needs a numeric tolerance in the spec.`, actual);
      }
      if (!isFiniteNumber(actual) || !isFiniteNumber(check.value)) {
        return fail("not-a-number", `${label} — both sides must be numbers for approx.`, actual);
      }
      const ok = Math.abs(actual - check.value) <= check.tolerance;
      return ok
        ? { gradeCheck: { id, pass: true, message: label, expected: check.value, actual }, feedback: [] }
        : fail("out-of-tolerance", `${label} — got ${actual} (allowed ±${check.tolerance}).`, actual);
    }
    default:
      return fail("invalid-spec", `${label} — unknown op.`, actual);
  }
}

/* ------------------------------------------------------------------ */
/* 1. state-predicate                                                  */
/* ------------------------------------------------------------------ */

export function gradeStatePredicate(spec: StatePredicateSpec, submission: unknown): GradeResult {
  if (!Array.isArray(spec.checks) || spec.checks.length === 0) {
    return failResult("state-predicate.no-checks", "This challenge has no checks configured.");
  }
  const checks: GradeCheck[] = [];
  const feedback: GradeFeedback[] = [];
  spec.checks.forEach((c, i) => {
    const r = evalPredicate(submission, c, `checks[${i}]`, "state-predicate");
    checks.push(r.gradeCheck);
    feedback.push(...r.feedback);
  });
  return result(checks, feedback);
}

/* ------------------------------------------------------------------ */
/* 2. set-match                                                        */
/* ------------------------------------------------------------------ */

export function gradeSetMatch(spec: SetMatchSpec, submission: unknown): GradeResult {
  if (!Array.isArray(spec.expected)) {
    return failResult("set-match.invalid-spec", "This challenge has no expected set configured.");
  }
  if (!Array.isArray(submission) || submission.some((x) => typeof x !== "string")) {
    return failResult("set-match.invalid-submission", "Submission must be a list of selected items.");
  }
  const submitted = new Set(submission as string[]);
  const expected = new Set(spec.expected);
  const found = [...expected].filter((x) => submitted.has(x));
  const extras = [...submitted].filter((x) => !expected.has(x));
  // Item names prefer the content-supplied label; ids stay in the
  // machine-readable expected/actual fields untouched.
  const display = (id: string): string => spec.labels?.[id] ?? id;
  const recall = expected.size === 0 ? 1 : found.length / expected.size;
  const minRecall = spec.minRecall ?? 1;
  const recallOk = recall >= minRecall;
  const extrasOk = spec.allowExtras || extras.length === 0;
  const pass = recallOk && extrasOk;

  const checks: GradeCheck[] = [
    {
      id: "recall",
      pass: recallOk,
      message: `Found ${found.length} of ${expected.size} expected items.`,
      expected: spec.expected,
      actual: [...submitted],
    },
    {
      id: "extras",
      pass: extrasOk,
      message: extras.length === 0 ? "No unexpected items." : `Unexpected items: ${extras.map(display).join(", ")}.`,
      expected: [],
      actual: extras,
    },
  ];
  const feedback: GradeFeedback[] = [];
  // Failure feedback gives counts only: naming missed or extra items
  // would hand over the answers (tick every box, read the distractors).
  if (!recallOk) {
    // The epsilon absorbs float error (0.7 * 10 === 7.000000000000001).
    const needed = Math.ceil(minRecall * expected.size - 1e-9);
    feedback.push({
      key: "set-match.incomplete",
      message: `Found ${found.length} of ${expected.size}. You need ${needed}.`,
      checkId: "recall",
    });
  }
  if (!extrasOk) {
    feedback.push({
      key: "set-match.extras-not-allowed",
      message:
        extras.length === 1
          ? "1 selection does not hold up."
          : `${extras.length} selections do not hold up.`,
      checkId: "extras",
    });
  }
  // Pass/fail is binary; score01 exposes recall as diagnostic detail.
  const r = result(checks, feedback);
  return { ...r, pass, score01: recall };
}

/* ------------------------------------------------------------------ */
/* 3. sequence-match                                                   */
/* ------------------------------------------------------------------ */

function lcsLength(a: string[], b: string[]): number {
  const dp = new Array<number>(b.length + 1).fill(0);
  for (let i = 1; i <= a.length; i++) {
    let prev = 0;
    for (let j = 1; j <= b.length; j++) {
      const tmp = dp[j];
      dp[j] = a[i - 1] === b[j - 1] ? prev + 1 : Math.max(dp[j], dp[j - 1]);
      prev = tmp;
    }
  }
  return dp[b.length];
}

export function gradeSequenceMatch(spec: SequenceMatchSpec, submission: unknown): GradeResult {
  if (!Array.isArray(spec.expected)) {
    return failResult("sequence-match.invalid-spec", "This challenge has no expected sequence configured.");
  }
  if (!Array.isArray(submission) || submission.some((x) => typeof x !== "string")) {
    return failResult("sequence-match.invalid-submission", "Submission must be an ordered list of steps.");
  }
  const actual = submission as string[];
  const expected = spec.expected;
  const exact = actual.length === expected.length && actual.every((x, i) => x === expected[i]);

  let firstDivergence = -1;
  const n = Math.max(actual.length, expected.length);
  for (let i = 0; i < n; i++) {
    if (actual[i] !== expected[i]) {
      firstDivergence = i;
      break;
    }
  }

  const score01 = exact
    ? 1
    : spec.allowSubstitutions
      ? expected.length === 0
        ? 0
        : expected.filter((x, i) => actual[i] === x).length / expected.length
      : expected.length === 0
        ? 0
        : lcsLength(actual, expected) / expected.length;

  const checks: GradeCheck[] = [
    {
      id: "sequence",
      pass: exact,
      message: exact
        ? "Sequence matches exactly, in order."
        : firstDivergence === 0 && actual.length === 0
          ? "No steps submitted."
          : `Sequence diverges at step ${firstDivergence + 1}: expected "${expected[firstDivergence] ?? "(end)"}", got "${actual[firstDivergence] ?? "(end)"}". Order matters.`,
      expected,
      actual,
    },
  ];
  const feedback: GradeFeedback[] = exact
    ? []
    : [{ key: "sequence-match.order-mismatch", message: checks[0].message, checkId: "sequence" }];
  return { pass: exact, score01, checks, feedback };
}

/* ------------------------------------------------------------------ */
/* 4. numeric                                                          */
/* ------------------------------------------------------------------ */

/**
 * Direction and coarse size only. The target, the band and the exact
 * difference stay unsaid: any of them, next to the submitted value,
 * reveals the answer.
 *
 * "Close" has floors so exact and tight specs can still earn it: 10% of
 * the target, and 2 for whole-number targets (a floor of 1 would make
 * "close" plus the direction give the count away).
 */
function numericMissMessage(value: number, target: number, diff: number, tolerance: number): string {
  const direction = value > target ? "too high" : "too low";
  const closeBand = Math.max(2 * tolerance, 0.1 * Math.abs(target), Number.isInteger(target) ? 2 : 0);
  const ratio = target === 0 ? 1 : value / target;
  let size = "and not close yet";
  if (diff <= closeBand) size = "but close";
  else if (ratio <= 0) size = "and far off";
  else if (ratio > 10 || ratio < 0.1) size = "and far off (more than 10x)";
  return `Your estimate is ${direction}, ${size}.`;
}

export function gradeNumeric(spec: NumericSpec, submission: unknown): GradeResult {
  if (!isFiniteNumber(spec.target) || !isFiniteNumber(spec.tolerancePct) || spec.tolerancePct < 0) {
    return failResult("numeric.invalid-spec", "This challenge has an invalid numeric target configured.");
  }
  let value: unknown;
  let unit: string | undefined;
  if (isFiniteNumber(submission)) {
    value = submission;
  } else if (isRecord(submission)) {
    value = submission.value;
    unit = typeof submission.unit === "string" ? submission.unit : undefined;
  }
  if (!isFiniteNumber(value)) {
    return failResult("numeric.invalid-submission", `Submission must be a number of ${spec.unit}.`);
  }
  if (unit !== undefined && unit !== spec.unit) {
    return {
      pass: false,
      score01: 0,
      checks: [
        { id: "unit", pass: false, message: `Unit mismatch: expected ${spec.unit}, got ${unit}.`, expected: spec.unit, actual: unit },
      ],
      feedback: [{ key: "numeric.unit-mismatch", message: `Answer in ${spec.unit}, not ${unit}.`, checkId: "unit" }],
    };
  }
  const tolerance = (Math.abs(spec.target) * spec.tolerancePct) / 100;
  const diff = Math.abs(value - spec.target);
  // Inclusive edge: exactly at tolerance passes (documented in §5.3 task brief).
  const pass = diff <= tolerance;
  const checks: GradeCheck[] = [
    {
      id: "value",
      pass,
      message: pass
        ? `${value} ${spec.unit} is within ±${spec.tolerancePct}% of ${spec.target} ${spec.unit}.`
        : `${value} ${spec.unit} is outside ±${spec.tolerancePct}% of ${spec.target} ${spec.unit} (off by ${diff}).`,
      expected: spec.target,
      actual: value,
    },
  ];
  const feedback: GradeFeedback[] = pass
    ? []
    : [
        {
          key: "numeric.out-of-tolerance",
          message: numericMissMessage(value, spec.target, diff, tolerance),
          checkId: "value",
        },
      ];
  // Diagnostic closeness: 1 at target, 0 at/beyond twice the tolerance band.
  const score01 = pass ? 1 : Math.max(0, 1 - diff / (2 * tolerance || 1));
  return { pass, score01: pass ? 1 : score01, checks, feedback };
}

/* ------------------------------------------------------------------ */
/* 5. multiple-choice                                                  */
/* ------------------------------------------------------------------ */

export function gradeMultipleChoice(spec: MultipleChoiceSpec, submission: unknown): GradeResult {
  if (
    !Array.isArray(spec.options) ||
    !Number.isInteger(spec.correctIndex) ||
    spec.correctIndex < 0 ||
    spec.correctIndex >= spec.options.length
  ) {
    return failResult("multiple-choice.invalid-spec", "This question has an invalid answer key configured.");
  }
  let selected: unknown;
  if (typeof submission === "number") selected = submission;
  else if (isRecord(submission)) selected = submission.selectedIndex;

  if (!Number.isInteger(selected) || (selected as number) < 0 || (selected as number) >= spec.options.length) {
    return failResult("multiple-choice.invalid-submission", "Pick one of the listed options.");
  }
  const pass = selected === spec.correctIndex;
  const checks: GradeCheck[] = [
    {
      id: "choice",
      pass,
      message: pass ? "Correct." : `You picked "${spec.options[selected as number]}".`,
      expected: spec.correctIndex,
      actual: selected,
    },
  ];
  const feedback: GradeFeedback[] = [
    { key: pass ? "multiple-choice.correct" : "multiple-choice.incorrect", message: spec.explanation, checkId: "choice" },
  ];
  return { pass, score01: pass ? 1 : 0, checks, feedback };
}

/* ------------------------------------------------------------------ */
/* 6. structured-output (hand-rolled JSON-Schema subset, see types.ts) */
/* ------------------------------------------------------------------ */

interface SchemaError {
  path: string;
  message: string;
}

function typeOf(v: unknown): string {
  if (v === null) return "null";
  if (Array.isArray(v)) return "array";
  if (typeof v === "number") return Number.isInteger(v) ? "integer" : "number";
  return typeof v;
}

function matchesType(v: unknown, t: string): boolean {
  if (t === "number") return typeof v === "number";
  if (t === "integer") return typeof v === "number" && Number.isInteger(v);
  return typeOf(v) === t;
}

export function validateSchemaSubset(value: unknown, schema: JsonSchemaSubset, path = "$"): SchemaError[] {
  const errors: SchemaError[] = [];
  if (schema.type !== undefined) {
    const types = Array.isArray(schema.type) ? schema.type : [schema.type];
    if (!types.some((t) => matchesType(value, t))) {
      errors.push({ path, message: `expected type ${types.join("|")}, got ${typeOf(value)}` });
      return errors; // deeper checks are meaningless on a wrong-typed value
    }
  }
  if (schema.const !== undefined && !deepEqual(value, schema.const)) {
    errors.push({ path, message: `expected constant ${JSON.stringify(schema.const)}` });
  }
  if (schema.enum !== undefined && !schema.enum.some((e) => deepEqual(value, e))) {
    errors.push({ path, message: `expected one of ${JSON.stringify(schema.enum)}` });
  }
  if (typeof value === "number") {
    if (schema.minimum !== undefined && value < schema.minimum) {
      errors.push({ path, message: `expected >= ${schema.minimum}, got ${value}` });
    }
    if (schema.maximum !== undefined && value > schema.maximum) {
      errors.push({ path, message: `expected <= ${schema.maximum}, got ${value}` });
    }
  }
  if (typeof value === "string") {
    if (schema.minLength !== undefined && value.length < schema.minLength) {
      errors.push({ path, message: `expected at least ${schema.minLength} characters` });
    }
    if (schema.maxLength !== undefined && value.length > schema.maxLength) {
      errors.push({ path, message: `expected at most ${schema.maxLength} characters` });
    }
    if (schema.pattern !== undefined) {
      let re: RegExp | null = null;
      try {
        re = new RegExp(schema.pattern);
      } catch {
        errors.push({ path, message: `spec pattern is not a valid regex` });
      }
      if (re && !re.test(value)) errors.push({ path, message: `does not match pattern ${schema.pattern}` });
    }
  }
  if (Array.isArray(value)) {
    if (schema.minItems !== undefined && value.length < schema.minItems) {
      errors.push({ path, message: `expected at least ${schema.minItems} items` });
    }
    if (schema.maxItems !== undefined && value.length > schema.maxItems) {
      errors.push({ path, message: `expected at most ${schema.maxItems} items` });
    }
    if (schema.items) {
      value.forEach((item, i) => errors.push(...validateSchemaSubset(item, schema.items!, `${path}.${i}`)));
    }
  }
  if (isRecord(value)) {
    for (const key of schema.required ?? []) {
      if (!Object.prototype.hasOwnProperty.call(value, key)) {
        errors.push({ path: `${path}.${key}`, message: `missing required field "${key}"` });
      }
    }
    const props = schema.properties ?? {};
    for (const [key, sub] of Object.entries(props)) {
      if (Object.prototype.hasOwnProperty.call(value, key)) {
        errors.push(...validateSchemaSubset(value[key], sub, `${path}.${key}`));
      }
    }
    if (schema.additionalProperties === false) {
      for (const key of Object.keys(value)) {
        if (!Object.prototype.hasOwnProperty.call(props, key)) {
          errors.push({ path: `${path}.${key}`, message: `unexpected field "${key}"` });
        }
      }
    }
  }
  return errors;
}

export function gradeStructuredOutput(spec: StructuredOutputSpec, submission: unknown): GradeResult {
  if (!isRecord(spec.jsonSchema)) {
    return failResult("structured-output.invalid-spec", "This challenge has no output schema configured.");
  }
  let value: unknown = submission;
  if (typeof submission === "string") {
    try {
      value = JSON.parse(submission);
    } catch {
      return failResult("structured-output.unparseable", "Your output is not valid JSON — it could not be parsed at all.");
    }
  }
  const schemaErrors = validateSchemaSubset(value, spec.jsonSchema);
  const checks: GradeCheck[] = [
    {
      id: "schema",
      pass: schemaErrors.length === 0,
      message:
        schemaErrors.length === 0
          ? "Output parses and matches the required schema."
          : `Schema problems: ${schemaErrors.map((e) => `${e.path}: ${e.message}`).join("; ")}.`,
      actual: value,
    },
  ];
  const feedback: GradeFeedback[] =
    schemaErrors.length === 0
      ? []
      : [
          {
            key: "structured-output.schema-invalid",
            message: `Fix the schema problems: ${schemaErrors.map((e) => `${e.path}: ${e.message}`).join("; ")}.`,
            checkId: "schema",
          },
        ];
  (spec.semanticChecks ?? []).forEach((c, i) => {
    // Semantic-check paths are relative to the output root ("$" = root).
    const r = evalPredicate(value, c, `semantic[${i}]`, "structured-output");
    checks.push(r.gradeCheck);
    feedback.push(...r.feedback);
  });
  return result(checks, feedback);
}

/* ------------------------------------------------------------------ */
/* Entry point                                                         */
/* ------------------------------------------------------------------ */

/**
 * Grade a submission against a GraderSpec. Argument order per the
 * M1-T4 task brief: `grade(spec, submission)` — note §5.3's prose
 * writes the signature the other way round; the brief wins and the
 * discrepancy is flagged in the M1-T4 report.
 */
export function grade(spec: GraderSpec, submission: unknown): GradeResult {
  if (!isRecord(spec) || typeof (spec as { kind?: unknown }).kind !== "string") {
    return failResult("grade.invalid-spec", "Missing or malformed grader spec.");
  }
  switch (spec.kind) {
    case "state-predicate":
      return gradeStatePredicate(spec, submission);
    case "set-match":
      return gradeSetMatch(spec, submission);
    case "sequence-match":
      return gradeSequenceMatch(spec, submission);
    case "numeric":
      return gradeNumeric(spec, submission);
    case "multiple-choice":
      return gradeMultipleChoice(spec, submission);
    case "structured-output":
      return gradeStructuredOutput(spec, submission);
    default:
      return failResult("grade.unknown-kind", `Unknown grader kind: ${String((spec as { kind: unknown }).kind)}.`);
  }
}
