/**
 * Agent-stepper lab — "The Toolworks Highlands benches" (World 4,
 * labType "agent-stepper", architecture §9), plus World 6's
 * method-bench.
 *
 * One component, one bench per level `mode` (see stepper.ts for the
 * pure builders every bench emits through). All benches are simulated
 * by design: scripted traces, a curated tool call, a charter wiring
 * board — labelled with the config's simulatedDataLabel by the shell,
 * never presented as a live agent.
 *
 * Predict-Then-Play, the tier banner and the honesty label live in
 * LabShell; this file owns only the benches. Interactive targets use
 * the shared 44 px styles.
 */

import { useEffect, useMemo, useState } from "react";
import { validateSchemaSubset } from "../../graders/grade";
import type { JsonSchemaSubset } from "../../graders/types";
import { LAB_BUTTON_STYLE, LAB_INPUT_STYLE, LAB_ROW_STYLE } from "../shared/controls";
import {
  orderSelection,
  parseInspectionFaults,
  toggleSelection,
} from "../shared/inspection";
import { LabShell } from "../shared/LabShell";
import type { LabProps } from "../shared/types";
import { useLabEmit } from "../shared/useLabEmit";
import {
  crewState,
  gatehouseState,
  handoffReliability,
  loopSequence,
  memoryState,
  parseStations,
  parseSteps,
  parseToolBench,
  parseTrace,
  reactTraceState,
  reflexionState,
  repairToolCall,
  stationState,
  type Station,
} from "./stepper";

const WORLD4_ACCENT = "#6a2fbf"; // World 4 — Violet (design-system §4.2)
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

