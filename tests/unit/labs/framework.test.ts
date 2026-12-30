import { describe, expect, it } from "vitest";
import {
  bestPossibleTier,
  resolveTier,
  type CapabilityProbe,
} from "../../../src/labs/shared/probe";
import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { hasLab, LazyLab, REGISTERED_LAB_TYPES } from "../../../src/labs/registry";

const gpuProbe: CapabilityProbe = { webgpu: true, wasm: true, online: true };
const wasmProbe: CapabilityProbe = { webgpu: false, wasm: true, online: true };
const bareProbe: CapabilityProbe = { webgpu: false, wasm: false, online: false };

describe("tier resolution (tiers change the source of numbers, never the pass condition)", () => {
  it("simulated-by-design labs are always Tier C with the config label", () => {
    const t = resolveTier({
      hasRealPath: false,
      realEngaged: false,
      probe: gpuProbe,
      simulatedDataLabel: "Curated example logits — not a live model run",
    });
    expect(t).toEqual({
      tier: "C",
      reason: "simulated-by-design",
      label: "Curated example logits — not a live model run",
    });
  });

  it("engaged real path resolves A on WebGPU, B on WASM-only", () => {
    const a = resolveTier({ hasRealPath: true, realEngaged: true, probe: gpuProbe, simulatedDataLabel: "sim" });
    const b = resolveTier({ hasRealPath: true, realEngaged: true, probe: wasmProbe, simulatedDataLabel: "sim" });
    expect(a.tier).toBe("A");
    expect(b.tier).toBe("B");
  });

  it("a failed real-path load degrades to Tier C with the honest reason", () => {
    const t = resolveTier({
      hasRealPath: true,
      realEngaged: false,
      loadFailed: true,
      probe: gpuProbe,
      simulatedDataLabel: "Demo tokenizer (approximate)",
    });
    expect(t.tier).toBe("C");
    expect(t.reason).toBe("load-failed");
    expect(t.label).toBe("Demo tokenizer (approximate)");
  });

  it("bestPossibleTier follows the probe ladder A → B → C", () => {
    expect(bestPossibleTier(gpuProbe)).toBe("A");
    expect(bestPossibleTier(wasmProbe)).toBe("B");
    expect(bestPossibleTier(bareProbe)).toBe("C");
  });
});

describe("registry", () => {
  it("registers exactly the M1 + M2 + W456 labs, keyed by the schema labType strings", () => {
    expect([...REGISTERED_LAB_TYPES].sort()).toEqual([
      "agent-stepper",
      "attention-heatmap",
      "chunking-retrieval",
      "cost-calculator",
      "embedding-map",
      "injection-game",
      "pipeline-debug",
      "prompt-builder",
      "sampling-visualizer",
      "tokenizer",
    ]);
    expect(hasLab("tokenizer")).toBe(true);
    expect(hasLab("sampling-visualizer")).toBe(true);
    // M2 (v1.1.0): the Worlds 2–3 labs are built and registered.
    expect(hasLab("prompt-builder")).toBe(true);
    expect(hasLab("embedding-map")).toBe(true);
    expect(hasLab("chunking-retrieval")).toBe(true);
    expect(hasLab("pipeline-debug")).toBe(true);
    // W456 (v1.2.0): the Worlds 4–6 labs are built and registered.
    expect(hasLab("agent-stepper")).toBe(true);
    expect(hasLab("attention-heatmap")).toBe(true);
    expect(hasLab("injection-game")).toBe(true);
    expect(hasLab("cost-calculator")).toBe(true);
    expect(hasLab("generic-quiz")).toBe(false); // not a lab bench — honest fallback, not a crash
  });

  it("every registration lazy-loads a component (dynamic import)", async () => {
    for (const labType of REGISTERED_LAB_TYPES) {
      const { getLabRegistration } = await import("../../../src/labs/registry");
      const reg = getLabRegistration(labType);
      expect(reg).toBeDefined();
      const mod = await reg!.load();
      expect(typeof mod.default).toBe("function");
    }
  });

  it("loading text does not double the article of a \"The ...\" lab title", () => {
    const props = { lab: { labType: "tokenizer", title: "The Token Bench" } } as ComponentProps<typeof LazyLab>;
    const html = renderToStaticMarkup(createElement(LazyLab, props));
    expect(html).toContain("Loading the Token Bench lab…");
  });
});
