/**
 * Pipeline-debug lab — "The Failing Plant" family (labType
 * "pipeline-debug", architecture §9).
 *
 * Modes:
 * - inspection (W3 boss "pipeline-inspection", W5 boss
 *   "incident-inspection", W6 boss "design-review", and the default):
 *   the artefact rendered as a bench — every stage and metric laid
 *   out, the learner names the faults from the config's fault list.
 *   The emitted state is the ordered selection of fault ids, exactly
 *   what the bosses' set-match challenges grade (the real
 *   BossPlayerPage renders the same artefact from the same config).
 * - eval-ledger (w5-l1), trace-scope (w5-l7), fallback-ladder
 *   (w5-l8): state benches — set the machine to the surveyed state.
 * - judge-bench (w5-l2), still-and-draft (w6-l5): arithmetic benches
 *   over the config's fixed dataset (see benches.ts).
 *
 * Nothing here is simulated live: the artefacts are the configs' own
 * frozen evidence. Simulated by design (Tier C).
 */

import { useEffect, useMemo, useState } from "react";
import { LAB_ROW_STYLE } from "../shared/controls";
import { flattenPipelineState, orderSelection, parseInspectionFaults, toggleSelection } from "../shared/inspection";
import { LabShell } from "../shared/LabShell";
import type { LabProps } from "../shared/types";
import { useLabEmit } from "../shared/useLabEmit";
import {
  cohensKappa,
  expectedTokensPerPass,
  ladderState,
  ledgerState,
  parseEvalLedger,
  parseJudgeBench,
  parseLadderSteps,
  parseStillBenchmark,
  parseTraceScope,
  softmaxAtTemperature,
  traceState,
} from "./benches";

const WORLD3_ACCENT = "#0A6653"; // World 3 — Teal (design-system §4.2)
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

function ToggleRow({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (on: boolean) => void;
}) {
  return (
    <label
      style={{
        ...LAB_ROW_STYLE,
        border: "1px solid var(--border, #c9c9d4)",
        borderRadius: 4,
        padding: "4px 10px",
        marginBottom: 6,
      }}
    >
      <input type="checkbox" checked={checked} onChange={(ev) => onChange(ev.target.checked)} />
      {label}
    </label>
  );
}

/* ------------------------------------------------------------------ */
/* inspection (bosses + default)                                       */
/* ------------------------------------------------------------------ */

