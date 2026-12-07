/**
 * Graders — public surface (M1-T4). Frozen seam for dependent tasks
 * (M1-T5 content validation, M1-T8 level player, M1-T9 labs):
 * import { grade } and the spec/result types from here.
 */
export { grade, gradeStatePredicate, gradeSetMatch, gradeSequenceMatch, gradeNumeric, gradeMultipleChoice, gradeStructuredOutput, validateSchemaSubset, deepEqual, getPath } from "./grade";
export { createSeededRng, shuffleWithSeed, hashSeed } from "./rng";
export type { SeededRng } from "./rng";
export type {
  CheckOp,
  GradeCheck,
  GradeFeedback,
  GradeResult,
  GraderKind,
  GraderSpec,
  JsonSchemaSubset,
  MultipleChoiceSpec,
  NumericSpec,
  PredicateCheck,
  SequenceMatchSpec,
  SetMatchSpec,
  StatePredicateSpec,
  StructuredOutputSpec,
  Submission,
} from "./types";
