/**
 * Labs shared framework — public surface (M1-T9).
 * The registry (src/labs/registry.ts) and individual labs import from here;
 * the level player (M1-T8) only needs the registry + LabProps.
 */
export { LabShell, PredictionGate, TierBanner } from "./LabShell";
export { parsePrediction } from "./prediction";
export type { PredictionConfig } from "./prediction";
export { usePrefersReducedMotion } from "./usePrefersReducedMotion";
/** Merged (shell + OS) reduced motion — the value labs gate WAAPI on (A11y M-1). */
export { resolveMergedReducedMotion, useMergedReducedMotion } from "./useMergedReducedMotion";
/** Shared lab control target sizes — the 44 px convention (A11y M-5). */
export {
  LAB_BUTTON_STYLE,
  LAB_INPUT_STYLE,
  LAB_RANGE_CLASS,
  LAB_ROW_STYLE,
  LAB_SUMMARY_STYLE,
  LAB_TARGET_PX,
} from "./controls";
/** Guarded lab-state emission seam (P0 fix — see emit-guard.ts). */
export { createLabEmitGate, labStatesEqual, serialiseLabState } from "./emit-guard";
export { useLabEmit } from "./useLabEmit";
export type { LabShellProps } from "./LabShell";
/** The lab motion vocabulary — the only legal motion values in labs (panel R2). */
export {
  HAND,
  HONEST_DRAW,
  PRESS_SPRING,
  SETTLE,
  TRACE,
  pressSpringForWorld,
} from "../motion";
export { probeCapabilities, resolveTier, bestPossibleTier, resetCapabilityProbeCache } from "./probe";
export type { CapabilityProbe } from "./probe";
export type { LabComponent, LabProps, LabRegistration, LabTier, TierInfo, TierReason } from "./types";
/** Seeded RNG — the ONLY randomness permitted in labs' graded paths (§5.3). */
export { createSeededRng, hashSeed } from "../../graders/rng";
export type { SeededRng } from "../../graders/rng";
