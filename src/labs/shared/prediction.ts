/**
 * Predict-Then-Play config parsing (panel ruling M1-4). Kept apart from
 * LabShell.tsx so the component file exports components only.
 *
 * Every level's lab config may carry ONE committed prediction, authored
 * in content as `lab.config.prediction` with its own grader. The shell's
 * PredictionGate renders it as the lab's pre-state; this module is the
 * defensive reader for that config.
 */

import { createContext } from "react";
import type { Lab } from "../../content/types";
import type { GraderSpec } from "../../graders/types";

/** One row of the candidate readout: a token and its probability. */
export interface PredictionReadoutEntry {
  token: string;
  probability: number;
}

/** A level's committed prediction, as authored in `lab.config.prediction`. */
export interface PredictionConfig {
  id: string;
  prompt: string;
  grader: GraderSpec;
  /** Shown after the commit, next to the learner's first manipulation. */
  reveal?: string;
  /** The calibration-record framing line, when content supplies one. */
  calibrationNote?: string;
  /**
   * The candidate readout the reveal promises ("the candidate readout
   * appears beside your committed call"), parsed from the lab config's
   * own `candidates` vector ({token, p} rows). Rendered ONLY after the
   * commit — showing it earlier would give the prediction away.
   * Absent when the lab config carries no probability vector.
   */
  readout?: PredictionReadoutEntry[];
}

/** A previously committed call, restored from the save (v1.0.1). */
export interface SavedPrediction {
  /** Multiple-choice index, or the numeric value for numeric gates. */
  answer: number;
  passed: boolean;
}

/**
 * The save's side of the gate, provided once by `LazyLab` and read by
 * LabShell, so every lab restores and records its call without
 * forwarding props. Explicit LabShell props win.
 */
export const PredictionRecordContext = createContext<{
  savedPrediction?: SavedPrediction | null;
  charted?: boolean;
  onPredictionCommit?: (answer: number, passed: boolean) => void;
}>({});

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
    readout: parseReadout((lab.config as Record<string, unknown>).candidates),
  };
}

/**
 * Reads the lab config's candidate vector as the prediction readout.
 * Rows are {token, p} with p a probability in [0, 1] (the Next-Token
 * Dial's authored shape). Anything malformed — or fewer than two
 * sane rows — yields undefined: no readout is promised then, and the
 * gate falls back to the reveal text alone.
 */
function parseReadout(raw: unknown): PredictionReadoutEntry[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const entries: PredictionReadoutEntry[] = [];
  for (const c of raw) {
    if (!c || typeof c !== "object") return undefined;
    const o = c as Record<string, unknown>;
    if (typeof o.token !== "string") return undefined;
    if (typeof o.p !== "number" || !Number.isFinite(o.p) || o.p < 0 || o.p > 1) return undefined;
    entries.push({ token: o.token, probability: o.p });
  }
  return entries.length >= 2 ? entries : undefined;
}
