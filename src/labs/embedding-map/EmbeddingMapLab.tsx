/**
 * Embedding-map lab — "The Star Plotter" (World 3, labType
 * "embedding-map", architecture §9).
 *
 * word-pins: the level config's own precomputed toy vectors, plotted
 * on a 2-D chart; every cosine shown is computed live from the
 * vectors (embeddingMath.ts) — the config's declared readouts are
 * displayed as the bench's expectation and checked by contract tests,
 * never trusted as the source of the number.
 *
 * siamese-pairs: a deterministic training stepper over toy sentence
 * pins plus the SBERT ledger, whose pair counts are computed by the
 * same n(n−1)/2 the challenge grades.
 *
 * Simulated by design (Tier C), labelled by the shell. The chart is
 * decoration for sighted learners; every value it shows also exists
 * as text in the readout table beside it.
 */

import { useEffect, useMemo, useState } from "react";
import { LAB_BUTTON_STYLE, LAB_ROW_STYLE } from "../shared/controls";
import { LabShell } from "../shared/LabShell";
import type { LabProps } from "../shared/types";
import { useLabEmit } from "../shared/useLabEmit";
import {
  SIAMESE_STEPS,
  SIAMESE_TEXTS,
  cosine,
  norm,
  pairCount,
  parseBenchmark,
  parseWordPins,
  scaleVec,
  siameseCosines,
  type Vec2,
} from "./embeddingMath";

const WORLD3_ACCENT = "#0A6653"; // World 3 — Teal (design-system §4.2)
const MONO = "ui-monospace, SFMono-Regular, Menlo, monospace";

function fmt(n: number): string {
  return n.toFixed(2);
}

