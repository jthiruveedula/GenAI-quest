/**
 * Lab registry — GenAI Quest M1-T9 (architecture §4, §5.4, §9).
 *
 * Maps each content `labType` to a LAZY-loaded lab component. Every entry
 * uses a dynamic `import()`, so a lab's code (and its assets — e.g. the
 * tokenizer lab's bundled tokenizer files) ships in its own chunk and is
 * never part of the entry bundle (budget §9.3).
 *
 * How the level player (M1-T8) mounts a lab:
 *   const reg = getLabRegistration(level.lab.labType);
 *   const { default: LabComponent } = await reg.load();
 *   <LabComponent lab={level.lab} onStateChange={setLabState} />
 * …then grades with `grade(level.challenge.grader, labState)`.
 * Or use the `LazyLab` convenience component exported below.
 *
 * The content validator (scripts/validate-content.mjs) reads the labType
 * strings out of this file to check that every labType used by published
 * content has a registered component — keep the keys as plain literals.
 *
 * M1 registers: "tokenizer", "sampling-visualizer". Later milestones add
 * their own entries (embedding-map, chunking-retrieval, …) — a labType
 * with no entry here renders the honest "not built yet" fallback below,
 * never a crash.
 */

import { createElement, Suspense, type ComponentType } from "react";
import { lazyWithRecovery } from "../components/lazy-recovery";
import type { LabType } from "../content/types";
import { PredictionRecordContext } from "./shared/prediction";
import type { LabComponent, LabProps, LabRegistration } from "./shared/types";

export type { LabProps, LabRegistration };

const REGISTRY: Partial<Record<LabType, LabRegistration>> = {
  "tokenizer": {
    labType: "tokenizer",
    hasRealPath: true,
    load: () => import("./tokenizer/TokenizerLab"),
  },
  "sampling-visualizer": {
    labType: "sampling-visualizer",
    hasRealPath: false,
    load: () => import("./sampling/SamplingLab"),
  },
  "prompt-builder": {
    labType: "prompt-builder",
    hasRealPath: false,
    load: () => import("./prompt-builder/PromptBuilderLab"),
  },
  "embedding-map": {
    labType: "embedding-map",
    hasRealPath: false,
    load: () => import("./embedding-map/EmbeddingMapLab"),
  },
  "chunking-retrieval": {
    labType: "chunking-retrieval",
    hasRealPath: false,
    load: () => import("./chunking-retrieval/ChunkingRetrievalLab"),
  },
  "pipeline-debug": {
    labType: "pipeline-debug",
    hasRealPath: false,
    load: () => import("./pipeline-debug/PipelineDebugLab"),
  },
  "agent-stepper": {
    labType: "agent-stepper",
    hasRealPath: false,
    load: () => import("./agent-stepper/AgentStepperLab"),
  },
  "attention-heatmap": {
    labType: "attention-heatmap",
    hasRealPath: false,
    load: () => import("./attention-heatmap/AttentionHeatmapLab"),
  },
  "injection-game": {
    labType: "injection-game",
    hasRealPath: false,
    load: () => import("./injection-game/InjectionGameLab"),
  },
  "cost-calculator": {
    labType: "cost-calculator",
    hasRealPath: false,
    load: () => import("./cost-calculator/CostCalculatorLab"),
  },
};

/** All labTypes with a registered component (validator + diagnostics). */
export const REGISTERED_LAB_TYPES: LabType[] = Object.keys(REGISTRY) as LabType[];

export function getLabRegistration(labType: LabType): LabRegistration | undefined {
  return REGISTRY[labType];
}

export function hasLab(labType: LabType): boolean {
  return labType in REGISTRY;
}

const lazyCache = new Map<LabType, ComponentType<LabProps>>();

/** React.lazy wrapper around a registration (cached per labType). */
export function lazyLab(labType: LabType): ComponentType<LabProps> | undefined {
  const reg = REGISTRY[labType];
  if (!reg) return undefined;
  let comp = lazyCache.get(labType);
  if (!comp) {
    // lazyWithRecovery (v1.2.1): lab chunks get the same stale-build
    // retry + guarded reload as the route chunks.
    comp = lazyWithRecovery(reg.load) as ComponentType<LabProps>;
    lazyCache.set(labType, comp);
  }
  return comp;
}

/**
 * Convenience mount point for the player: resolves the labType, lazy
 * loads the component, and renders an honest fallback for labTypes that
 * are registered in content but not built yet in this milestone.
 */
export function LazyLab(props: LabProps) {
  const Comp = lazyLab(props.lab.labType);
  if (!Comp) {
    return createElement(
      "section",
      { "aria-label": props.lab.title },
      createElement("h3", null, props.lab.title),
      createElement(
        "p",
        null,
        `This lab (“${props.lab.labType}”) is not built yet in this milestone. ` +
          "The lesson above is complete; the hands-on lab arrives in a later world update.",
      ),
    );
  }
  const { savedPrediction, charted, onPredictionCommit } = props;
  return createElement(
    PredictionRecordContext.Provider,
    { value: { savedPrediction, charted, onPredictionCommit } },
    createElement(
      Suspense,
      {
        fallback: createElement(
          "p",
          { role: "status" },
          `Loading the ${props.lab.title.replace(/^The /, "")} lab…`,
        ),
      },
      createElement(Comp as LabComponent, props),
    ),
  );
}