function InspectionBench({ lab, onStateChange }: LabProps) {
  const cfg = lab.config as Record<string, unknown>;
  const faults = useMemo(() => parseInspectionFaults(cfg), [cfg]);
  const sections = useMemo(() => flattenPipelineState(cfg), [cfg]);
  const [selected, setSelected] = useState<string[]>([]);
  const emit = useLabEmit(onStateChange);

  useEffect(() => {
    emit(orderSelection(faults, selected));
  }, [emit, faults, selected]);

  const toggle = (id: string) =>
    setSelected((prev) => toggleSelection(prev, id, !prev.includes(id)));

  return (
    <div>
      <BenchNote>
        The artefact below is the whole machine, opened for inspection — every stage's settings
        and every gauge as it stands. Trace the symptoms to their causes and name every fault you
        can prove from this evidence. Remember: a symptom is what the gauge shows; a fault is
        what is broken.
      </BenchNote>
      {sections.map((section) => (
        <section key={section.key} style={{ marginBottom: 14 }}>
          <h4 style={{ margin: "0 0 6px", fontSize: 13 }}>{section.title}</h4>
          <div style={{ fontFamily: MONO, fontSize: 12.5 }}>
            {section.rows.map((row) => (
              <p key={row.key} style={{ margin: "2px 0" }}>
                <strong>{row.key}:</strong> {row.value}
              </p>
            ))}
          </div>
        </section>
      ))}
      <fieldset style={{ border: "none", margin: 0, padding: 0 }}>
        <legend style={{ fontSize: 13, fontWeight: 600, padding: "0 0 6px" }}>Name the faults</legend>
        {faults.map((fault) => (
          <label key={fault.id} style={{ ...LAB_ROW_STYLE, display: "flex", alignItems: "flex-start", padding: "6px 0" }}>
            <input
              type="checkbox"
              checked={selected.includes(fault.id)}
              onChange={() => toggle(fault.id)}
            />
            <span>
              {fault.label}
              {fault.description ? (
                <span style={{ display: "block", fontSize: 12 }}>{fault.description}</span>
              ) : null}
              {fault.kind === "symptom-only" ? (
                <em style={{ display: "block", fontSize: 12 }}>A symptom, not a cause — the gauge, not the break.</em>
              ) : null}
            </span>
          </label>
        ))}
      </fieldset>
      <p style={{ fontSize: 13 }} aria-live="polite">
        {selected.length} fault{selected.length === 1 ? "" : "s"} named.
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* eval-ledger (w5-l1)                                                 */
/* ------------------------------------------------------------------ */

function EvalLedger({ lab, onStateChange }: LabProps) {
  const cfg = useMemo(() => parseEvalLedger(lab.config as Record<string, unknown>), [lab]);
  const [versioned, setVersioned] = useState(false);
  const [adversarial, setAdversarial] = useState(false);
  const [passBar, setPassBar] = useState(false);
  const emit = useLabEmit(onStateChange);
  useEffect(() => {
    emit(
      ledgerState({
        goldenSetVersioned: versioned,
        adversarialCasesIncluded: adversarial,
        passBarDefined: passBar,
      }),
    );
  }, [emit, versioned, adversarial, passBar]);
  return (
    <div>
      <BenchNote>
        The Ledger is the contract every later score is read against. Open the book and put it in
        order before anything runs.
      </BenchNote>
      {cfg.testSet && (
        <>
          <Readout label="Golden set" value={cfg.testSet.name} />
          <Readout label="Cases" value={cfg.testSet.cases ?? "—"} />
          <Readout label="Composition" value={cfg.testSet.composition} />
          <Readout label="Grading" value={cfg.testSet.grading} />
        </>
      )}
      <ToggleRow label="Version the golden set — a moved test makes every score a lie" checked={versioned} onChange={setVersioned} />
      <ToggleRow label="File the adversarial cases inside the set — not in someone's head" checked={adversarial} onChange={setAdversarial} />
      <ToggleRow label="Write the pass bar down before the run — not negotiated after it" checked={passBar} onChange={setPassBar} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* judge-bench (w5-l2)                                                 */
/* ------------------------------------------------------------------ */

function JudgeBench({ lab, onStateChange }: LabProps) {
  const cfg = useMemo(() => parseJudgeBench(lab.config as Record<string, unknown>), [lab]);
  const emit = useLabEmit(onStateChange);
  const kappa =
    cfg.observedAgreement !== null && cfg.chanceAgreement !== null
      ? cohensKappa(cfg.observedAgreement, cfg.chanceAgreement)
      : null;
  useEffect(() => {
    emit({
      pairs: cfg.pairs,
      observedAgreement: cfg.observedAgreement,
      chanceAgreement: cfg.chanceAgreement,
      kappa,
    });
  }, [emit, cfg, kappa]);
  return (
    <div>
      <BenchNote>
        Agreement alone flatters a judge — two coin-flippers agree half the time. Cohen's κ removes
        the agreement chance alone would produce: κ = (observed − chance) ÷ (1 − chance).
      </BenchNote>
      <Readout label="Pairs judged (both orders)" value={cfg.pairs ?? "—"} />
      <Readout label="Protocol" value={cfg.protocol} />
      <Readout label="Observed agreement" value={cfg.observedAgreement ?? "—"} />
      <Readout label="Chance agreement" value={cfg.chanceAgreement ?? "—"} />
      <Readout
        label={`κ = (${cfg.observedAgreement} − ${cfg.chanceAgreement}) ÷ (1 − ${cfg.chanceAgreement})`}
        value={kappa !== null ? kappa.toFixed(2) : "—"}
      />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* trace-scope (w5-l7)                                                 */
/* ------------------------------------------------------------------ */

function TraceScope({ lab, onStateChange }: LabProps) {
  const cfg = useMemo(() => parseTraceScope(lab.config as Record<string, unknown>), [lab]);
  const [modelVersion, setModelVersion] = useState(false);
  const [tokenCounts, setTokenCounts] = useState(false);
  const [pii, setPii] = useState(false);
  const emit = useLabEmit(onStateChange);
  useEffect(() => {
    emit(
      traceState({
        modelVersionLogged: modelVersion,
        tokenCountsLogged: tokenCounts,
        piiRedacted: pii,
      }),
    );
  }, [emit, modelVersion, tokenCounts, pii]);
  return (
    <div>
      <BenchNote>
        One trace, opened. The record shows what the call carried — and what it failed to carry.
        Complete the record the Observatory requires.
      </BenchNote>
      <Readout label="Trace" value={cfg.traceId} />
      <Readout label="Spans" value={cfg.spans.join(" → ")} />
      <Readout label="Model-call fields logged today" value={cfg.modelCallFields.join(", ")} />
      <Readout label="Missing fields" value={cfg.missingFields.join(", ")} />
      <p style={{ fontSize: 13, margin: "6px 0 10px" }}>
        Sample user text on the trace: <span style={{ fontFamily: MONO, fontSize: 12.5 }}>{cfg.sampleUserText}</span>
      </p>
      <ToggleRow label="Log the exact model version on every model call" checked={modelVersion} onChange={setModelVersion} />
      <ToggleRow label="Put token counts on the span — cost and latency both start there" checked={tokenCounts} onChange={setTokenCounts} />
      <ToggleRow label="Redact personal data at write time — a trace you cannot keep is a liability" checked={pii} onChange={setPii} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* fallback-ladder (w5-l8)                                             */
/* ------------------------------------------------------------------ */

function FallbackLadder({ lab, onStateChange }: LabProps) {
  const cfg = lab.config as Record<string, unknown>;
  const steps = useMemo(() => parseLadderSteps(cfg), [cfg]);
  const [retryIdempotent, setRetryIdempotent] = useState(false);
  const [backoff, setBackoff] = useState<string | null>("immediate");
  const [killSwitch, setKillSwitch] = useState(false);
  const emit = useLabEmit(onStateChange);
  useEffect(() => {
    emit(
      ladderState({
        retryOnlyIdempotent: retryIdempotent,
        backoff: backoff ?? "",
        killSwitchPresent: killSwitch,
      }),
    );
  }, [emit, retryIdempotent, backoff, killSwitch]);
  return (
    <div>
      <BenchNote>
        Failures are certain; the policy decides what they cost. Read the three windows, then set
        the rungs.
      </BenchNote>
      {steps.map((s) => (
        <p
          key={s.n}
          style={{ fontSize: 13, borderLeft: "3px solid var(--ink-muted, #4b4f5e)", padding: "4px 10px", margin: "0 0 8px" }}
        >
          <strong style={{ fontFamily: MONO, fontSize: 12 }}>
            {s.n} · {s.phase}
          </strong>
          <br />
          {s.text}
        </p>
      ))}
      <ToggleRow label="Retry only idempotent operations — a repeated payment is a second charge" checked={retryIdempotent} onChange={setRetryIdempotent} />
      <fieldset
        style={{ border: "1px solid var(--border, #c9c9d4)", borderRadius: 4, margin: "0 0 10px", padding: "8px 12px" }}
      >
        <legend style={{ fontSize: 13, padding: "0 4px" }}>Backoff between retries</legend>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "4px 16px" }}>
          {["immediate", "linear", "exponential"].map((b) => (
            <label key={b} style={LAB_ROW_STYLE}>
              <input type="radio" name="ladder-backoff" checked={backoff === b} onChange={() => setBackoff(b)} />
              {b === "exponential" ? "exponential (with jitter)" : b}
            </label>
          ))}
        </div>
      </fieldset>
      <ToggleRow label="Fit the kill switch above the ladder — reachable by a human, not by the model" checked={killSwitch} onChange={setKillSwitch} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* still-and-draft (w6-l5)                                             */
/* ------------------------------------------------------------------ */

function StillAndDraft({ lab, onStateChange }: LabProps) {
  const bench = useMemo(() => parseStillBenchmark(lab.config as Record<string, unknown>), [lab]);
  const emit = useLabEmit(onStateChange);
  const softened = useMemo(
    () => (bench ? softmaxAtTemperature(bench.teacherLogits, bench.temperature) : []),
    [bench],
  );
  const expected = bench ? expectedTokensPerPass(bench.draftAcceptance, bench.draftLength) : null;
  useEffect(() => {
    emit({
      softened,
      softenedFirstClass: softened[0] ?? null,
      expectedTokensPerPass: expected,
    });
  }, [emit, softened, expected]);
  if (!bench) {
    return <BenchNote>This bench's benchmark card is missing from the level config.</BenchNote>;
  }
  return (
    <div>
      <BenchNote>
        Two machines, one bench. The Still softens the teacher's logits with temperature — the
        student's target is the whole distribution, not the winning label. The Draft Table lets a
        small model guess ahead and the large one verify.
      </BenchNote>
      <Readout label="Teacher logits" value={`[${bench.teacherLogits.join(", ")}]`} />
      <Readout label="Temperature" value={bench.temperature} />
      <Readout
        label="Softened distribution"
        value={softened.map((p) => p.toFixed(4)).join(" · ")}
      />
      <Readout label="Draft acceptance α" value={bench.draftAcceptance} />
      <Readout label="Draft length γ" value={bench.draftLength} />
      <Readout
        label={`Expected tokens per pass — (1 − α^${bench.draftLength + 1}) ÷ (1 − α)`}
        value={expected !== null ? expected.toFixed(2) : "—"}
      />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* The lab                                                             */
/* ------------------------------------------------------------------ */

const WORLD5_MODES = new Set(["eval-ledger", "judge-bench", "trace-scope", "fallback-ladder", "incident-inspection"]);
const WORLD6_MODES = new Set(["still-and-draft", "design-review"]);

export default function PipelineDebugLab(props: LabProps) {
  const { lab } = props;
  const mode = typeof lab.config.mode === "string" ? lab.config.mode : "";
  let bench: React.ReactNode;
  switch (mode) {
    case "eval-ledger":
      bench = <EvalLedger {...props} />;
      break;
    case "judge-bench":
      bench = <JudgeBench {...props} />;
      break;
    case "trace-scope":
      bench = <TraceScope {...props} />;
      break;
    case "fallback-ladder":
      bench = <FallbackLadder {...props} />;
      break;
    case "still-and-draft":
      bench = <StillAndDraft {...props} />;
      break;
    default:
      bench = <InspectionBench {...props} />;
  }
  const accent = WORLD6_MODES.has(mode)
    ? WORLD6_ACCENT
    : WORLD5_MODES.has(mode)
      ? WORLD5_ACCENT
      : WORLD3_ACCENT;
  return (
    <LabShell lab={lab} hasRealPath={false} accent={accent}>
      {bench}
    </LabShell>
  );
}
