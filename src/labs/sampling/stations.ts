/**
 * Two-stations support for the sampling lab (World 1 Level 6,
 * content: 06-sampling-decoding.json, lab mode "two-stations").
 *
 * The level's challenge grader (state-predicate) checks per-station
 * paths in the lab's emitted state:
 *   factual.temperature  (lte 0.3)
 *   creative.temperature (gte 0.8)
 *   creative.topP        (gte 0.9)
 *
 * So when the lab config carries `stations`, the lab keeps an
 * independent {temperature, topK, topP} per station — set by the
 * learner's own slider work on that station — and the emission nests
 * each station's live state under its station id (and under
 * `stations.<id>`), alongside the long-standing flat fields, which
 * keep describing the station currently on the bench. Labs without
 * configured stations emit exactly the flat shape they always have.
 *
 * Pure builders live here (not in the component) so the component's
 * effect and the unit tests assemble state through the same code.
 */

import type { Lab } from "../../content/types";
import {
  computeDistribution,
  DEFAULT_PARAMS,
  type Candidate,
  type DistributionEntry,
  type SamplingParams,
} from "./samplingMath";

export interface StationDef {
  id: string;
  label: string;
}

/** One station's emitted state: its dials + what they do to the wheel. */
export interface StationState extends SamplingParams {
  keptTokens: string[];
  topToken: string | null;
  topProbability: number;
}

/** Parse the configured stations out of a lab's config (defensive). */
export function parseStations(lab: Lab): StationDef[] {
  const raw = lab.config as Record<string, unknown>;
  const stations: StationDef[] = [];
  if (Array.isArray(raw.stations)) {
    for (const s of raw.stations) {
      if (s && typeof s === "object") {
        const o = s as Record<string, unknown>;
        if (typeof o.id === "string" && o.id.length > 0) {
          stations.push({
            id: o.id,
            label: typeof o.label === "string" ? o.label : o.id,
          });
        }
      }
    }
  }
  return stations;
}

/** Initial dial settings for every configured station. */
export function initialStationParams(
  stations: StationDef[],
  restored?: Record<string, Partial<SamplingParams>>,
): Record<string, SamplingParams> {
  const out: Record<string, SamplingParams> = {};
  for (const s of stations) {
    const r = restored?.[s.id];
    out[s.id] = {
      temperature: typeof r?.temperature === "number" ? r.temperature : DEFAULT_PARAMS.temperature,
      topK: typeof r?.topK === "number" ? r.topK : DEFAULT_PARAMS.topK,
      topP: typeof r?.topP === "number" ? r.topP : DEFAULT_PARAMS.topP,
    };
  }
  return out;
}

/** A station's emitted state from its dials and the candidate set. */
export function stationStateFor(candidates: Candidate[], params: SamplingParams): StationState {
  const kept = computeDistribution(candidates, params).filter((d) => !d.filteredOut);
  return {
    temperature: params.temperature,
    topK: params.topK,
    topP: params.topP,
    keptTokens: kept.map((d) => d.token),
    topToken: kept[0]?.token ?? null,
    topProbability: kept[0]?.probability ?? 0,
  };
}

/**
 * Assemble the sampling lab's full emitted state. The flat fields are
 * the historic shape (the station on the bench); when stations are
 * configured, each station's state is added under its id and under
 * `stations` — the shape the L6 challenge grader checks.
 */
export function buildSamplingState(input: {
  activeParams: SamplingParams;
  activeDistribution: DistributionEntry[];
  drawTokens: string[];
  histogram: Record<string, number>;
  stations: StationDef[];
  stationStates: Record<string, StationState>;
}): Record<string, unknown> {
  const kept = input.activeDistribution.filter((d) => !d.filteredOut);
  const state: Record<string, unknown> = {
    temperature: input.activeParams.temperature,
    topK: input.activeParams.topK,
    topP: input.activeParams.topP,
    keptTokens: kept.map((d) => d.token),
    topToken: kept[0]?.token ?? null,
    topProbability: kept[0]?.probability ?? 0,
    draws: input.drawTokens,
    histogram: input.histogram,
  };
  if (input.stations.length > 0) {
    const byId: Record<string, StationState> = {};
    for (const s of input.stations) {
      const st = input.stationStates[s.id];
      if (st) {
        byId[s.id] = st;
        state[s.id] = st;
      }
    }
    state.stations = byId;
  }
  return state;
}
