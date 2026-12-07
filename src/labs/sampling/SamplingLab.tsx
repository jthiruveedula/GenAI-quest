/**
 * Sampling lab — "The Roulette Wheel" (M1-T9, architecture §9.2,
 * design-system: pocket width = probability; temperature re-cuts the
 * pockets; top-p fences off the tail pockets. Motion M-13: bars morph
 * on slider input; a draw is an EVENT — a marker sweeps the
 * cumulative-probability axis and lands; reduced motion = bars jump,
 * sampled token is highlighted + named in text).
 *
 * Simulated by design, with REAL maths: softmax / top-k / top-p over a
 * curated fixed logit vector (labelled as such — never presented as a
 * live model's logits), and seeded-RNG draws (never Math.random), so
 * every draw is reproducible and gradeable.
 *
 * Motion: the shared lab vocabulary in src/labs/motion.ts ONLY (Creative
 * Panel R2, Sound & Motion Finding 1 / ruling M1-18). Bars morph with
 * Settle on a scaleX transform; the draw marker sweeps with The Honest
 * Draw (linear, 180 ms, transform) and lands exactly on the drawn uniform
 * value. No layout-property animation, no ease-out, anywhere.
 *
 * Ghosts (M1-18 completion, Game Designer R2 Finding 8): every draw also
 * leaves a ghost tick on its token's bar — view-layer only, derived from
 * the `draws` state this lab already keeps. Pass conditions and the
 * seeded-RNG contract are untouched.
 *
 * Emitted state (graded by the player via the challenge grader):
 *   { temperature, topK, topP, keptTokens: string[],
 *     topToken, topProbability, draws: string[],
 *     histogram: { [token]: count } }
 * A set-match grader can check `keptTokens`-shaped submissions by the
 * player reading state.keptTokens; numeric graders can target
 * state.topProbability / histogram shares via state-predicate paths.
 *
 * Two-stations mode (lab config carries `stations`, e.g. World 1 L6):
 * each station keeps its own dials, set by the learner's slider work
 * on that station, and the emission ALSO nests every station's state
 * under its id (and under `stations.<id>`) — the shape that level's
 * state-predicate challenge checks (`factual.temperature`,
 * `creative.temperature`, `creative.topP`, …). See stations.ts. The
 * flat fields keep describing the station currently on the bench.
 */

import { useEffect, useMemo, useRef, useState } from "react";
import type { Lab } from "../../content/types";
import { HONEST_DRAW, SETTLE } from "../motion";
import { ghostTicksFor } from "./ghosts";
import {
  LAB_BUTTON_STYLE,
  LAB_RANGE_CLASS,
  LAB_ROW_STYLE,
  LAB_SUMMARY_STYLE,
} from "../shared/controls";
import { LabShell } from "../shared/LabShell";
import { useLabEmit } from "../shared/useLabEmit";
import { useMergedReducedMotion } from "../shared/useMergedReducedMotion";
import type { LabProps } from "../shared/types";
import {
  computeDistribution,
  DEFAULT_CANDIDATES,
  DEFAULT_PARAMS,
  DEFAULT_PROMPT,
  drawToken,
  type Candidate,
  type DrawResult,
  type SamplingParams,
} from "./samplingMath";
import {
  buildSamplingState,
  initialStationParams,
  parseStations,
  stationStateFor,
  type StationDef,
} from "./stations";

const WORLD1_ACCENT = "#96460A"; // World 1 — Ember (design-system §4.2)

interface SamplingLabConfig {
  prompt: string;
  candidates: Candidate[];
  seed: string;
  stations: StationDef[];
}

function parseConfig(lab: Lab): SamplingLabConfig {
  const raw = lab.config as Record<string, unknown>;
  const candidates: Candidate[] = [];
  if (Array.isArray(raw.candidates)) {
    for (const c of raw.candidates) {
      if (c && typeof c === "object") {
        const o = c as Record<string, unknown>;
        if (typeof o.token === "string" && typeof o.logit === "number") {
          candidates.push({ token: o.token, logit: o.logit });
        }
      }
    }
  }
  return {
    prompt: typeof raw.prompt === "string" ? raw.prompt : DEFAULT_PROMPT,
    candidates: candidates.length >= 2 ? candidates : DEFAULT_CANDIDATES,
    seed: typeof raw.seed === "string" ? raw.seed : "sampling-lab",
    stations: parseStations(lab),
  };
}

