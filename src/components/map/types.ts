import type { StopState } from "./chart-model";

/** Engine level status, as `deriveLevelStatus` returns it. */
export type LevelStatus = "completed" | "in-progress" | "available" | "locked";

export const STATUS_LABEL: Record<LevelStatus, string> = {
  completed: "Charted",
  "in-progress": "In progress",
  available: "Uncharted — ready",
  locked: "Locked",
};

export interface DiscModel {
  readonly id: string;
  readonly order: number;
  readonly title: string;
  readonly status: LevelStatus;
  readonly fork: boolean;
  readonly current: boolean;
  readonly href: string;
}

export interface GateModel {
  readonly href: string;
  readonly title: string;
  readonly stateText: string;
  readonly line: string | null;
}

/** One territory on the home route. */
export interface StopModel {
  readonly id: string;
  readonly order: number;
  readonly syllabusTitle: string;
  readonly name: string;
  readonly question: string | null;
  readonly subtitle: string;
  readonly href: string;
  readonly state: StopState;
  readonly stateText: string;
  /** Lit share of the rail segment leaving this stop, 0..1. */
  readonly fill: number;
  readonly spine: readonly DiscModel[];
  readonly fork: readonly DiscModel[];
  readonly forkNote: string | null;
  /** The next waypoint to work, shown by title beside the strip. */
  readonly next: { readonly title: string; readonly meta: string } | null;
  readonly gate: GateModel;
}

/** One waypoint (or the Gatekeeper) on a world's route. */
export interface LevelStopModel {
  readonly key: string;
  readonly marker: string;
  readonly state: StopState;
  readonly href: string;
  readonly title: string;
  readonly subtitle: string | null;
  readonly meta: string;
  readonly ariaLabel: string;
  readonly fill: number;
  readonly current: boolean;
}
