/**
 * Cost-calculator lab — "The Observatory ledgers" (World 5) and the
 * Deep Latent arithmetic benches (World 6), labType
 * "cost-calculator", architecture §9.
 *
 * One component, one bench per level `mode` (see costs.ts for the
 * pure arithmetic every bench emits through). Nothing is priced from
 * thin air: the rate card and benchmark shapes are the level config's
 * own, dated and labelled by the shell's simulatedDataLabel.
 *
 * Predict-Then-Play, the tier banner and the honesty label live in
 * LabShell; this file owns only the benches. Interactive targets use
 * the shared 44 px styles.
 */

import { useEffect, useMemo, useState } from "react";
import { LAB_INPUT_STYLE, LAB_ROW_STYLE } from "../shared/controls";
import { LabShell } from "../shared/LabShell";
import type { LabProps } from "../shared/types";
import { useLabEmit } from "../shared/useLabEmit";
import {
  costPer1kUsd,
  decodeSeconds,
  fullMatrixParams,
  loraTrainableParams,
  parseCostRuns,
  parseLatencyRuns,
  parseLoraBenchmark,
  parseReferenceModels,
  requestCostUsd,
  totalLatencySeconds,
  weightMemoryGB,
  type ReferenceModel,
} from "./costs";

const WORLD5_ACCENT = "#1d5c86"; // World 5 — Steel (design-system §4.2)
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

function ModelPicker({
  legend,
  name,
  models,
  value,
  onChange,
}: {
  legend: string;
  name: string;
  models: ReferenceModel[];
  value: string | null;
  onChange: (id: string) => void;
}) {
  return (
    <fieldset
      style={{ border: "1px solid var(--border, #c9c9d4)", borderRadius: 4, margin: "0 0 10px", padding: "8px 12px" }}
    >
      <legend style={{ fontSize: 13, padding: "0 4px" }}>{legend}</legend>
      {models.map((m) => (
        <label key={m.id} style={LAB_ROW_STYLE}>
          <input type="radio" name={name} checked={value === m.id} onChange={() => onChange(m.id)} />
          {m.label}
        </label>
      ))}
    </fieldset>
  );
}

const fmtUsd = (v: number, digits = 4) => `$${v.toFixed(digits)}`;
const fmtNum = (v: number) => v.toLocaleString("en-US");

/* ------------------------------------------------------------------ */
/* cost-ledger (w5-l5)                                                 */
/* ------------------------------------------------------------------ */

