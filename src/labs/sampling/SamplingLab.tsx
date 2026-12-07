/**
 * Sampling lab — "The Roulette Wheel" (M1-T9, architecture §9.2,
 * design-system: pocket width = probability; temperature re-cuts the
 * pockets; top-p fences off the tail pockets. Motion M-13: bars morph
 * with scaleY on slider input; a draw is an EVENT — a marker sweeps the
 * cumulative-probability axis and lands; reduced motion = bars jump,
 * sampled token is highlighted + named in text).
 *
 * Simulated by design, with REAL maths: softmax / top-k / top-p over a
 * curated fixed logit vector (labelled as such — never presented as a
 * live model's logits), and seeded-RNG draws (never Math.random), so
 * every draw is reproducible and gradeable.
 *
 * Emitted state (graded by the player via the challenge grader):
 *   { temperature, topK, topP, keptTokens: string[],
 *     topToken, topProbability, draws: string[],
 *     histogram: { [token]: count } }
 * A set-match grader can check `keptTokens`-shaped submissions by the
 * player reading state.keptTokens; numeric graders can target
 * state.topProbability / histogram shares via state-predicate paths.
 */

import { useEffect, useMemo, useRef, useState } from "react";
import type { Lab } from "../../content/types";
import { LabShell } from "../shared/LabShell";
import { usePrefersReducedMotion } from "../shared/usePrefersReducedMotion";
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

const WORLD1_ACCENT = "#96460A"; // World 1 — Ember (design-system §4.2)

interface SamplingLabConfig {
  prompt: string;
  candidates: Candidate[];
  seed: string;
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

export default function SamplingLab({ lab, onStateChange, initialState }: LabProps) {
  const config = useMemo(() => parseConfig(lab), [lab]);
  const restored = (initialState ?? {}) as Partial<SamplingParams>;
  const [params, setParams] = useState<SamplingParams>({
    temperature: restored.temperature ?? DEFAULT_PARAMS.temperature,
    topK: restored.topK ?? DEFAULT_PARAMS.topK,
    topP: restored.topP ?? DEFAULT_PARAMS.topP,
  });
  const [draws, setDraws] = useState<DrawResult[]>([]);
  const reducedMotion = usePrefersReducedMotion();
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

  useEffect(() => {
    const kept = distribution.filter((d) => !d.filteredOut);
    onStateChange?.({
      temperature: params.temperature,
      topK: params.topK,
      topP: params.topP,
      keptTokens: kept.map((d) => d.token),
      topToken: kept[0]?.token ?? null,
      topProbability: kept[0]?.probability ?? 0,
      draws: draws.map((d) => d.token),
      histogram,
    });
  }, [onStateChange, distribution, params, draws, histogram]);

  const doDraw = () => {
    const seed = `${config.seed}:${params.temperature}/${params.topK}/${params.topP}:${draws.length}`;
    const result = drawToken(distribution, seed);
    if (!result) return;
    setDraws((prev) => [...prev, result]);
    // M-13: the marker sweeps the cumulative axis and lands (WAAPI).
    // Reduced motion: no sweep — the token is highlighted + named instead.
    if (!reducedMotion && markerRef.current && typeof markerRef.current.animate === "function") {
      const entry = distribution[result.index];
      const startPct = (entry.cumulative - entry.probability) * 100;
      const endPct = entry.cumulative * 100;
      markerRef.current.animate(
        [
          { left: "0%", opacity: 0.2 },
          { left: `${(startPct + endPct) / 2}%`, opacity: 1 },
          { left: `${endPct}%`, opacity: 1 },
        ],
        { duration: 240, easing: "ease-out" },
      );
    }
  };

  return (
    <LabShell lab={lab} hasRealPath={false} accent={WORLD1_ACCENT}>
      <p>
        Prompt: <strong>“{config.prompt} …”</strong>
      </p>
      <RouletteWheelSvg
        probabilities={distribution.map((d) => d.probability)}
        litIndex={lastDraw?.index ?? null}
        accent={WORLD1_ACCENT}
      />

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
            style={{ display: "block", width: "100%" }}
          />
        </label>
      </div>

      {/* Distribution bars (M-13) + cumulative marker track */}
      <div aria-hidden="true" style={{ position: "relative", marginTop: 8 }}>
        {distribution.map((d) => (
          <div key={d.token} style={{ display: "flex", alignItems: "flex-end", gap: 8, height: 26 }}>
            <span style={{ width: 76, fontFamily: "ui-monospace, Menlo, monospace", fontSize: 12 }}>
              {d.token}
            </span>
            <div
              style={{
                height: 18,
                width: `${(d.probability / maxProb) * 60}%`,
                minWidth: d.probability > 0 ? 2 : 0,
                background: d.filteredOut ? "transparent" : WORLD1_ACCENT,
                border: `1px solid ${WORLD1_ACCENT}`,
                opacity: d.filteredOut ? 0.35 : 1,
                transformOrigin: "left center",
                transition: reducedMotion ? "none" : "width 160ms ease-out",
              }}
            />
            <span style={{ fontFamily: "ui-monospace, Menlo, monospace", fontSize: 12 }}>
              {d.filteredOut ? "fenced off" : `p=${d.probability.toFixed(3)}`}
            </span>
          </div>
        ))}
        {/* cumulative-probability marker track */}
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
              left: lastDraw ? `${distribution[lastDraw.index].cumulative * 100}%` : "0%",
              width: 2,
              height: 10,
              background: "var(--danger, #b3261e)",
            }}
          />
        </div>
        <p style={{ fontSize: 12, margin: "2px 0 0" }}>
          The red marker sits on the cumulative-probability axis — a draw picks a uniform point on
          this axis and lands in whichever token’s band contains it.
        </p>
      </div>

      <div style={{ margin: "12px 0" }}>
        <button type="button" onClick={doDraw}>
          Draw one token (seeded)
        </button>{" "}
        <button
          type="button"
          onClick={() => setDraws([])}
          disabled={draws.length === 0}
        >
          Reset draws
        </button>
        <p aria-live="polite" style={{ fontFamily: "ui-monospace, Menlo, monospace" }}>
          {lastDraw
            ? `Sampled: '${lastDraw.token}' (p=${lastDraw.probability.toFixed(2)}) · draw ${draws.length}, seeded — same settings + seed always reproduce this sequence`
            : "No draws yet. Sampling is an event: press Draw."}
        </p>
      </div>

      <details>
        <summary>Distribution table (text version of the chart)</summary>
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