/** The Roulette Wheel: pocket width = probability, lit pocket = last draw. */
function RouletteWheelSvg({
  probabilities,
  litIndex,
  accent,
}: {
  probabilities: number[];
  litIndex: number | null;
  accent: string;
}) {
  const total = probabilities.reduce((a, b) => a + b, 0) || 1;
  let x = 10;
  const pockets = probabilities.map((p, i) => {
    const w = Math.max(0, (p / total) * 200);
    const el = (
      <rect
        key={i}
        x={x}
        y={14}
        width={Math.max(0, w - 2)}
        height={26}
        fill={i === litIndex ? accent : "none"}
        stroke="currentColor"
        strokeWidth="1.5"
      />
    );
    x += w;
    return el;
  });
  return (
    <svg viewBox="0 0 220 48" width="220" height="48" aria-hidden="true" focusable="false">
      {pockets}
      <text x="10" y="10" fontSize="8" fill="currentColor">
        pocket width = probability · the lit pocket is where the draw landed
      </text>
    </svg>
  );
}

export default function SamplingLab({
  lab,
  onStateChange,
  initialState,
  savedPrediction,
  charted,
  onPredictionCommit,
}: LabProps) {
  const config = useMemo(() => parseConfig(lab), [lab]);
  const restored = (initialState ?? {}) as Partial<SamplingParams> &
    Record<string, Partial<SamplingParams>>;
  // Single-bench dials (labs with no configured stations).
  const [singleParams, setSingleParams] = useState<SamplingParams>({
    temperature: restored.temperature ?? DEFAULT_PARAMS.temperature,
    topK: restored.topK ?? DEFAULT_PARAMS.topK,
    topP: restored.topP ?? DEFAULT_PARAMS.topP,
  });
  // Two-stations mode: one dial set per station, each set by the
  // learner's own work on that station; the bench shows one at a time.
  const [stationParams, setStationParams] = useState<Record<string, SamplingParams>>(() =>
    initialStationParams(config.stations, restored),
  );
  const [activeStationId, setActiveStationId] = useState<string>(config.stations[0]?.id ?? "");
  const hasStations = config.stations.length > 0;
  const params: SamplingParams = hasStations
    ? (stationParams[activeStationId] ?? DEFAULT_PARAMS)
    : singleParams;
  const setParams = (updater: (p: SamplingParams) => SamplingParams) => {
    if (hasStations) {
      setStationParams((prev) => ({
        ...prev,
        [activeStationId]: updater(prev[activeStationId] ?? DEFAULT_PARAMS),
      }));
    } else {
      setSingleParams(updater);
    }
  };
  const [draws, setDraws] = useState<DrawResult[]>([]);
  // The MERGED reduced-motion value (Accessibility M-1): the shell's
  // in-app Profile setting + OS signal, via the existing ProgressContext
  // seam. The WAAPI sweep below is invisible to the CSS kill-switch, so
  // this value — not the OS query alone — is what gates animate().
  const reducedMotion = useMergedReducedMotion();
  const markerRef = useRef<HTMLDivElement | null>(null);

  const distribution = useMemo(
    () => computeDistribution(config.candidates, params),
    [config.candidates, params],
  );
  const maxProb = Math.max(0.0001, ...distribution.map((d) => d.probability));
  const lastDraw = draws.length > 0 ? draws[draws.length - 1] : null;

  const histogram = useMemo(() => {
    const h: Record<string, number> = {};
    for (const d of draws) h[d.token] = (h[d.token] ?? 0) + 1;
    return h;
  }, [draws]);

  // Emission goes through the guarded seam (useLabEmit): the emit
  // identity is stable and identical re-emissions are dropped, so
  // this effect keys on the actual state inputs ONLY — never on the
  // consumer's callback (P0 fix, see shared/emit-guard.ts).
  const emit = useLabEmit(onStateChange);
  useEffect(() => {
    const stationStates: Record<string, ReturnType<typeof stationStateFor>> = {};
    for (const s of config.stations) {
      stationStates[s.id] = stationStateFor(
        config.candidates,
        stationParams[s.id] ?? DEFAULT_PARAMS,
      );
    }
    emit(
      buildSamplingState({
        activeParams: params,
        activeDistribution: distribution,
        drawTokens: draws.map((d) => d.token),
        histogram,
        stations: config.stations,
        stationStates,
      }),
    );
  }, [emit, distribution, params, draws, histogram, config.stations, config.candidates, stationParams]);

  const doDraw = () => {
    const seed = `${config.seed}:${params.temperature}/${params.topK}/${params.topP}:${draws.length}`;
    const result = drawToken(distribution, seed);
    if (!result) return;
    setDraws((prev) => [...prev, result]);
    // The Honest Draw (motion.ts / M1-18): the marker sweeps the
    // cumulative axis at CONSTANT velocity — linear, 180 ms — on a
    // transform, and lands exactly on the uniform value the seeded RNG
    // actually drew. No deceleration: a sweep that slows onto the token
    // is a roulette wheel and teaches a wrong model of sampling.
    // The marker layer spans the full track width, so translateX % is
    // % of the track. Reduced motion: no sweep — the marker rests on the
    // landing point and the token is highlighted + named instead.
    if (!reducedMotion && markerRef.current && typeof markerRef.current.animate === "function") {
      markerRef.current.animate(
        [
          { transform: "translateX(0%)", opacity: 0.2 },
          { transform: `translateX(${result.uniform * 100}%)`, opacity: 1 },
        ],
        { duration: HONEST_DRAW.durationMs, easing: HONEST_DRAW.easing },
      );
    }
  };

  // The empirical tally for the counter beside the Draw button: the most
  // frequently drawn token so far (first-seen wins ties — deterministic).
  const modeToken = useMemo(() => {
    let best: string | null = null;
    for (const d of draws) {
      if (best === null || histogram[d.token] > histogram[best]) best = d.token;
    }
    return best;
  }, [draws, histogram]);

  return (
    <LabShell
      lab={lab}
      hasRealPath={false}
      accent={WORLD1_ACCENT}
      savedPrediction={savedPrediction}
      charted={charted}
      onPredictionCommit={onPredictionCommit}
    >
      <p>
        Prompt: <strong>“{config.prompt} …”</strong>
      </p>
      <RouletteWheelSvg
        probabilities={distribution.map((d) => d.probability)}
        litIndex={lastDraw?.index ?? null}
        accent={WORLD1_ACCENT}
      />

      {hasStations && (
        <fieldset style={{ margin: "12px 0" }}>
          <legend>Stations — each keeps its own dials; set both for their jobs</legend>
          {config.stations.map((s) => {
            const sp = stationParams[s.id] ?? DEFAULT_PARAMS;
            return (
              <label key={s.id} style={{ ...LAB_ROW_STYLE, flexWrap: "wrap", marginBottom: 6 }}>
                <input
                  type="radio"
                  name="sampling-station"
                  value={s.id}
                  checked={activeStationId === s.id}
                  onChange={() => setActiveStationId(s.id)}
                />
                {s.label}{" "}
                <span style={{ fontFamily: "ui-monospace, Menlo, monospace", fontSize: 12 }}>
                  (temperature {sp.temperature.toFixed(2)} · top-k{" "}
                  {sp.topK === 0 ? "off" : sp.topK} · top-p {sp.topP.toFixed(2)})
                </span>
              </label>
            );
          })}
          <p style={{ margin: "4px 0 0" }}>
            On the bench now:{" "}
            <strong>
              {config.stations.find((s) => s.id === activeStationId)?.label ?? activeStationId}
            </strong>{" "}
            — the dials below belong to this station.
          </p>
        </fieldset>
      )}

      <div style={{ display: "grid", gap: 10, margin: "12px 0" }}>
        <label>
          Temperature: <strong>{params.temperature.toFixed(2)}</strong> (below 1 sharpens, above 1
          flattens)
          <input
            type="range"
            min={0.1}
            max={2}
            step={0.05}
            value={params.temperature}
            aria-label="Temperature"
            onChange={(e) => setParams((p) => ({ ...p, temperature: Number(e.target.value) }))}
            className={LAB_RANGE_CLASS}
            style={{ display: "block", width: "100%" }}
          />
        </label>
        <label>
          Top-k: <strong>{params.topK === 0 ? "off" : params.topK}</strong> (keep only the k most
          likely)
          <input
            type="range"
            min={0}
            max={config.candidates.length}
            step={1}
            value={params.topK}
            aria-label="Top-k"
            onChange={(e) => setParams((p) => ({ ...p, topK: Number(e.target.value) }))}
            className={LAB_RANGE_CLASS}
            style={{ display: "block", width: "100%" }}
          />
        </label>
        <label>
          Top-p: <strong>{params.topP.toFixed(2)}</strong> (fence off the tail beyond this
          cumulative probability)
          <input
            type="range"
            min={0.1}
            max={1}
            step={0.05}
            value={params.topP}
            aria-label="Top-p"
            onChange={(e) => setParams((p) => ({ ...p, topP: Number(e.target.value) }))}
            className={LAB_RANGE_CLASS}
            style={{ display: "block", width: "100%" }}
          />
        </label>
      </div>

      {/* Distribution bars (M-13) + cumulative marker track.
          Bars morph via Settle on a scaleX TRANSFORM (motion.ts) — the
          track is a fixed 60% of the row; the fill scales inside it.
          Ghost ticks (M1-18) sit on each bar: static paper notches, one
          per past draw of that token, newest at 30% opacity, cap 20 —
          derived from `draws` in the render pass, so a draw still costs
          one state append (≤16 ms interaction contract untouched). */}
      <div aria-hidden="true" style={{ position: "relative", marginTop: 8 }}>
        {distribution.map((d, i) => (
          <div key={d.token} style={{ display: "flex", alignItems: "flex-end", gap: 8, height: 26 }}>
            <span style={{ width: 76, fontFamily: "ui-monospace, Menlo, monospace", fontSize: 12 }}>
              {d.token}
            </span>
            <div style={{ position: "relative", width: "60%", height: 18 }}>
              <div
                style={{
                  width: "100%",
                  height: "100%",
                  background: d.filteredOut ? "transparent" : WORLD1_ACCENT,
                  border: `1px solid ${WORLD1_ACCENT}`,
                  opacity: d.filteredOut ? 0.35 : 1,
                  transform: `scaleX(${d.probability > 0 ? Math.max(0.01, d.probability / maxProb) : 0})`,
                  transformOrigin: "left center",
                  transition: reducedMotion ? "none" : SETTLE.transition,
                }}
              />
              {ghostTicksFor(draws, i).map((tick) => (
                <span
                  key={tick.key}
                  data-ghost-for={d.token}
                  style={{
                    position: "absolute",
                    top: 0,
                    left: 2 + tick.slot * 5,
                    width: 3,
                    height: "100%",
                    background: "var(--bg, #fbfaf6)",
                    opacity: tick.opacity,
                    pointerEvents: "none",
                  }}
                />
              ))}
            </div>
            <span style={{ fontFamily: "ui-monospace, Menlo, monospace", fontSize: 12 }}>
              {d.filteredOut ? "fenced off" : `p=${d.probability.toFixed(3)}`}
            </span>
          </div>
        ))}
        {/* cumulative-probability marker track — the marker layer spans
            the full track, so its translateX % IS % of the track; the
            2px tick rides at the layer's left edge. Resting position =
            the last draw's uniform value (where the draw actually fell). */}
        <div
          style={{
            position: "relative",
            height: 10,
            marginTop: 6,
            borderTop: "2px solid var(--ink-muted, #4b4f5e)",
          }}
        >
          <div
            ref={markerRef}
            style={{
              position: "absolute",
              top: -5,
              left: 0,
              width: "100%",
              height: 10,
              transform: `translateX(${lastDraw ? lastDraw.uniform * 100 : 0}%)`,
              pointerEvents: "none",
            }}
          >
            <div style={{ width: 2, height: 10, background: "var(--danger, #b3261e)" }} />
          </div>
        </div>
        <p style={{ fontSize: 12, margin: "2px 0 0" }}>
          The red marker sits on the cumulative-probability axis — a draw picks a uniform point on
          this axis and lands in whichever token’s band contains it.
        </p>
      </div>

      <div style={{ margin: "12px 0" }}>
        <button type="button" onClick={doDraw} style={LAB_BUTTON_STYLE}>
          Draw one token (seeded)
        </button>{" "}
        <button
          type="button"
          onClick={() => setDraws([])}
          disabled={draws.length === 0}
          style={LAB_BUTTON_STYLE}
        >
          Reset draws
        </button>{" "}
        {/* The empirical tally, in instrument language (Game Designer R2
            Finding 8): the crowd gathering on the tall bar, as a count. */}
        {draws.length > 0 && modeToken !== null && (
          <span style={{ fontFamily: "ui-monospace, Menlo, monospace", fontSize: 12 }}>
            draws: {draws.length} · '{modeToken}' ×{histogram[modeToken]}
          </span>
        )}
        <p aria-live="polite" style={{ fontFamily: "ui-monospace, Menlo, monospace" }}>
          {lastDraw
            ? `Sampled: '${lastDraw.token}' (p=${lastDraw.probability.toFixed(2)}) · draw ${draws.length}, seeded — same settings + seed always reproduce this sequence`
            : "No draws yet. Sampling is an event: press Draw."}
        </p>
      </div>

      <details>
        <summary style={LAB_SUMMARY_STYLE}>Distribution table (text version of the chart)</summary>
        <table>
          <thead>
            <tr>
              <th scope="col">Token</th>
              <th scope="col">Logit</th>
              <th scope="col">Probability now</th>
              <th scope="col">Probability at T=1, no filters</th>
              <th scope="col">Cumulative</th>
              <th scope="col">Status</th>
              <th scope="col">Draws so far</th>
            </tr>
          </thead>
          <tbody>
            {distribution.map((d) => (
              <tr key={d.token}>
                <td>{d.token}</td>
                <td>{d.logit}</td>
                <td>{d.probability.toFixed(4)}</td>
                <td>{d.baseProbability.toFixed(4)}</td>
                <td>{d.cumulative.toFixed(4)}</td>
                <td>{d.filteredOut ? "Fenced off by top-k/top-p" : "In the draw"}</td>
                <td>{histogram[d.token] ?? 0}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </LabShell>
  );
}
