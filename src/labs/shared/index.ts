/**
 * Labs shared framework — public surface (M1-T9).
 * The registry (src/labs/registry.ts) and individual labs import from here;
 * the level player (M1-T8) only needs the registry + LabProps.
 */
export { LabShell, TierBanner } from "./LabShell";
export { usePrefersReducedMotion } from "./usePrefersReducedMotion";
export type { LabShellProps } from "./LabShell";
export { probeCapabilities, resolveTier, bestPossibleTier, resetCapabilityProbeCache } from "./probe";
export type { CapabilityProbe } from "./probe";
export type { LabComponent, LabProps, LabRegistration, LabTier, TierInfo, TierReason } from "./types";
/** Seeded RNG — the ONLY randomness permitted in labs' graded paths (§5.3). */
export { createSeededRng, hashSeed } from "../../graders/rng";
export type { SeededRng } from "../../graders/rng";
