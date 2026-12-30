/**
 * Figure registry: maps a content figureId (a figure block in a lesson)
 * to the component that draws it. The content validator reads the quoted
 * keys of the registry object below (parseRegisteredFigures in
 * scripts/lib/content-core.mjs), so keep each key quoted on its own line
 * at two-space indent and keep braces out of the title strings.
 */
import type { ComponentType } from "react";
import { ExemplarBench } from "./ExemplarBench";
import { NextTokenDial } from "./NextTokenDial";
import { PromptBench } from "./PromptBench";
import { RouletteWheel } from "./RouletteWheel";
import { SortingMachine } from "./SortingMachine";
import { Switchboard } from "./Switchboard";
import { Workbench } from "./Workbench";

export interface FigureRegistration {
  /** Visible plate title, shown above the drawing. */
  title: string;
  /** Draws the figure as an aria-hidden SVG; the plate supplies the accessible
   * name and reads out `reading`, the values the drawing shows. */
  Component: ComponentType & { reading: string };
}

const REGISTRY: Record<string, FigureRegistration> = {
  "next-token-dial": { title: "The Next-Token Dial", Component: NextTokenDial },
  "sorting-machine": { title: "The Sorting Machine", Component: SortingMachine },
  "switchboard": { title: "The Switchboard", Component: Switchboard },
  "workbench": { title: "The Workbench", Component: Workbench },
  "roulette-wheel": { title: "The Roulette Wheel", Component: RouletteWheel },
  "prompt-bench": { title: "The Prompt Bench", Component: PromptBench },
  "exemplar-bench": { title: "The Exemplar Bench", Component: ExemplarBench },
};

/** Every registered figureId, in registry order. */
export const REGISTERED_FIGURE_IDS: readonly string[] = Object.keys(REGISTRY);

/** The registration for a figureId, or undefined when it is not registered. */
export function getFigure(figureId: string): FigureRegistration | undefined {
  return Object.hasOwn(REGISTRY, figureId) ? REGISTRY[figureId] : undefined;
}
