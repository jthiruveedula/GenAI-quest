/**
 * Lab framework types — GenAI Quest M1-T9 (architecture §9, §16 row M1-T9).
 *
 * This is the frozen seam between the level player (M1-T8) and every lab:
 * the player looks a lab up by `labType` in `src/labs/registry.ts`, lazy
 * loads it, and mounts it with these props. Labs never grade themselves
 * with a second grading path — they emit their current artefact/state via
 * `onStateChange`, and the player grades it with the level's challenge
 * `GraderSpec` through `src/graders` (`grade(spec, submission)`).
 *
 * Submission shapes a lab emits are exactly the shapes `grade.ts` accepts:
 * state objects (state-predicate), string[] (set-match / sequence-match),
 * numbers (numeric), indices (multiple-choice), JSON text or parsed values
 * (structured-output).
 */

import type { ComponentType } from "react";
import type { Lab, LabType } from "../../content/types";
import type { SavedPrediction } from "./prediction";

export type { Lab, LabType };

/**
 * Capability tiers (architecture §9.1, research R4 §7):
 * - "A": WebGPU available → real in-browser model, device "webgpu"
 * - "B": no WebGPU → real model on WASM (embedding + tokenizer only)
 * - "C": model declined / failed / offline-first-visit → simulated or
 *   precomputed data. Every lab is completable and gradeable in Tier C;
 *   tiers change the source of numbers, NEVER the pass condition.
 */
export type LabTier = "A" | "B" | "C";

/** Why a lab is running on simulated data (Tier C). Shown honestly in the UI. */
export type TierReason =
  | "simulated-by-design" // lab is simulated by design (sampling, attention…)
  | "probe-webgpu" // real path available via WebGPU (Tier A)
  | "probe-wasm" // real path available via WASM (Tier B)
  | "offline" // network off / first visit, model not cached
  | "load-failed" // real assets failed to load → fell back
  | "not-opted-in"; // real path exists but learner has not opted in

export interface TierInfo {
  tier: LabTier;
  reason: TierReason;
  /** Human line for the banner, e.g. "Simulated data" / "Real tokenizer · GPT-2 BPE". */
  label: string;
}

export interface LabProps {
  /** The level's `lab` object (title, instructions, config) from content. */
  lab: Lab;
  /**
   * Called with the lab's current artefact/state whenever it changes.
   * The player grades this value against the level's challenge grader.
   * Emission is idempotent: the same state may be emitted more than once.
   */
  onStateChange?: (state: unknown) => void;
  /** Optional state to restore (e.g. re-entering a level mid-attempt). */
  initialState?: unknown;
  /**
   * The learner's previously committed prediction for this level,
   * restored from the save (v1.0.1, defect 4): the shell's gate
   * presents it as the completed state — committed call, verdict,
   * readout, machine unlocked — instead of a silent reset.
   */
  savedPrediction?: SavedPrediction | null;
  /**
   * True when this level's challenge is already passed in the save:
   * the gate never re-locks the machine on a charted level, even if
   * no prediction was ever committed there.
   */
  charted?: boolean;
  /**
   * Called when the learner commits (or re-commits) a prediction, so
   * the player can record it in the save. Predictions pay no XP; this
   * is the calibration record only.
   */
  onPredictionCommit?: (answer: number, passed: boolean) => void;
}

export type LabComponent = ComponentType<LabProps>;

/** One registry entry: a lazy loader so the lab ships in its own chunk. */
export interface LabRegistration {
  labType: LabType;
  /** Dynamic import — the lab's code is never in the entry chunk. */
  load: () => Promise<{ default: LabComponent }>;
  /**
   * Whether this lab has a real-model path at all. Simulated-by-design
   * labs (sampling, attention…) declare `false` and always run Tier C
   * with their config's `simulatedDataLabel` as the honesty label.
   */
  hasRealPath: boolean;
}
