/**
 * Attention-heatmap lab — "The Deep Latent instruments" (World 6,
 * labType "attention-heatmap", architecture §9).
 *
 * Two benches (see attention.ts for the pure core). The KV ledger's
 * figures are exact arithmetic over the config's stated shape; the
 * attention map is illustrative — a deterministic local-window
 * weighting, labelled as such by the shell's simulatedDataLabel,
 * never presented as a live model's attention.
 *
 * Predict-Then-Play, the tier banner and the honesty label live in
 * LabShell; this file owns only the benches. Interactive targets use
 * the shared 44 px styles; bars morph with the Settle transform
 * (scaleX only — layout properties are never animated), and the
 * merged reduced-motion setting stills them entirely.
 */

import { useEffect, useMemo, useState } from "react";
import { SETTLE } from "../motion";
import { LAB_ROW_STYLE } from "../shared/controls";
import { LabShell } from "../shared/LabShell";
import type { LabProps } from "../shared/types";
import { useLabEmit } from "../shared/useLabEmit";
import { useMergedReducedMotion } from "../shared/useMergedReducedMotion";
import {
  attentionWeights,
  kvBytesPerToken,
  normalisedWeights,
  parseCandidates,
  parseFocusToken,
  parseKvBenchmark,
  parseSentence,
} from "./attention";

const WORLD6_ACCENT = "#9c1568"; // World 6 — Magenta-plum (design-system §4.2)
const MONO = "ui-monospace, SFMono-Regular, Menlo, monospace";

function BenchNote({ children }: { children: React.ReactNode }) {
  return <p style={{ fontSize: 13, margin: "0 0 10px" }}>{children}</p>;
}

function Readout({ label, value }: { label: string; value: string | number }) {
  return (
    <p style={{ fontFamily: MONO, fontSize: 13, margin: "4px 0" }}>
      {label}: <strong>{value}</strong>
    </p>
  );
}

function WeightBar({
  label,
  weight,
  reducedMotion,
}: {
  label: string;
  weight: number;
  reducedMotion: boolean;
}) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8, margin: "3px 0", fontSize: 13 }}>
      <span style={{ minWidth: 130, fontFamily: MONO, fontSize: 12.5 }}>{label}</span>
      <span
        aria-hidden="true"
        style={{
          display: "inline-block",
          height: 12,
          width: 180,
          background: "var(--surface-muted, #eceaf2)",
          position: "relative",
        }}
      >
        <span
          style={{
            position: "absolute",
            inset: 0,
            background: WORLD6_ACCENT,
            transformOrigin: "left",
            transform: `scaleX(${Math.max(0.01, weight)})`,
            transition: reducedMotion ? "none" : SETTLE.transition,
          }}
        />
      </span>
      <span style={{ fontFamily: MONO, fontSize: 12.5 }}>{weight.toFixed(2)}</span>
    </div>
  );
}

const SCHEME_LABELS: Record<string, string> = {
  "mha": "MHA — every query head keeps its own KV head",
  "gqa-8": "GQA-8 — query heads share 8 KV heads",
  "mqa": "MQA — all query heads share one KV head",
};

/* ------------------------------------------------------------------ */
/* kv-ledger                                                           */
/* ------------------------------------------------------------------ */

