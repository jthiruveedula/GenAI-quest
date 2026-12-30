/**
 * Prompt-builder lab — "The Script Terraces benches" (World 2,
 * labType "prompt-builder", architecture §9).
 *
 * One component, one bench per level `mode` (see benches.ts for the
 * pure derivations every bench emits through). All benches are
 * simulated by design: curated teaching artefacts whose numbers come
 * from the level's own config, labelled with the config's
 * simulatedDataLabel by the shell — never presented as a live model.
 *
 * Predict-Then-Play, the tier banner and the honesty label live in
 * LabShell; this file owns only the benches. Interactive targets use
 * the shared 44 px styles; motion is the Settle transform or nothing
 * (merged reduced motion makes every swap instant).
 */

import { useEffect, useMemo, useState } from "react";
import { validateSchemaSubset } from "../../graders/grade";
import type { JsonSchemaSubset } from "../../graders/types";
import { SETTLE } from "../motion";
import { LAB_BUTTON_STYLE, LAB_ROW_STYLE } from "../shared/controls";
import {
  flattenPipelineState,
  orderSelection,
  parseInspectionFaults,
  toggleSelection,
} from "../shared/inspection";
import { LabShell } from "../shared/LabShell";
import type { LabProps } from "../shared/types";
import { useLabEmit } from "../shared/useLabEmit";
import { useMergedReducedMotion } from "../shared/useMergedReducedMotion";
import {
  BENCH_ROLES,
  SPEC_SUMMARY_LINES,
  VAGUE_RUNS,
  chainRunOrder,
  chainTotalTokens,
  countColumn,
  exemplarBenchState,
  experimentTotals,
  honestArithmetic,
  initialChainOrder,
  initialSpecToggles,
  parseChainBench,
  parseExemplarBench,
  parseExperimentBench,
  parseReasoningBench,
  parseRoleBench,
  parseSchemaBench,
  parseSpecBench,
  parseVoteBench,
  reasoningBenchState,
  repairRawOutput,
  roleBenchState,
  specBenchState,
  specSummaryWordCount,
  tallyPaths,
  type BenchRole,
  type RoleAssignments,
  type StepVerdict,
} from "./benches";

const WORLD2_ACCENT = "var(--accent-w2)";

const MONO = "var(--font-mono)";

function BenchNote({ children }: { children: React.ReactNode }) {
  return <p className="lab-text-p">{children}</p>;
}

function Readout({ label, value }: { label: string; value: string | number }) {
  return (
    <p className="lab-mono-line">
      {label}: <strong>{value}</strong>
    </p>
  );
}

/* ------------------------------------------------------------------ */
/* role-bench                                                          */
/* ------------------------------------------------------------------ */