function EnumRow({
  legend,
  name,
  options,
  value,
  onChange,
}: {
  legend: string;
  name: string;
  options: readonly string[];
  value: string | null;
  onChange: (v: string) => void;
}) {
  return (
    <fieldset
      style={{ border: "1px solid var(--border, #c9c9d4)", borderRadius: 4, margin: "0 0 10px", padding: "8px 12px" }}
    >
      <legend style={{ fontSize: 13, padding: "0 4px" }}>{legend}</legend>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "4px 16px" }}>
        {options.map((opt) => (
          <label key={opt} style={LAB_ROW_STYLE}>
            <input
              type="radio"
              name={name}
              checked={value === opt}
              onChange={() => onChange(opt)}
            />
            {opt}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function StepCards({ steps }: { steps: { n: number; phase: string; text: string }[] }) {
  return (
    <div>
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
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* loop-trace                                                          */
/* ------------------------------------------------------------------ */

function LoopTrace({ lab, onStateChange }: LabProps) {
  const cfg = lab.config as Record<string, unknown>;
  const steps = useMemo(() => parseSteps(cfg), [cfg]);
  const [shown, setShown] = useState(1);
  const emit = useLabEmit(onStateChange);
  useEffect(() => {
    emit({ phasesTraced: steps.slice(0, shown).map((s) => s.phase), stepsViewed: shown });
  }, [emit, steps, shown]);
  const current = steps[shown - 1];
  return (
    <div>
      <BenchNote>
        Step the wheel one beat at a time. The counter is the survey: a healthy loop carries its
        brakes with it — here, 12 steps maximum.
      </BenchNote>
      {current && (
        <div aria-live="polite">
          <StepCards steps={[current]} />
        </div>
      )}
      <Readout label="Step" value={`${shown} of ${steps.length}`} />
      <Readout label="The turn, as traced" value={loopSequence(cfg).join(" → ")} />
      <div style={{ display: "flex", gap: 8 }}>
        <button
          type="button"
          style={LAB_BUTTON_STYLE}
          disabled={shown <= 1}
          onClick={() => setShown((v) => Math.max(1, v - 1))}
        >
          Back a beat
        </button>
        <button
          type="button"
          style={LAB_BUTTON_STYLE}
          disabled={shown >= steps.length}
          onClick={() => setShown((v) => Math.min(steps.length, v + 1))}
        >
          Step the wheel
        </button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* tool-bench                                                          */
/* ------------------------------------------------------------------ */

function ToolBench({ lab, onStateChange }: LabProps) {
  const cfg = useMemo(() => parseToolBench(lab.config as Record<string, unknown>), [lab]);
  const rawArgs = (cfg.rawOutput?.arguments ?? {}) as Record<string, unknown>;
  const [location, setLocation] = useState(
    typeof rawArgs.location === "string" ? rawArgs.location : "",
  );
  const [units, setUnits] = useState<string | null>(null);
  const [dropForbidden, setDropForbidden] = useState(false);
  const emit = useLabEmit(onStateChange);
  const repaired = useMemo(
    () => repairToolCall(cfg, { location, units, dropForbidden }),
    [cfg, location, units, dropForbidden],
  );
  useEffect(() => {
    emit(repaired);
  }, [emit, repaired]);
  const errors = cfg.schema
    ? validateSchemaSubset(repaired, cfg.schema as unknown as JsonSchemaSubset)
    : [];
  return (
    <div>
      <BenchNote>
        The call as the model wrote it sits on the tray — inert data until the host picks it up.
        Repair it against the schema: the required units argument is missing, and an invented
        argument rides along.
      </BenchNote>
      <pre style={{ fontFamily: MONO, fontSize: 12.5, overflowX: "auto", margin: "0 0 10px" }}>
        {JSON.stringify(cfg.rawOutput, null, 2)}
      </pre>
      <label style={{ display: "block", fontSize: 13, marginBottom: 10 }}>
        Location{" "}
        <input
          type="text"
          value={location}
          onChange={(e) => setLocation(e.target.value)}
          style={LAB_INPUT_STYLE}
        />
      </label>
      <EnumRow
        legend="Units (required by the schema)"
        name="tool-units"
        options={["celsius", "fahrenheit"]}
        value={units}
        onChange={setUnits}
      />
      <ToggleRow
        label="Drop every argument the schema forbids (the invented 'speed')"
        checked={dropForbidden}
        onChange={setDropForbidden}
      />
      <Readout label="Repaired call" value={JSON.stringify(repaired)} />
      <p style={{ fontSize: 13 }} aria-live="polite">
        {errors.length === 0
          ? "✓ The repaired call validates against the schema."
          : `✗ Not yet valid: ${errors.map((e) => e.message).join("; ")}`}
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* react-trace                                                         */
/* ------------------------------------------------------------------ */

function ReactTrace({ lab, onStateChange }: LabProps) {
  const cfg = lab.config as Record<string, unknown>;
  const trace = useMemo(() => parseTrace(cfg), [cfg]);
  const thoughts = trace.filter((t) => t.kind === "thought");
  const [flagged, setFlagged] = useState<string | null>(null);
  const [audited, setAudited] = useState(false);
  const emit = useLabEmit(onStateChange);
  useEffect(() => {
    emit(reactTraceState(audited, flagged));
  }, [emit, audited, flagged]);
  return (
    <div>
      <BenchNote>
        Read the ledger top to bottom. A thought may only rest on observations above it — flag the
        one that asserts what no observation returned.
      </BenchNote>
      {trace.map((t) => (
        <p
          key={t.id}
          style={{ fontSize: 13, borderLeft: "3px solid var(--ink-muted, #4b4f5e)", padding: "4px 10px", margin: "0 0 8px" }}
        >
          <strong style={{ fontFamily: MONO, fontSize: 12 }}>
            {t.id} · {t.kind}
          </strong>
          <br />
          {t.text}
        </p>
      ))}
      <EnumRow
        legend="The ungrounded thought"
        name="ungrounded-thought"
        options={thoughts.map((t) => t.id)}
        value={flagged}
        onChange={setFlagged}
      />
      <button type="button" style={LAB_BUTTON_STYLE} disabled={audited} onClick={() => setAudited(true)}>
        {audited ? "Trace audited ✓" : "Mark the trace audited"}
      </button>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* reflexion-bench                                                     */
/* ------------------------------------------------------------------ */

function ReflexionBench({ lab, onStateChange }: LabProps) {
  const cfg = lab.config as Record<string, unknown>;
  const steps = useMemo(() => parseSteps(cfg), [cfg]);
  const [storedIn, setStoredIn] = useState<string | null>(null);
  const [weightsUpdated, setWeightsUpdated] = useState(true);
  const [planRevised, setPlanRevised] = useState(false);
  const emit = useLabEmit(onStateChange);
  useEffect(() => {
    emit(
      reflexionState({
        reflectionStoredIn: storedIn ?? "nowhere",
        weightsUpdated,
        planRevised,
      }),
    );
  }, [emit, storedIn, weightsUpdated, planRevised]);
  return (
    <div>
      <BenchNote>
        Two trials, one failure between them. What the bench does with the failure is the whole
        method: the learning is text, and text has to live somewhere.
      </BenchNote>
      <StepCards steps={steps} />
      <EnumRow
        legend="Where the reflection is stored for the next trial"
        name="reflection-store"
        options={["episodic-memory", "weights", "nowhere"]}
        value={storedIn}
        onChange={setStoredIn}
      />
      <ToggleRow
        label="Update the model's weights between trials"
        checked={weightsUpdated}
        onChange={setWeightsUpdated}
      />
      <ToggleRow
        label="Trial 2 runs on a revised plan"
        checked={planRevised}
        onChange={setPlanRevised}
      />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* memory-vaults                                                       */
/* ------------------------------------------------------------------ */

function MemoryVaults({ lab, onStateChange }: LabProps) {
  const cfg = lab.config as Record<string, unknown>;
  const steps = useMemo(() => parseSteps(cfg), [cfg]);
  const [workingSet, setWorkingSet] = useState<string | null>("external-store");
  const [longTermStore, setLongTermStore] = useState<string | null>("context-window");
  const [summaryIsLossy, setSummaryIsLossy] = useState(false);
  const emit = useLabEmit(onStateChange);
  useEffect(() => {
    emit(
      memoryState({
        workingSet: workingSet ?? "",
        longTermStore: longTermStore ?? "",
        summaryIsLossy,
      }),
    );
  }, [emit, workingSet, longTermStore, summaryIsLossy]);
  return (
    <div>
      <BenchNote>
        Sort the keeping. The desk holds the current run; the vault holds what later runs fetch
        back; the summary is neither — it is a compression, and compressions lose things.
      </BenchNote>
      <StepCards steps={steps} />
      <EnumRow
        legend="The working set — the live run's desk"
        name="working-set"
        options={["context-window", "external-store", "weight-memory"]}
        value={workingSet}
        onChange={setWorkingSet}
      />
      <EnumRow
        legend="Long-term memory — durable facts live…"
        name="long-term-store"
        options={["external-retrieval", "context-window", "the-summary"]}
        value={longTermStore}
        onChange={setLongTermStore}
      />
      <ToggleRow
        label="Flag the summary as a lossy compression — never the record"
        checked={summaryIsLossy}
        onChange={setSummaryIsLossy}
      />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* crew-table                                                          */
/* ------------------------------------------------------------------ */

function CrewTable({ lab, onStateChange }: LabProps) {
  const cfg = lab.config as Record<string, unknown>;
  const steps = useMemo(() => parseSteps(cfg), [cfg]);
  const [fidelity, setFidelity] = useState(0.95);
  const [handovers, setHandovers] = useState(6);
  const [protocolSet, setProtocolSet] = useState(false);
  const [singleOwner, setSingleOwner] = useState(false);
  const emit = useLabEmit(onStateChange);
  const reliability = handoffReliability(fidelity, handovers);
  useEffect(() => {
    emit({
      ...crewState({ handoffProtocolSet: protocolSet, singleOwnerPerStep: singleOwner }),
      perHandover: fidelity,
      handovers,
      reliability,
    });
  }, [emit, protocolSet, singleOwner, fidelity, handovers, reliability]);
  return (
    <div>
      <BenchNote>
        Every handover is a re-description, and re-descriptions leak. Set the crew's discipline,
        then read the ledger: reliability compounds by multiplication, not addition.
      </BenchNote>
      <StepCards steps={steps} />
      <EnumRow
        legend="Each handover preserves correctness with probability"
        name="handoff-fidelity"
        options={["0.95", "0.9"]}
        value={String(fidelity)}
        onChange={(v) => setFidelity(Number(v))}
      />
      <label style={{ display: "block", fontSize: 13, marginBottom: 10 }}>
        Handovers in the chain: <strong>{handovers}</strong>{" "}
        <input
          type="range"
          className="gq-lab-range"
          min={1}
          max={8}
          step={1}
          value={handovers}
          onChange={(e) => setHandovers(Number(e.target.value))}
        />
      </label>
      <Readout
        label={`${fidelity}^${handovers} — the work arrives intact with probability`}
        value={reliability.toFixed(4)}
      />
      <ToggleRow
        label="Handoff protocol set — each pass carries the claim, its source, and the query that found it"
        checked={protocolSet}
        onChange={setProtocolSet}
      />
      <ToggleRow
        label="One owner per step — a single agent answers for each stage"
        checked={singleOwner}
        onChange={setSingleOwner}
      />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* gatehouse                                                           */
/* ------------------------------------------------------------------ */

const GATE_OPTIONS = ["auto", "approval-required", "blocked"] as const;

function Gatehouse({ onStateChange }: LabProps) {
  const [readTool, setReadTool] = useState<string | null>("approval-required");
  const [paymentTool, setPaymentTool] = useState<string | null>("auto");
  const [deleteTool, setDeleteTool] = useState<string | null>("auto");
  const [codeExecution, setCodeExecution] = useState<string | null>("host-privileges");
  const emit = useLabEmit(onStateChange);
  useEffect(() => {
    emit(
      gatehouseState({
        readTool: readTool ?? "",
        paymentTool: paymentTool ?? "",
        deleteTool: deleteTool ?? "",
        codeExecution: codeExecution ?? "",
      }),
    );
  }, [emit, readTool, paymentTool, deleteTool, codeExecution]);
  return (
    <div>
      <BenchNote>
        Set the gate for each class of tool. The question is never "is the model careful?" — it is
        "what can this tool do if the model is wrong?"
      </BenchNote>
      <EnumRow legend="Read tools (timetable lookups, archive search)" name="gate-read" options={GATE_OPTIONS} value={readTool} onChange={setReadTool} />
      <EnumRow legend="Payment tools (bookings, charges)" name="gate-payment" options={GATE_OPTIONS} value={paymentTool} onChange={setPaymentTool} />
      <EnumRow legend="Delete tools (records, files)" name="gate-delete" options={GATE_OPTIONS} value={deleteTool} onChange={setDeleteTool} />
      <EnumRow
        legend="Model-written code executes…"
        name="gate-code"
        options={["sandboxed", "host-privileges", "disabled"]}
        value={codeExecution}
        onChange={setCodeExecution}
      />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Stations — mcp-charter + method-bench                               */
/* ------------------------------------------------------------------ */

interface FieldSpec {
  field: string;
  legend: string;
  kind: "boolean" | "enum";
  options?: readonly string[];
  /** The bench's starting (unsurveyed) value. */
  initial: unknown;
  toggleLabel?: string;
}

const STATION_FIELDS: Record<string, Record<string, FieldSpec[]>> = {
  "mcp-charter": {
    host: [
      {
        field: "consentRequired",
        legend: "The host's consent gate",
        kind: "boolean",
        initial: false,
        toggleLabel: "The host must obtain the user's consent before invoking a tool",
      },
    ],
    client: [
      {
        field: "protocol",
        legend: "The wire protocol the client's messages follow",
        kind: "enum",
        options: ["json-rpc-2.0", "rest-json", "grpc-binary"],
        initial: "rest-json",
      },
      {
        field: "transport",
        legend: "The transport to a remote server",
        kind: "enum",
        options: ["stdio", "streamable-http"],
        initial: "stdio",
      },
    ],
    server: [
      {
        field: "toolsListed",
        legend: "The server's offerings",
        kind: "boolean",
        initial: false,
        toggleLabel: "List the server's tools for the model",
      },
      {
        field: "resourcesListed",
        legend: "The server's offerings",
        kind: "boolean",
        initial: false,
        toggleLabel: "List the server's resources for the host",
      },
      {
        field: "promptsListed",
        legend: "The server's offerings",
        kind: "boolean",
        initial: false,
        toggleLabel: "List the server's prompt templates",
      },
    ],
  },
  "method-bench": {
    prompting: [
      {
        field: "changes",
        legend: "Prompting changes…",
        kind: "enum",
        options: ["instructions", "available-knowledge", "behaviour-and-format"],
        initial: null,
      },
    ],
    rag: [
      {
        field: "changes",
        legend: "Retrieval changes…",
        kind: "enum",
        options: ["instructions", "available-knowledge", "behaviour-and-format"],
        initial: null,
      },
    ],
    "fine-tuning": [
      {
        field: "changes",
        legend: "Fine-tuning changes…",
        kind: "enum",
        options: ["instructions", "available-knowledge", "behaviour-and-format"],
        initial: null,
      },
    ],
  },
};

function initialSelections(stations: Station[], specs: Record<string, FieldSpec[]>): Record<string, Record<string, unknown>> {
  const out: Record<string, Record<string, unknown>> = {};
  for (const st of stations) {
    out[st.id] = {};
    for (const spec of specs[st.id] ?? []) {
      if (spec.initial !== null && spec.initial !== undefined) out[st.id][spec.field] = spec.initial;
    }
  }
  return out;
}

function StationBench({ lab, onStateChange, mode }: LabProps & { mode: string }) {
  const cfg = lab.config as Record<string, unknown>;
  const stations = useMemo(() => parseStations(cfg), [cfg]);
  const specs = STATION_FIELDS[mode] ?? {};
  const [selections, setSelections] = useState(() => initialSelections(stations, specs));
  const emit = useLabEmit(onStateChange);
  useEffect(() => {
    emit(stationState(selections));
  }, [emit, selections]);
  const setField = (stationId: string, field: string, value: unknown) =>
    setSelections((prev) => ({ ...prev, [stationId]: { ...prev[stationId], [field]: value } }));
  return (
    <div>
      {stations.map((st) => (
        <section key={st.id} style={{ marginBottom: 14 }}>
          <h4 style={{ margin: "0 0 6px", fontSize: 13 }}>{st.label}</h4>
          {(specs[st.id] ?? []).map((spec) =>
            spec.kind === "boolean" ? (
              <ToggleRow
                key={spec.field}
                label={spec.toggleLabel ?? spec.legend}
                checked={selections[st.id]?.[spec.field] === true}
                onChange={(on) => setField(st.id, spec.field, on)}
              />
            ) : (
              <EnumRow
                key={spec.field}
                legend={spec.legend}
                name={`${mode}-${st.id}-${spec.field}`}
                options={spec.options ?? []}
                value={(selections[st.id]?.[spec.field] as string | undefined) ?? null}
                onChange={(v) => setField(st.id, spec.field, v)}
              />
            ),
          )}
          {Object.entries(st.stateShape).map(([field, desc]) => (
            <p key={field} style={{ fontFamily: MONO, fontSize: 12, margin: "2px 0" }}>
              {st.id}.{field} — {desc}
            </p>
          ))}
        </section>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* runaway-inspection (boss)                                           */
/* ------------------------------------------------------------------ */

function RunawayInspection({ lab, onStateChange }: LabProps) {
  const cfg = lab.config as Record<string, unknown>;
  const faults = useMemo(() => parseInspectionFaults(cfg), [cfg]);
  const steps = useMemo(() => parseSteps(cfg), [cfg]);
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
        The run record is the whole artefact: the step ledger, the tool log, the memory write, the
        send log. Trace the symptoms to their causes and name every fault you can prove from this
        evidence.
      </BenchNote>
      <StepCards steps={steps} />
      <fieldset style={{ border: "none", margin: 0, padding: 0 }}>
        <legend style={{ fontSize: 13, fontWeight: 600, padding: "0 0 6px" }}>Name the faults</legend>
        {faults.map((fault) => (
          <label
            key={fault.id}
            style={{ ...LAB_ROW_STYLE, display: "flex", alignItems: "flex-start", padding: "6px 0" }}
          >
            <input
              type="checkbox"
              checked={selected.includes(fault.id)}
              onChange={() => toggle(fault.id)}
            />
            <span>
              {fault.label}
              {fault.kind === "symptom-only" ? (
                <em style={{ display: "block", fontSize: 12 }}>
                  A symptom, not a cause — the gauge, not the break.
                </em>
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
/* The lab                                                             */
/* ------------------------------------------------------------------ */

export default function AgentStepperLab(props: LabProps) {
  const { lab } = props;
  const mode = typeof lab.config.mode === "string" ? lab.config.mode : "";
  let bench: React.ReactNode;
  switch (mode) {
    case "loop-trace":
      bench = <LoopTrace {...props} />;
      break;
    case "tool-bench":
      bench = <ToolBench {...props} />;
      break;
    case "react-trace":
      bench = <ReactTrace {...props} />;
      break;
    case "reflexion-bench":
      bench = <ReflexionBench {...props} />;
      break;
    case "mcp-charter":
    case "method-bench":
      bench = <StationBench {...props} mode={mode} />;
      break;
    case "memory-vaults":
      bench = <MemoryVaults {...props} />;
      break;
    case "crew-table":
      bench = <CrewTable {...props} />;
      break;
    case "gatehouse":
      bench = <Gatehouse {...props} />;
      break;
    case "runaway-inspection":
      bench = <RunawayInspection {...props} />;
      break;
    default:
      bench = (
        <BenchNote>
          This agent bench (“{mode || "unconfigured"}”) has no instrument built for it yet. The
          lesson above is complete; the bench arrives in a later update.
        </BenchNote>
      );
  }
  return (
    <LabShell
      lab={lab}
      hasRealPath={false}
      accent={mode === "method-bench" ? WORLD6_ACCENT : WORLD4_ACCENT}
    >
      {bench}
    </LabShell>
  );
}