function CostLedger({ lab, onStateChange }: LabProps) {
  const cfg = lab.config as Record<string, unknown>;
  const models = useMemo(() => parseReferenceModels(cfg), [cfg]);
  const runs = useMemo(() => parseCostRuns(cfg), [cfg]);
  const [modelId, setModelId] = useState<string | null>(models[0]?.id ?? null);
  const [runIdx, setRunIdx] = useState(0);
  const [cached, setCached] = useState(0);
  const emit = useLabEmit(onStateChange);
  const model = models.find((m) => m.id === modelId) ?? models[0];
  const run = runs[runIdx];
  const perRequest = model && run ? requestCostUsd(model, run.inputTokens, run.outputTokens, cached) : 0;
  const per1k = model && run ? costPer1kUsd(model, run.inputTokens, run.outputTokens, cached) : 0;
  useEffect(() => {
    emit({ modelId: model?.id ?? null, perRequestUsd: perRequest, per1kUsd: per1k, cachedInputTokens: cached });
  }, [emit, model, perRequest, per1k, cached]);
  return (
    <div>
      <BenchNote>
        Price a request before you ship a million of them. Cached input bills at the cached rate —
        the stable prefix is the cheapest tokens you own.
      </BenchNote>
      <ModelPicker legend="The model" name="cost-model" models={models} value={model?.id ?? null} onChange={setModelId} />
      <fieldset
        style={{ border: "1px solid var(--border, #c9c9d4)", borderRadius: 4, margin: "0 0 10px", padding: "8px 12px" }}
      >
        <legend style={{ fontSize: 13, padding: "0 4px" }}>The request shape</legend>
        {runs.map((r, i) => (
          <label key={r.label} style={LAB_ROW_STYLE}>
            <input type="radio" name="cost-run" checked={runIdx === i} onChange={() => setRunIdx(i)} />
            {r.label} — {fmtNum(r.inputTokens)} in / {fmtNum(r.outputTokens)} out
          </label>
        ))}
      </fieldset>
      <label style={{ display: "block", fontSize: 13, marginBottom: 10 }}>
        Of the input, tokens served from cache:{" "}
        <input
          type="number"
          min={0}
          max={run?.inputTokens ?? 0}
          value={cached}
          onChange={(e) => setCached(Math.max(0, Number(e.target.value) || 0))}
          style={LAB_INPUT_STYLE}
        />
      </label>
      {model && (
        <Readout
          label="Rate card"
          value={`${model.label}: $${model.inputPerMillion}/1M in · $${model.cachedInputPerMillion}/1M cached · $${model.outputPerMillion}/1M out`}
        />
      )}
      <Readout label="Per request" value={fmtUsd(perRequest)} />
      <Readout label="Per 1,000 requests" value={fmtUsd(per1k, 2)} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* latency-clock (w5-l6)                                               */
/* ------------------------------------------------------------------ */

function LatencyClock({ lab, onStateChange }: LabProps) {
  const cfg = lab.config as Record<string, unknown>;
  const runs = useMemo(() => parseLatencyRuns(cfg), [cfg]);
  const [runIdx, setRunIdx] = useState(0);
  const [ttftSeparate, setTtftSeparate] = useState(false);
  const [bottleneck, setBottleneck] = useState<string | null>("prefill");
  const emit = useLabEmit(onStateChange);
  const run = runs[runIdx];
  const total = run ? totalLatencySeconds(run) : 0;
  useEffect(() => {
    emit({ ttftMeasuredSeparately: ttftSeparate, bottleneck: bottleneck ?? "", totalSeconds: total });
  }, [emit, ttftSeparate, bottleneck, total]);
  return (
    <div>
      <BenchNote>
        Two dials, two different machines: the wait for the first token is prefill; the wait for the
        rest is decode. A single "latency" number hides which one is slow.
      </BenchNote>
      <fieldset
        style={{ border: "1px solid var(--border, #c9c9d4)", borderRadius: 4, margin: "0 0 10px", padding: "8px 12px" }}
      >
        <legend style={{ fontSize: 13, padding: "0 4px" }}>The run</legend>
        {runs.map((r, i) => (
          <label key={r.label} style={LAB_ROW_STYLE}>
            <input type="radio" name="latency-run" checked={runIdx === i} onChange={() => setRunIdx(i)} />
            {r.label} — {fmtNum(r.outputTokens)} tokens at {r.decodeTokensPerSecond} tok/s, TTFT {r.ttftSeconds}s
          </label>
        ))}
      </fieldset>
      {run && (
        <>
          <Readout label="TTFT (prefill)" value={`${run.ttftSeconds.toFixed(1)} s`} />
          <Readout label={`Decode (${fmtNum(run.outputTokens)} ÷ ${run.decodeTokensPerSecond} tok/s)`} value={`${decodeSeconds(run).toFixed(1)} s`} />
          <Readout label="Total" value={`${total.toFixed(1)} s`} />
        </>
      )}
      <label
        style={{
          ...LAB_ROW_STYLE,
          border: "1px solid var(--border, #c9c9d4)",
          borderRadius: 4,
          padding: "4px 10px",
          marginBottom: 6,
        }}
      >
        <input type="checkbox" checked={ttftSeparate} onChange={(e) => setTtftSeparate(e.target.checked)} />
        Record TTFT on its own dial — measured separately from total time
      </label>
      <fieldset
        style={{ border: "1px solid var(--border, #c9c9d4)", borderRadius: 4, margin: "0 0 10px", padding: "8px 12px" }}
      >
        <legend style={{ fontSize: 13, padding: "0 4px" }}>The bottleneck on the standard run</legend>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "4px 16px" }}>
          {["decode", "prefill", "network"].map((b) => (
            <label key={b} style={LAB_ROW_STYLE}>
              <input type="radio" name="latency-bottleneck" checked={bottleneck === b} onChange={() => setBottleneck(b)} />
              {b}
            </label>
          ))}
        </div>
      </fieldset>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* lora-loom (w6-l2)                                                   */
/* ------------------------------------------------------------------ */

function LoraLoom({ lab, onStateChange }: LabProps) {
  const cfg = lab.config as Record<string, unknown>;
  const bench = useMemo(() => parseLoraBenchmark(cfg), [cfg]);
  const [d, setD] = useState(bench?.matrixD ?? 4096);
  const [k, setK] = useState(bench?.matrixK ?? 4096);
  const [rank, setRank] = useState(bench?.rank ?? 8);
  const emit = useLabEmit(onStateChange);
  const trainable = loraTrainableParams(d, k, rank);
  const full = fullMatrixParams(d, k);
  useEffect(() => {
    emit({ trainableParameters: trainable, fullParameters: full, rank });
  }, [emit, trainable, full, rank]);
  const numField = (label: string, value: number, set: (v: number) => void) => (
    <label style={{ display: "block", fontSize: 13, marginBottom: 10 }}>
      {label}{" "}
      <input
        type="number"
        min={1}
        value={value}
        onChange={(e) => set(Math.max(1, Number(e.target.value) || 1))}
        style={LAB_INPUT_STYLE}
      />
    </label>
  );
  return (
    <div>
      <BenchNote>
        The base matrix stays frozen; the adapter is two thin factors, B and A. The trainable count
        is rank × (d + k) — addition inside, multiplication outside. Move the loom to a second
        matrix size and watch the count travel.
      </BenchNote>
      {numField("Matrix rows (d)", d, setD)}
      {numField("Matrix columns (k)", k, setK)}
      {numField("Adapter rank (r)", rank, setRank)}
      <Readout label={`Trainable parameters — ${rank} × (${fmtNum(d)} + ${fmtNum(k)})`} value={fmtNum(trainable)} />
      <Readout label="Full fine-tune would train" value={fmtNum(full)} />
      <Readout
        label="The adapter trains"
        value={full > 0 ? `${(full / trainable).toFixed(0)}× fewer parameters` : "—"}
      />
      {bench?.adapterParameters !== null && bench?.adapterParameters !== undefined && (
        <Readout
          label="Benchmark card (4096×4096, r=8)"
          value={`${fmtNum(bench.adapterParameters)} of ${fmtNum(bench.fullParameters ?? 0)}`}
        />
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* compression-press (w6-l3)                                           */
/* ------------------------------------------------------------------ */

const PRESS_BITS = [16, 8, 4];

function CompressionPress({ lab, onStateChange }: LabProps) {
  const cfg = lab.config as Record<string, unknown>;
  const models = useMemo(() => parseReferenceModels(cfg), [cfg]);
  const [modelId, setModelId] = useState<string | null>(models[models.length - 1]?.id ?? null);
  const [bits, setBits] = useState(16);
  const emit = useLabEmit(onStateChange);
  const model = models.find((m) => m.id === modelId) ?? models[0];
  const gb = model?.paramsBillions != null ? weightMemoryGB(model.paramsBillions, bits) : 0;
  useEffect(() => {
    emit({ modelId: model?.id ?? null, bitsPerWeight: bits, memoryGB: gb });
  }, [emit, model, bits, gb]);
  return (
    <div>
      <BenchNote>
        Memory is parameters × bits ÷ 8 — nothing else hides in the press. Pick the card, pick the
        press, read the weight.
      </BenchNote>
      <ModelPicker legend="The model card" name="press-model" models={models} value={model?.id ?? null} onChange={setModelId} />
      <fieldset
        style={{ border: "1px solid var(--border, #c9c9d4)", borderRadius: 4, margin: "0 0 10px", padding: "8px 12px" }}
      >
        <legend style={{ fontSize: 13, padding: "0 4px" }}>The press (bits per weight)</legend>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "4px 16px" }}>
          {PRESS_BITS.map((b) => (
            <label key={b} style={LAB_ROW_STYLE}>
              <input type="radio" name="press-bits" checked={bits === b} onChange={() => setBits(b)} />
              {b === 16 ? "FP16 — 16 bits" : b === 8 ? "INT8 — 8 bits" : "INT4 / NF4 — 4 bits"}
            </label>
          ))}
        </div>
      </fieldset>
      {model?.paramsBillions != null && (
        <Readout
          label={`${model.paramsBillions}B × ${bits} bits ÷ 8`}
          value={`${gb} GB of weights`}
        />
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* tradeoff-ledger (w6-l8)                                             */
/* ------------------------------------------------------------------ */

function TradeoffLedger({ lab, onStateChange }: LabProps) {
  const cfg = lab.config as Record<string, unknown>;
  const models = useMemo(() => parseReferenceModels(cfg), [cfg]);
  const [modelId, setModelId] = useState<string | null>(models[1]?.id ?? models[0]?.id ?? null);
  const emit = useLabEmit(onStateChange);
  const model = models.find((m) => m.id === modelId) ?? models[0];
  useEffect(() => {
    emit({
      modelId: model?.id ?? null,
      totalParamsBillions: model?.totalParamsBillions ?? null,
      activeParamsBillions: model?.activeParamsBillions ?? null,
    });
  }, [emit, model]);
  return (
    <div>
      <BenchNote>
        Two columns, two different costs: total parameters are what you must store and load;
        active parameters are what each token actually spends. A dense model pays both in full —
        a mixture-of-experts does not.
      </BenchNote>
      <ModelPicker legend="The machine under survey" name="tradeoff-model" models={models} value={model?.id ?? null} onChange={setModelId} />
      {models.map((m) => (
        <Readout
          key={m.id}
          label={m.label}
          value={`${m.totalParamsBillions}B stored · ${m.activeParamsBillions}B active per token`}
        />
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* The lab                                                             */
/* ------------------------------------------------------------------ */

const WORLD6_MODES = new Set(["lora-loom", "compression-press", "tradeoff-ledger"]);

export default function CostCalculatorLab(props: LabProps) {
  const { lab } = props;
  const mode = typeof lab.config.mode === "string" ? lab.config.mode : "";
  let bench: React.ReactNode;
  switch (mode) {
    case "cost-ledger":
      bench = <CostLedger {...props} />;
      break;
    case "latency-clock":
      bench = <LatencyClock {...props} />;
      break;
    case "lora-loom":
      bench = <LoraLoom {...props} />;
      break;
    case "compression-press":
      bench = <CompressionPress {...props} />;
      break;
    case "tradeoff-ledger":
      bench = <TradeoffLedger {...props} />;
      break;
    default:
      bench = (
        <BenchNote>
          This ledger (“{mode || "unconfigured"}”) has no instrument built for it yet. The lesson
          above is complete; the bench arrives in a later update.
        </BenchNote>
      );
  }
  return (
    <LabShell lab={lab} hasRealPath={false} accent={WORLD6_MODES.has(mode) ? WORLD6_ACCENT : WORLD5_ACCENT}>
      {bench}
    </LabShell>
  );
}