function KvLedger({ lab, onStateChange }: LabProps) {
  const cfg = lab.config as Record<string, unknown>;
  const bench = useMemo(() => parseKvBenchmark(cfg), [cfg]);
  const tokens = useMemo(() => parseSentence(cfg), [cfg]);
  const focusToken = parseFocusToken(cfg);
  const initialFocus = Math.max(0, tokens.findIndex((t) => t.toLowerCase() === focusToken.toLowerCase()));
  const [focusIdx, setFocusIdx] = useState(initialFocus);
  const [scheme, setScheme] = useState<string>("gqa-8");
  const reducedMotion = useMergedReducedMotion();
  const emit = useLabEmit(onStateChange);
  const weights = useMemo(() => attentionWeights(tokens, focusIdx), [tokens, focusIdx]);
  const bytes = bench ? kvBytesPerToken(bench, scheme) : null;
  useEffect(() => {
    emit({ scheme, kvBytesPerToken: bytes, focusToken: tokens[focusIdx] ?? focusToken });
  }, [emit, scheme, bytes, tokens, focusIdx, focusToken]);
  return (
    <div>
      <BenchNote>
        Read the map for the survey sentence, then bill the cache. The cache charges per token:
        keys and values, for every layer, for every KV head the scheme keeps.
      </BenchNote>
      <div role="group" aria-label="Survey sentence — choose the focus token" style={{ marginBottom: 10 }}>
        {tokens.map((tok, i) => (
          <button
            key={`${tok}-${i}`}
            type="button"
            aria-pressed={i === focusIdx}
            onClick={() => setFocusIdx(i)}
            style={{
              minHeight: 44,
              padding: "0.4rem 0.6rem",
              margin: "0 4px 4px 0",
              font: "inherit",
              cursor: "pointer",
              border: i === focusIdx ? `2px solid ${WORLD6_ACCENT}` : "1px solid var(--border, #c9c9d4)",
              borderRadius: 4,
              background: "var(--surface, #fff)",
            }}
          >
            {tok}
          </button>
        ))}
      </div>
      <p style={{ fontFamily: MONO, fontSize: 12, margin: "0 0 4px" }}>
        Attention from “{tokens[focusIdx]}” (illustrative map)
      </p>
      {tokens.map((tok, i) => (
        <WeightBar key={`${tok}-${i}`} label={tok} weight={weights[i] ?? 0} reducedMotion={reducedMotion} />
      ))}
      {bench && (
        <>
          <fieldset
            style={{ border: "1px solid var(--border, #c9c9d4)", borderRadius: 4, margin: "10px 0", padding: "8px 12px" }}
          >
            <legend style={{ fontSize: 13, padding: "0 4px" }}>The head-sharing scheme</legend>
            {Object.keys(bench.kvHeadsByMode).map((mode) => (
              <label key={mode} style={LAB_ROW_STYLE}>
                <input type="radio" name="kv-scheme" checked={scheme === mode} onChange={() => setScheme(mode)} />
                {SCHEME_LABELS[mode] ?? mode}
              </label>
            ))}
          </fieldset>
          <Readout
            label={`2 × ${bench.layers} layers × ${bench.kvHeadsByMode[scheme]} KV heads × ${bench.headDim} × ${bench.bytesPerElement} B`}
            value={bytes !== null ? `${bytes.toLocaleString("en-US")} bytes per token` : "—"}
          />
        </>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* two-windows                                                         */
/* ------------------------------------------------------------------ */

function TwoWindows({ lab, onStateChange }: LabProps) {
  const cfg = lab.config as Record<string, unknown>;
  const tokens = useMemo(() => parseSentence(cfg), [cfg]);
  const candidates = useMemo(() => parseCandidates(cfg), [cfg]);
  const focusToken = parseFocusToken(cfg);
  const weights = useMemo(() => normalisedWeights(candidates), [candidates]);
  const reducedMotion = useMergedReducedMotion();
  const [imageBecomes, setImageBecomes] = useState<string | null>("a-text-caption");
  const [alignmentLearnedBy, setAlignmentLearnedBy] = useState<string | null>("hand-labelling");
  const [zeroShotMeans, setZeroShotMeans] = useState<string | null>("no-training-at-all");
  const emit = useLabEmit(onStateChange);
  useEffect(() => {
    emit({
      imageBecomes: imageBecomes ?? "",
      alignmentLearnedBy: alignmentLearnedBy ?? "",
      zeroShotMeans: zeroShotMeans ?? "",
    });
  }, [emit, imageBecomes, alignmentLearnedBy, zeroShotMeans]);
  const enumGroup = (
    legend: string,
    name: string,
    options: readonly string[],
    value: string | null,
    set: (v: string) => void,
  ) => (
    <fieldset
      style={{ border: "1px solid var(--border, #c9c9d4)", borderRadius: 4, margin: "0 0 10px", padding: "8px 12px" }}
    >
      <legend style={{ fontSize: 13, padding: "0 4px" }}>{legend}</legend>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "4px 16px" }}>
        {options.map((opt) => (
          <label key={opt} style={LAB_ROW_STYLE}>
            <input type="radio" name={name} checked={value === opt} onChange={() => set(opt)} />
            {opt}
          </label>
        ))}
      </div>
    </fieldset>
  );
  return (
    <div>
      <BenchNote>
        One window holds the caption — “{tokens.join(" ")}” — the other holds the photograph, cut
        into patches. The map between them is the alignment: read it for the focus token, then set
        what the survey requires.
      </BenchNote>
      <p style={{ fontFamily: MONO, fontSize: 12, margin: "0 0 4px" }}>
        Alignment for “{focusToken}” (fixed teaching values)
      </p>
      {candidates.map((c, i) => (
        <WeightBar key={c.token} label={c.token} weight={weights[i] ?? 0} reducedMotion={reducedMotion} />
      ))}
      {enumGroup("The image enters the model as…", "tw-image", ["patch-tokens", "a-pixel-grid", "a-text-caption"], imageBecomes, setImageBecomes)}
      {enumGroup("The alignment is learned by…", "tw-align", ["contrastive-objective", "next-token-prediction", "hand-labelling"], alignmentLearnedBy, setAlignmentLearnedBy)}
      {enumGroup("Zero-shot classification means…", "tw-zero", ["no-task-specific-training", "no-training-at-all", "no-images-in-training"], zeroShotMeans, setZeroShotMeans)}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* The lab                                                             */
/* ------------------------------------------------------------------ */

export default function AttentionHeatmapLab(props: LabProps) {
  const { lab } = props;
  const mode = typeof lab.config.mode === "string" ? lab.config.mode : "";
  let bench: React.ReactNode;
  switch (mode) {
    case "kv-ledger":
      bench = <KvLedger {...props} />;
      break;
    case "two-windows":
      bench = <TwoWindows {...props} />;
      break;
    default:
      bench = (
        <BenchNote>
          This attention bench (“{mode || "unconfigured"}”) has no instrument built for it yet.
          The lesson above is complete; the bench arrives in a later update.
        </BenchNote>
      );
  }
  return (
    <LabShell lab={lab} hasRealPath={false} accent={WORLD6_ACCENT}>
      {bench}
    </LabShell>
  );
}