function RoleBench({ lab, onStateChange }: LabProps) {
  const cfg = useMemo(() => parseRoleBench(lab.config as Record<string, unknown>), [lab]);
  const [assignments, setAssignments] = useState<RoleAssignments>(() =>
    Object.fromEntries(cfg.messages.map((m) => [m.id, null])),
  );
  const emit = useLabEmit(onStateChange);
  useEffect(() => {
    emit(roleBenchState(cfg, assignments));
  }, [emit, cfg, assignments]);

  return (
    <div>
      <BenchNote>
        Bench each piece of the scroll by the door it entered through — never by how it is worded.
        The two pasted blocks are the trap.
      </BenchNote>
      {cfg.messages.map((m) => (
        <fieldset
          key={m.id}
          className="lab-card"
        >
          <legend className="lab-cell-chip">{m.text}</legend>
          <div className="lab-chip-row">
            {BENCH_ROLES.map((role) => (
              <label key={role} style={LAB_ROW_STYLE}>
                <input
                  type="radio"
                  name={`role-${m.id}`}
                  checked={assignments[m.id] === role}
                  onChange={() => setAssignments((prev) => ({ ...prev, [m.id]: role as BenchRole }))}
                />
                {role}
              </label>
            ))}
          </div>
        </fieldset>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* exemplar-bench                                                      */
/* ------------------------------------------------------------------ */

function ExemplarBench({ lab, onStateChange }: LabProps) {
  const cfg = useMemo(() => parseExemplarBench(lab.config as Record<string, unknown>), [lab]);
  const [pinned, setPinned] = useState<string[]>([]);
  const [zeroRun, setZeroRun] = useState(false);
  const [fewRun, setFewRun] = useState(false);
  const emit = useLabEmit(onStateChange);
  useEffect(() => {
    emit(exemplarBenchState(cfg, pinned, zeroRun, fewRun));
  }, [emit, cfg, pinned, zeroRun, fewRun]);

  const allPinned = cfg.exemplars.every((e) => pinned.includes(e.label));
  const toggle = (label: string, on: boolean) =>
    setPinned((prev) => (on ? [...prev, label] : prev.filter((x) => x !== label)));

  return (
    <div>
      <BenchNote>
        The exemplar rail: pin one worked example per label — ticket, arrow, label, all in the same
        format — then run the bench again and compare the two columns.
      </BenchNote>
      {cfg.exemplars.map((e) => (
        <label
          key={e.label}
          style={{ ...LAB_ROW_STYLE, border: "1px solid var(--border)", borderRadius: "var(--radius-instrument)", padding: "4px 12px", marginBottom: 8 }}
        >
          <input
            type="checkbox"
            checked={pinned.includes(e.label)}
            onChange={(ev) => toggle(e.label, ev.target.checked)}
          />
          <span>
            “{e.ticket}” → <strong>{e.label}</strong>
          </span>
        </label>
      ))}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", margin: "12px 0" }}>
        <button type="button" className="lab-button" style={LAB_BUTTON_STYLE} onClick={() => setZeroRun(true)}>
          Run zero-shot (empty rail)
        </button>
        <button type="button" className="lab-button" style={LAB_BUTTON_STYLE} disabled={!allPinned} onClick={() => setFewRun(true)}>
          Run few-shot (rail pinned)
        </button>
      </div>
      {!allPinned && <BenchNote>The few-shot run unlocks when all three exemplars are pinned.</BenchNote>}
      {(zeroRun || fewRun) && (
        <table style={{ borderCollapse: "collapse", fontSize: "0.8125rem", width: "100%" }}>
          <caption style={{ textAlign: "left", fontFamily: MONO, fontSize: "0.75rem", padding: "4px 0" }}>
            Held-out tickets — the bench's own output table
          </caption>
          <thead>
            <tr>
              <th style={{ textAlign: "left", padding: "4px 8px 4px 0" }}>Ticket</th>
              <th className="lab-cell-left">True label</th>
              {zeroRun && <th className="lab-cell-left">Zero-shot</th>}
              {fewRun && <th style={{ textAlign: "left", padding: "4px 0 4px 8px" }}>Few-shot</th>}
            </tr>
          </thead>
          <tbody>
            {cfg.heldOut.map((t) => (
              <tr key={t.id} style={{ borderTop: "1px solid var(--border)" }}>
                <td style={{ padding: "4px 8px 4px 0" }}>{t.text}</td>
                <td className="lab-cell">{t.trueLabel}</td>
                {zeroRun && (
                  <td className="lab-cell">
                    {t.zeroShotOutput} {t.zeroShotOutput === t.trueLabel ? "✓" : "✗"}
                  </td>
                )}
                {fewRun && (
                  <td style={{ padding: "4px 0 4px 8px" }}>
                    {t.fewShotOutput} {t.fewShotOutput === t.trueLabel ? "✓" : "✗"}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {zeroRun && <Readout label="Zero-shot correct" value={`${countColumn(cfg.heldOut, "zeroShotOutput")} of ${cfg.heldOut.length}`} />}
      {fewRun && <Readout label="Few-shot correct" value={`${countColumn(cfg.heldOut, "fewShotOutput")} of ${cfg.heldOut.length}`} />}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* spec-bench                                                          */
/* ------------------------------------------------------------------ */

function SpecBench({ lab, onStateChange }: LabProps) {
  const cfg = useMemo(() => parseSpecBench(lab.config as Record<string, unknown>), [lab]);
  const [toggles, setToggles] = useState<Record<string, boolean>>(() => initialSpecToggles(cfg));
  const [ranVague, setRanVague] = useState(false);
  const emit = useLabEmit(onStateChange);
  useEffect(() => {
    emit(specBenchState(toggles));
  }, [emit, toggles]);

  const specComplete = toggles.positiveFormat && toggles.lengthCap;
  return (
    <div>
      <BenchNote>
        The article is on the bench. The vague prompt is where the bench starts — run it, watch it
        wander, then build the specification element by element.
      </BenchNote>
      <blockquote style={{ borderLeft: `3px solid ${WORLD2_ACCENT}`, margin: "0 0 12px", padding: "4px 12px", fontSize: "0.8125rem" }}>
        {cfg.article}
      </blockquote>
      <Readout label="Vague prompt" value={`“${cfg.vaguePrompt}”`} />
      <button type="button" className="lab-button" style={LAB_BUTTON_STYLE} onClick={() => setRanVague(true)}>
        Run the vague prompt twice
      </button>
      {ranVague && (
        <div aria-live="polite">
          {VAGUE_RUNS.map((run, i) => (
            <p key={i} style={{ fontSize: "0.8125rem", border: "1px dashed var(--ink-muted)", borderRadius: "var(--radius-instrument)", padding: "8px 12px" }}>
              Run {i + 1}: {run}
            </p>
          ))}
          <BenchNote>Two runs, two shapes — nothing in the prompt can be checked, so nothing can be called wrong.</BenchNote>
        </div>
      )}
      <fieldset style={{ border: "none", margin: "12px 0 0", padding: 0 }}>
        <legend style={{ fontSize: "0.8125rem", fontWeight: 600, padding: "0 0 8px" }}>The specification bench</legend>
        {cfg.specElements.map((el) => (
          <label
            key={el.key}
            style={{ ...LAB_ROW_STYLE, border: "1px solid var(--border)", borderRadius: "var(--radius-instrument)", padding: "4px 12px", marginBottom: 8 }}
          >
            <input
              type="checkbox"
              checked={toggles[el.key] ?? false}
              onChange={(ev) => setToggles((prev) => ({ ...prev, [el.key]: ev.target.checked }))}
            />
            {el.key === "negativeOnly"
              ? `Keep in the spec: ${el.label}`
              : `Add to the spec: ${el.label}`}
          </label>
        ))}
      </fieldset>
      {specComplete && (
        <div aria-live="polite" style={{ marginTop: 12 }}>
          <BenchNote>
            The spec at work — positive format and length cap set, the bench returns the same shape
            every run ({specSummaryWordCount()} words, inside the 40-word cap):
          </BenchNote>
          <ul style={{ fontSize: "0.8125rem", margin: 0, paddingLeft: 20 }}>
            {SPEC_SUMMARY_LINES.map((line) => (
              <li key={line.slice(0, 8)}>{line}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* reasoning-bench                                                     */
/* ------------------------------------------------------------------ */

const VERDICT_OPTIONS: { id: StepVerdict; label: string }[] = [
  { id: "correct", label: "Correct" },
  { id: "wrong", label: "Wrong" },
  { id: "inherited", label: "Follows from a wrong step" },
];

function ReasoningBench({ lab, onStateChange }: LabProps) {
  const cfg = useMemo(() => parseReasoningBench(lab.config as Record<string, unknown>), [lab]);
  const [verdicts, setVerdicts] = useState<Record<string, StepVerdict | null>>(() =>
    Object.fromEntries(cfg.trace.map((t) => [String(t.step), null])),
  );
  const [checked, setChecked] = useState(false);
  const [repaired, setRepaired] = useState(false);
  const emit = useLabEmit(onStateChange);
  useEffect(() => {
    emit(reasoningBenchState(cfg, verdicts, repaired));
  }, [emit, cfg, verdicts, repaired]);

  const honest = honestArithmetic(cfg);
  const allMarked = cfg.trace.every((t) => verdicts[String(t.step)] !== null);
  const auditRight = checked && cfg.trace.every((t) => verdicts[String(t.step)] === t.verdict);

  return (
    <div>
      <BenchNote>{cfg.problem}</BenchNote>
      <Readout label="Direct bench (no steps)" value={`${cfg.directAnswer.value} scrolls — ${cfg.directAnswer.note}`} />
      {cfg.trace.map((t) => (
        <fieldset
          key={t.step}
          className="lab-card"
        >
          <legend className="lab-cell-chip">
            Step {t.step}: {t.text}
          </legend>
          <div className="lab-chip-row">
            {VERDICT_OPTIONS.map((opt) => (
              <label key={opt.id} style={LAB_ROW_STYLE}>
                <input
                  type="radio"
                  name={`verdict-${t.step}`}
                  checked={verdicts[String(t.step)] === opt.id}
                  onChange={() => setVerdicts((prev) => ({ ...prev, [String(t.step)]: opt.id }))}
                />
                {opt.label}
              </label>
            ))}
          </div>
          {checked && (
            <p style={{ fontSize: "0.8125rem", margin: "8px 0 0" }} aria-live="polite">
              {verdicts[String(t.step)] === t.verdict
                ? `✓ Your audit agrees with the bench.${t.note ? ` ${t.note}` : ""}`
                : `✗ The bench marks this step “${t.verdict}”.${t.note ? ` ${t.note}` : ""}`}
            </p>
          )}
        </fieldset>
      ))}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <button type="button" className="lab-button" style={LAB_BUTTON_STYLE} disabled={!allMarked} onClick={() => setChecked(true)}>
          Check the audit
        </button>
        <button type="button" className="lab-button" style={LAB_BUTTON_STYLE} disabled={!auditRight} onClick={() => setRepaired(true)}>
          Repair the broken step
        </button>
      </div>
      {repaired && honest && (
        <div aria-live="polite" style={{ marginTop: 12, fontSize: "0.8125rem" }}>
          <p style={{ margin: "4px 0" }}>Repaired trace:</p>
          <ol style={{ margin: 0, paddingLeft: 20 }}>
            <li>Start: {honest.start} scrolls.</li>
            <li>
              Remove 3 full crates: 3 × 24 = {honest.removedScrolls} scrolls removed; {honest.start} −{" "}
              {honest.removedScrolls} = {honest.afterRemoval} scrolls.
            </li>
            <li>
              Add the loose scrolls: {honest.afterRemoval} + 15 = <strong>{honest.total} scrolls</strong>.
            </li>
          </ol>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* vote-bench                                                          */
/* ------------------------------------------------------------------ */

function VoteBench({ lab, onStateChange }: LabProps) {
  const cfg = useMemo(() => parseVoteBench(lab.config as Record<string, unknown>), [lab]);
  const [sampled, setSampled] = useState(false);
  const tally = useMemo(() => tallyPaths(cfg.paths), [cfg.paths]);
  const emit = useLabEmit(onStateChange);
  useEffect(() => {
    emit(
      sampled
        ? { tallies: tally.tallies, majorityAnswer: tally.majorityAnswer, majorityCount: tally.majorityCount }
        : { tallies: {}, majorityAnswer: null, majorityCount: 0 },
    );
  }, [emit, sampled, tally]);

  return (
    <div>
      <BenchNote>{cfg.problem}</BenchNote>
      <button type="button" className="lab-button" style={LAB_BUTTON_STYLE} onClick={() => setSampled(true)}>
        Sample the 5 paths
      </button>
      {sampled && (
        <div aria-live="polite">
          {cfg.paths.map((p) => (
            <p key={p.id} style={{ fontSize: "0.8125rem", border: "1px solid var(--border)", borderRadius: "var(--radius-instrument)", padding: "8px 12px" }}>
              {p.text} <strong>→ {p.answer} coins</strong>
              {p.verdict ? ` (${p.verdict})` : ""}
            </p>
          ))}
          <p style={{ fontSize: "0.8125rem" }}>The vote — reasoning discarded, final answers only:</p>
          {Object.entries(tally.tallies).map(([answer, count]) => (
            <Readout key={answer} label={`${answer} coins`} value={`${count} of ${cfg.paths.length} paths`} />
          ))}
          <Readout label="Majority answer" value={`${tally.majorityAnswer} coins (${tally.majorityCount} paths)`} />
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* schema-bench                                                        */
/* ------------------------------------------------------------------ */

function SchemaBench({ lab, onStateChange }: LabProps) {
  const cfg = useMemo(() => parseSchemaBench(lab.config as Record<string, unknown>), [lab]);
  const [validated, setValidated] = useState(false);
  const [repaired, setRepaired] = useState(false);
  const current = repaired && cfg.rawOutput ? repairRawOutput(cfg.rawOutput) : cfg.rawOutput;
  const errors = useMemo(() => {
    if (!validated || !current || !cfg.schema) return [];
    return validateSchemaSubset(current, cfg.schema as JsonSchemaSubset);
  }, [validated, current, cfg.schema]);
  const emit = useLabEmit(onStateChange);
  useEffect(() => {
    emit({
      validated,
      valid: validated && errors.length === 0,
      failingFields: errors.map((e) => e.path),
      repaired,
      repairedOutput: repaired ? current : null,
    });
  }, [emit, validated, errors, repaired, current]);

  return (
    <div>
      <BenchNote>The order email, run through plain JSON mode. The output parses — validate it anyway.</BenchNote>
      <blockquote style={{ borderLeft: `3px solid ${WORLD2_ACCENT}`, margin: "0 0 12px", padding: "4px 12px", fontSize: "0.8125rem" }}>
        {cfg.email}
      </blockquote>
      <pre style={{ fontFamily: MONO, fontSize: "0.75rem", overflowX: "auto", border: "1px solid var(--border)", borderRadius: "var(--radius-instrument)", padding: 12 }}>
        {JSON.stringify(current, null, 2)}
      </pre>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <button type="button" className="lab-button" style={LAB_BUTTON_STYLE} onClick={() => setValidated(true)}>
          Run the validator
        </button>
        <button
          type="button"
          className="lab-button"
          style={LAB_BUTTON_STYLE}
          disabled={!validated || errors.length === 0}
          onClick={() => setRepaired(true)}
        >
          Repair: emit total as a number
        </button>
      </div>
      {validated && (
        <div aria-live="polite" style={{ marginTop: 8 }}>
          {errors.length === 0 ? (
            <p style={{ fontSize: "0.8125rem" }}>
              ✓ Validation passes — every required field present, every type as schemed.{" "}
              {cfg.validationReport.note && repaired ? "The stringly total is now the number 55." : ""}
            </p>
          ) : (
            <>
              <p style={{ fontSize: "0.8125rem" }}>✗ Validation fails — the output parsed, and is still wrong:</p>
              <ul style={{ fontSize: "0.8125rem", margin: 0, paddingLeft: 20 }}>
                {errors.map((e) => (
                  <li key={e.path}>
                    {e.path}: {e.message}
                  </li>
                ))}
              </ul>
              <BenchNote>
                Bench ledger: {cfg.validationReport.fieldsChecked} fields checked,{" "}
                {cfg.validationReport.fieldsFailed} failed. {cfg.validationReport.note} The loop:
                schema → validate → repair or retry.
              </BenchNote>
            </>
          )}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* chain-bench                                                         */
/* ------------------------------------------------------------------ */

function ChainBench({ lab, onStateChange }: LabProps) {
  const cfg = useMemo(() => parseChainBench(lab.config as Record<string, unknown>), [lab]);
  const [order, setOrder] = useState<string[]>(() => initialChainOrder(cfg, lab.title));
  const [ran, setRan] = useState(false);
  const reducedMotion = useMergedReducedMotion();
  const runOrder = chainRunOrder(cfg);
  const inOrder = order.every((id, i) => id === runOrder[i]) && order.length === runOrder.length;
  const emit = useLabEmit(onStateChange);
  useEffect(() => {
    emit({ order: [...order], totalTokens: chainTotalTokens(cfg), orderMatchesRun: inOrder, chainRun: ran });
  }, [emit, cfg, order, inOrder, ran]);

  const move = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= order.length) return;
    const next = [...order];
    [next[idx], next[target]] = [next[target], next[idx]];
    setOrder(next);
    setRan(false);
  };
  const byId = new Map(cfg.steps.map((s) => [s.id, s]));

  return (
    <div>
      <BenchNote>
        The mega-prompt does everything in one breath ({cfg.megaPromptTokens} tokens, one tangled
        failure). Cut it at its joints: lay the four steps in running order — each step may only eat
        what an earlier step cooked.
      </BenchNote>
      <ol className="lab-bare-list">
        {order.map((id, i) => {
          const s = byId.get(id);
          if (!s) return null;
          return (
            <li
              key={id}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                border: "1px solid var(--border)",
                borderRadius: "var(--radius-instrument)",
                padding: "8px 12px",
                marginBottom: 8,
                transition: reducedMotion ? undefined : SETTLE.transition,
              }}
            >
              <span className="lab-mono">{i + 1}.</span>
              <span style={{ flex: 1, fontSize: "0.8125rem" }}>
                <strong>{s.label}</strong> — eats {s.consumes}; produces {s.produces} ({s.tokens} tokens)
              </span>
              <button type="button" className="lab-button" style={LAB_BUTTON_STYLE} disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Move ${s.label} earlier`}>
                ↑ Up
              </button>
              <button
                type="button"
                className="lab-button"
                style={LAB_BUTTON_STYLE}
                disabled={i === order.length - 1}
                onClick={() => move(i, 1)}
                aria-label={`Move ${s.label} later`}
              >
                ↓ Down
              </button>
            </li>
          );
        })}
      </ol>
      <button type="button" className="lab-button" style={LAB_BUTTON_STYLE} onClick={() => setRan(true)}>
        Run the chain
      </button>
      {ran && (
        <div aria-live="polite" style={{ marginTop: 8 }}>
          {inOrder ? (
            <>
              <p style={{ fontSize: "0.8125rem" }}>
                ✓ The chain runs: fields → urgency label → reply draft → verdict, each artefact handed
                to the next step.
              </p>
              <Readout label="Chain total" value={`${chainTotalTokens(cfg)} tokens across ${cfg.steps.length} calls`} />
              <Readout label="Mega-prompt" value={`${cfg.megaPromptTokens} tokens in 1 call — cheaper per run, undebuggable per failure`} />
            </>
          ) : (
            <p style={{ fontSize: "0.8125rem" }}>
              ✗ The chain stalls: a step is asked to eat something no earlier step produced. Check each
              card's “eats” against the “produces” above it.
            </p>
          )}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* experiment-bench                                                    */
/* ------------------------------------------------------------------ */

function ExperimentBench({ lab, onStateChange }: LabProps) {
  const cfg = useMemo(() => parseExperimentBench(lab.config as Record<string, unknown>), [lab]);
  const [changeLogOpen, setChangeLogOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const totals = useMemo(() => experimentTotals(cfg.runs), [cfg.runs]);
  const emit = useLabEmit(onStateChange);
  useEffect(() => {
    emit({
      failuresByRun: totals.failuresByRun,
      totalFailures: totals.totalFailures,
      changeLogOpened: changeLogOpen,
      failureDrawerOpened: drawerOpen,
    });
  }, [emit, totals, changeLogOpen, drawerOpen]);

  return (
    <div>
      <BenchNote>
        One frozen set of {cfg.testSetSize} tickets ({cfg.frozen ? "frozen before tuning" : "not frozen"}),
        two prompts. Read the scoreboard — then interrogate it.
      </BenchNote>
      <table style={{ borderCollapse: "collapse", fontSize: "0.8125rem", width: "100%" }}>
        <thead>
          <tr>
            <th style={{ textAlign: "left", padding: "4px 8px 4px 0" }}>Run</th>
            <th className="lab-cell-left">Passes</th>
            <th style={{ textAlign: "left", padding: "4px 0 4px 8px" }}>Failures</th>
          </tr>
        </thead>
        <tbody>
          {cfg.runs.map((r) => (
            <tr key={r.id} style={{ borderTop: "1px solid var(--border)" }}>
              <td style={{ padding: "4px 8px 4px 0" }}>{r.label}</td>
              <td className="lab-cell">
                {r.passes} of {r.totalCases}
              </td>
              <td style={{ padding: "4px 0 4px 8px" }}>{r.failures}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", margin: "12px 0" }}>
        <button type="button" className="lab-button" style={LAB_BUTTON_STYLE} onClick={() => setChangeLogOpen((v) => !v)}>
          {changeLogOpen ? "Close" : "Open"} B's change log
        </button>
        <button type="button" className="lab-button" style={LAB_BUTTON_STYLE} onClick={() => setDrawerOpen((v) => !v)}>
          {drawerOpen ? "Close" : "Open"} the failure drawer
        </button>
      </div>
      {changeLogOpen && (
        <div aria-live="polite">
          {cfg.runs.map((r) => (
            <Readout key={r.id} label={r.label} value={r.changesVsBaseline} />
          ))}
          <BenchNote>
            B changed two variables at once — its edge cannot be attributed to either one. An
            experiment changes one variable, or it has nothing.
          </BenchNote>
        </div>
      )}
      {drawerOpen && (
        <div aria-live="polite">
          <BenchNote>
            The failures are where the next repair lives: A's {cfg.runs[0]?.failures} lost cases and B's{" "}
            {cfg.runs[1]?.failures} lost cases sit in this drawer, counted — not quoted from memory.
          </BenchNote>
          <Readout label="Failures across both runs" value={String(totals.totalFailures)} />
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* extractor-inspection (boss mode)                                    */
/* ------------------------------------------------------------------ */

function ExtractorInspection({ lab, onStateChange }: LabProps) {
  const config = useMemo(() => lab.config as Record<string, unknown>, [lab]);
  const faults = useMemo(() => parseInspectionFaults(config), [config]);
  const sections = useMemo(() => flattenPipelineState(config), [config]);
  const [selected, setSelected] = useState<string[]>([]);
  const emit = useLabEmit(onStateChange);
  useEffect(() => {
    emit(orderSelection(faults, selected));
  }, [emit, faults, selected]);

  return (
    <div>
      <BenchNote>
        Inspect the pipeline state, then select every fault you can stand behind — a false selection
        fails the report.
      </BenchNote>
      {sections.map((section) => (
        <div key={section.key} style={{ marginBottom: 12 }}>
          <h4 style={{ margin: "0 0 4px", fontSize: "0.8125rem" }}>{section.title}</h4>
          {section.rows.map((row) => (
            <Readout key={row.key} label={row.key} value={row.value} />
          ))}
        </div>
      ))}
      <fieldset className="lab-bare-fieldset">
        <legend style={{ fontSize: "0.8125rem", fontWeight: 600, padding: "0 0 8px" }}>Fault report</legend>
        {faults.map((f) => (
          <label
            key={f.id}
            style={{ ...LAB_ROW_STYLE, border: "1px solid var(--border)", borderRadius: "var(--radius-instrument)", padding: "4px 12px", marginBottom: 8 }}
          >
            <input
              type="checkbox"
              checked={selected.includes(f.id)}
              onChange={(ev) => setSelected((prev) => toggleSelection(prev, f.id, ev.target.checked))}
            />
            {f.label}
          </label>
        ))}
      </fieldset>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* The lab                                                             */
/* ------------------------------------------------------------------ */

export default function PromptBuilderLab(props: LabProps) {
  const { lab } = props;
  const mode = typeof lab.config.mode === "string" ? lab.config.mode : "";
  let bench: React.ReactNode;
  switch (mode) {
    case "role-bench":
      bench = <RoleBench {...props} />;
      break;
    case "exemplar-bench":
      bench = <ExemplarBench {...props} />;
      break;
    case "spec-bench":
      bench = <SpecBench {...props} />;
      break;
    case "reasoning-bench":
      bench = <ReasoningBench {...props} />;
      break;
    case "vote-bench":
      bench = <VoteBench {...props} />;
      break;
    case "schema-bench":
      bench = <SchemaBench {...props} />;
      break;
    case "chain-bench":
      bench = <ChainBench {...props} />;
      break;
    case "experiment-bench":
      bench = <ExperimentBench {...props} />;
      break;
    case "extractor-inspection":
      bench = <ExtractorInspection {...props} />;
      break;
    default:
      bench = (
        <BenchNote>
          This prompt bench (“{mode || "unconfigured"}”) has no instrument built for it yet. The
          lesson above is complete; the bench arrives in a later update.
        </BenchNote>
      );
  }
  return (
    <LabShell lab={lab} hasRealPath={false} accent={WORLD2_ACCENT}>
      {bench}
    </LabShell>
  );
}
