/**
 * Capability probe + tier resolution — GenAI Quest M1-T9 (architecture §9.1).
 *
 * Probe rules (binding, from R4 §7):
 * - Existence of `navigator.gpu` is NOT sufficient: a tier-A decision
 *   requires `await navigator.gpu.requestAdapter()` to return non-null.
 * - The probe is async and cached; it never downloads anything.
 * - Tiers change the source of numbers, never the pass condition.
 */

import type { LabTier, TierInfo, TierReason } from "./types";

interface GpuLike {
  requestAdapter?: () => Promise<unknown>;
}

function gpuLike(): GpuLike | null {
  if (typeof navigator === "undefined") return null;
  const gpu = (navigator as Navigator & { gpu?: GpuLike }).gpu;
  return gpu ?? null;
}

export interface CapabilityProbe {
  /** True only when requestAdapter() returned a non-null adapter. */
  webgpu: boolean;
  /** WebAssembly is available (Tier B real-model path for embed/tokenizer). */
  wasm: boolean;
  /** Best-effort online signal; labs must still work when it lies. */
  online: boolean;
}

let cachedProbe: Promise<CapabilityProbe> | null = null;
let cachedLite: CapabilityProbe | null = null;

/**
 * Probe the device once (cached). Never throws. `requestAdapter()` is
 * only called when `needGpu` is true: on machines without a usable GPU
 * Chromium logs "No available adapters." for every call, and the GPU
 * answer only matters once a real path is engaged (resolveTier).
 */
export function probeCapabilities(needGpu = true): Promise<CapabilityProbe> {
  if (!needGpu && !cachedProbe) {
    cachedLite ??= {
      webgpu: false,
      wasm: typeof WebAssembly !== "undefined",
      online: typeof navigator === "undefined" ? true : navigator.onLine !== false,
    };
    return Promise.resolve(cachedLite);
  }
  if (cachedProbe) return cachedProbe;
  cachedProbe = (async (): Promise<CapabilityProbe> => {
    let webgpu = false;
    const gpu = gpuLike();
    if (gpu && typeof gpu.requestAdapter === "function") {
      try {
        webgpu = (await gpu.requestAdapter()) != null;
      } catch {
        webgpu = false;
      }
    }
    return {
      webgpu,
      wasm: typeof WebAssembly !== "undefined",
      online: typeof navigator === "undefined" ? true : navigator.onLine !== false,
    };
  })();
  return cachedProbe;
}

/** Test seam: forget the cached probe (unit tests only). */
export function resetCapabilityProbeCache(): void {
  cachedProbe = null;
  cachedLite = null;
}

/**
 * Resolve the tier a lab runs at, given the probe and whether the lab's
 * real path was actually engaged (loaded + opted in). Pure and total:
 *
 * - simulated-by-design labs → Tier C, "simulated-by-design"
 * - real path engaged → Tier A (webgpu) or Tier B (wasm)
 * - real path exists but not engaged → Tier C with the honest reason
 */
export function resolveTier(input: {
  hasRealPath: boolean;
  realEngaged: boolean;
  probe: CapabilityProbe;
  /** Set when a real-path load was attempted and failed. */
  loadFailed?: boolean;
  simulatedDataLabel: string;
  realLabel?: string;
}): TierInfo {
  const { hasRealPath, realEngaged, probe, simulatedDataLabel } = input;
  if (!hasRealPath) {
    return { tier: "C", reason: "simulated-by-design", label: simulatedDataLabel };
  }
  if (realEngaged) {
    if (probe.webgpu) {
      return { tier: "A", reason: "probe-webgpu", label: input.realLabel ?? "Real model · WebGPU" };
    }
    return { tier: "B", reason: "probe-wasm", label: input.realLabel ?? "Real model · WASM" };
  }
  const reason: TierReason = input.loadFailed
    ? "load-failed"
    : !probe.online
      ? "offline"
      : "not-opted-in";
  return { tier: "C", reason, label: simulatedDataLabel };
}

/** The tier a device *could* reach for a real-path lab (before opt-in). */
export function bestPossibleTier(probe: CapabilityProbe): LabTier {
  if (probe.webgpu) return "A";
  if (probe.wasm) return "B";
  return "C";
}