function PinChart({
  query,
  pins,
  selectedLabel,
  stretchedLabel,
}: {
  query: Vec2;
  pins: { label: string; vector: Vec2 }[];
  selectedLabel: string | null;
  stretchedLabel: string | null;
}) {
  // Plot range: vectors run to ±8; the chart spans ±10 with y flipped.
  const px = (v: Vec2): [number, number] => [100 + v[0] * 9, 100 - v[1] * 9];
  const [qx, qy] = px(query);
  return (
    <svg viewBox="0 0 200 200" width="260" height="260" aria-hidden="true" focusable="false" style={{ maxWidth: "100%", height: "auto" }}>
      <line x1="10" y1="100" x2="190" y2="100" stroke="currentColor" strokeWidth="0.75" />
      <line x1="100" y1="10" x2="100" y2="190" stroke="currentColor" strokeWidth="0.75" />
      <line x1="100" y1="100" x2={qx} y2={qy} stroke={WORLD3_ACCENT} strokeWidth="2" />
      <circle cx={qx} cy={qy} r="5" fill={WORLD3_ACCENT} />
      <text x={qx + 7} y={qy - 7} fontSize="8" fill="currentColor">
        question [{query[0]}, {query[1]}]
      </text>
      {pins.map((p) => {
        const v = stretchedLabel === p.label ? scaleVec(p.vector, 2) : p.vector;
        const [x, y] = px(v);
        const selected = selectedLabel === p.label;
        return (
          <g key={p.label}>
            <line x1="100" y1="100" x2={x} y2={y} stroke="currentColor" strokeWidth={selected ? 1.75 : 0.75} strokeDasharray="3 2" />
            <circle cx={x} cy={y} r={selected ? 5.5 : 4} fill={selected ? WORLD3_ACCENT : "none"} stroke="currentColor" strokeWidth="1.5" />
            <text x={x + 6} y={y + 3} fontSize="8" fill="currentColor">
              {p.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

function WordPins({ lab, onStateChange }: LabProps) {
  const cfg = useMemo(() => parseWordPins(lab.config as Record<string, unknown>), [lab]);
  const [selected, setSelected] = useState<string | null>(null);
  const [stretched, setStretched] = useState<string | null>(null);
  const emit = useLabEmit(onStateChange);

  const rows = useMemo(
    () =>
      cfg.pins.map((p) => {
        const v = stretched === p.label ? scaleVec(p.vector, 2) : p.vector;
        return { label: p.label, vector: v, baseVector: p.vector, cosine: cosine(cfg.queryVector, v), declared: p.declaredCosine };
      }),
    [cfg, stretched],
  );
  const selectedRow = rows.find((r) => r.label === selected) ?? null;

  useEffect(() => {
    emit({
      selectedPin: selected,
      cosineToQuery: selectedRow ? selectedRow.cosine : null,
      stretchedPin: stretched,
      pins: rows.map((r) => ({ label: r.label, vector: [...r.vector], cosineToQuery: r.cosine })),
    });
  }, [emit, selected, selectedRow, stretched, rows]);

  return (
    <div>
      <p style={{ fontSize: 13, margin: "0 0 10px" }}>
        Four harbour words are pinned as toy 2-D vectors; {cfg.queryLabel} is the vector [
        {cfg.queryVector[0]}, {cfg.queryVector[1]}]. Select a pin to read its cosine off the bench —
        computed from the vectors, not copied — then stretch it and watch what does not change.
      </p>
      <PinChart query={cfg.queryVector} pins={cfg.pins} selectedLabel={selected} stretchedLabel={stretched} />
      <div role="table" aria-label="Pin readouts (text version of the chart)" style={{ fontSize: 13 }}>
        {rows.map((r) => (
          <div
            key={r.label}
            role="row"
            style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", padding: "4px 0", borderTop: "1px solid var(--border, #c9c9d4)" }}
          >
            <button
              type="button"
              style={LAB_BUTTON_STYLE}
              aria-pressed={selected === r.label}
              onClick={() => setSelected(r.label)}
            >
              {r.label}
            </button>
            <span style={{ fontFamily: MONO }}>
              [{r.vector[0]}, {r.vector[1]}] · |v| = {fmt(norm(r.vector))} · cos = {fmt(r.cosine)}
              {r.declared !== null ? ` (bench card says ${fmt(r.declared)})` : ""}
            </span>
          </div>
        ))}
      </div>
      <label style={{ ...LAB_ROW_STYLE, marginTop: 8 }}>
        <input
          type="checkbox"
          disabled={selected === null}
          checked={selected !== null && stretched === selected}
          onChange={(ev) => setStretched(ev.target.checked && selected ? selected : null)}
        />
        Stretch the selected pin to twice its length
      </label>
      {selectedRow && (
        <p aria-live="polite" style={{ fontSize: 13 }}>
          {selectedRow.label}: cosine to the question is <strong>{fmt(selectedRow.cosine)}</strong>
          {stretched === selectedRow.label
            ? " — the pin moved twice as far from the harbour and the cosine did not move at all. Length is divided out; direction is all the measure reads."
            : "."}
        </p>
      )}
    </div>
  );
}

function SiamesePairs({ lab, onStateChange }: LabProps) {
  const benchmark = useMemo(() => parseBenchmark(lab.config as Record<string, unknown>), [lab]);
  const [step, setStep] = useState(0);
  const cosines = useMemo(() => siameseCosines(step), [step]);
  const emit = useLabEmit(onStateChange);
  useEffect(() => {
    emit({
      trainingSteps: step,
      paraphraseCosine: cosines.paraphrase,
      unrelatedCosine: cosines.unrelated,
      benchmarkPairs: benchmark ? pairCount(benchmark.sentences) : null,
    });
  }, [emit, step, cosines, benchmark]);

  return (
    <div>
      <p style={{ fontSize: 13, margin: "0 0 10px" }}>
        Two sentences sit on twin benches with the anchor — “{SIAMESE_TEXTS.anchor}” Train the pair:
        the paraphrase (“{SIAMESE_TEXTS.paraphrase}”) is pulled toward the anchor; the unrelated
        sentence (“{SIAMESE_TEXTS.unrelated}”) is pushed away.
      </p>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 10 }}>
        <button type="button" style={LAB_BUTTON_STYLE} disabled={step >= SIAMESE_STEPS} onClick={() => setStep((s) => Math.min(SIAMESE_STEPS, s + 1))}>
          Run a training step ({step} of {SIAMESE_STEPS})
        </button>
        <button type="button" style={LAB_BUTTON_STYLE} disabled={step === 0} onClick={() => setStep(0)}>
          Reset the twins
        </button>
      </div>
      <p style={{ fontFamily: MONO, fontSize: 13, margin: "4px 0" }} aria-live="polite">
        paraphrase pair cosine: <strong>{fmt(cosines.paraphrase)}</strong> · unrelated pair cosine:{" "}
        <strong>{fmt(cosines.unrelated)}</strong>
      </p>
      {benchmark && (
        <div style={{ marginTop: 12 }}>
          <h4 style={{ margin: "0 0 6px", fontSize: 13 }}>The ledger — why embed once wins</h4>
          <p style={{ fontSize: 13, margin: "4px 0" }}>
            Cross-encoder over {benchmark.sentences.toLocaleString()} sentences: every unordered pair
            scored jointly = {benchmark.sentences.toLocaleString()} × {benchmark.sentences - 1 > 0 ? (benchmark.sentences - 1).toLocaleString() : ""} ÷ 2 ={" "}
            <strong>{pairCount(benchmark.sentences).toLocaleString()} pair-scorings</strong>
            {benchmark.crossEncoderHours !== null ? ` — about ${benchmark.crossEncoderHours} hours in the SBERT paper's benchmark.` : "."}
          </p>
          <p style={{ fontSize: 13, margin: "4px 0" }}>
            SBERT: {benchmark.sbertEncodings?.toLocaleString()} independent encodings, then cheap cosine
            comparisons{benchmark.sbertSeconds !== null ? ` — about ${benchmark.sbertSeconds} seconds in the same benchmark.` : "."}{" "}
            Pay once per sentence; compare almost free, forever.
          </p>
        </div>
      )}
    </div>
  );
}

export default function EmbeddingMapLab(props: LabProps) {
  const { lab } = props;
  const mode = typeof lab.config.mode === "string" ? lab.config.mode : "";
  return (
    <LabShell lab={lab} hasRealPath={false} accent={WORLD3_ACCENT}>
      {mode === "word-pins" ? (
        <WordPins {...props} />
      ) : mode === "siamese-pairs" ? (
        <SiamesePairs {...props} />
      ) : (
        <p style={{ fontSize: 13 }}>
          This embedding bench (“{mode || "unconfigured"}”) has no instrument built for it yet. The
          lesson above is complete; the bench arrives in a later update.
        </p>
      )}
    </LabShell>
  );
}
