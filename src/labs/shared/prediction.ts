/**
 * Predict-Then-Play config parsing (panel ruling M1-4). Kept apart from
 * LabShell.tsx so the component file exports components only.
 *
 * Every level's lab config may carry ONE committed prediction, authored
 * in content as `lab.config.prediction` with its own grader. The shell's
 * PredictionGate renders it as the lab's pre-state; this module is the
 * defensive reader for that config.
 */

import type { Lab } from "../../content/types";
import type { GraderSpec } from "../../graders/types";

/** A level's committed prediction, as authored in `lab.config.prediction`. */
export interface PredictionConfig {
  id: string;
  prompt: string;
  grader: GraderSpec;
  /** Shown after the commit, next to the learner's first manipulation. */
  reveal?: string;
  /** The calibration-record framing line, when content supplies one. */
  calibrationNote?: string;
}

/**
 * Reads `lab.config.prediction` defensively. The gate supports the two
 * grader kinds content authors predictions with — multiple-choice and
 * numeric. Any other shape (or no prediction) returns null and the lab
 * renders ungated, exactly as before the gate existed.
 */
export function parsePrediction(lab: Lab): PredictionConfig | null {
  const raw = (lab.config as Record<string, unknown>).prediction;
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  if (typeof o.id !== "string" || typeof o.prompt !== "string") return null;
  const g = o.grader as Record<string, unknown> | undefined;
  if (!g || typeof g !== "object") return null;
  if (g.kind === "multiple-choice") {
    if (!Array.isArray(g.options) || !g.options.every((x) => typeof x === "string")) return null;
  } else if (g.kind !== "numeric") {
    return null;
  }
  return {
    id: o.id,
    prompt: o.prompt,
    grader: g as unknown as GraderSpec,
    reveal: typeof o.reveal === "string" ? o.reveal : undefined,
    calibrationNote: typeof o.calibrationNote === "string" ? o.calibrationNote : undefined,
  };
}
