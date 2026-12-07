/**
 * Agent-stepper benches — the pure core of the World 4 agent lab
 * (labType "agent-stepper", architecture §9), reused by World 6's
 * method-bench.
 *
 * Ten benches over scripted teaching artefacts. As with the other
 * labs, every graded state is built here from the level's own config —
 * trace phases read off the authored steps, the tool call repaired
 * against the config's own schema, station selections nested into the
 * state shape the graders' dot-paths resolve — and the contract tests
 * assert these builders reproduce both the configs' declared
 * targetStates and the challenges' targets. Boss fault selection
 * reuses the shared inspection core (src/labs/shared/inspection).
 */

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function str(v: unknown): string | null {
  return typeof v === "string" ? v : null;
}

function num(v: unknown): number | null {
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

/** The config's declared target state (state-predicate benches), or null. */
export function parseTargetState(config: Record<string, unknown>): Record<string, unknown> | null {
  return isRecord(config.targetState) ? config.targetState : null;
}

/* ------------------------------------------------------------------ */
/* Scripted steps (loop-trace, reflexion-bench, memory-vaults,         */
/* crew-table)                                                         */
/* ------------------------------------------------------------------ */

export interface TraceStep {
  n: number;
  phase: string;
  text: string;
}

export function parseSteps(config: Record<string, unknown>): TraceStep[] {
  if (!Array.isArray(config.steps)) return [];
  const out: TraceStep[] = [];
  for (const s of config.steps) {
    if (!isRecord(s)) continue;
    const phase = str(s.phase);
    const text = str(s.text);
    if (phase && text) out.push({ n: num(s.n) ?? out.length + 1, phase, text });
  }
  return out;
}

/**
 * loop-trace (w4-l1): one full turn of the wheel plus its exit, derived
 * from the authored trace — the first four beats (observe, think, act,
 * and the observation that answers the act) followed by the stop the
 * goal check produces. The challenge's expected sequence.
 */
export function loopSequence(config: Record<string, unknown>): string[] {
  const phases = parseSteps(config).map((s) => s.phase);
  if (phases.length < 4) return phases;
  return [...phases.slice(0, 4), "stop"];
}

/* ------------------------------------------------------------------ */
/* tool-bench (w4-l2)                                                  */
/* ------------------------------------------------------------------ */

export interface ToolBenchConfig {
  rawOutput: Record<string, unknown> | null;
  schema: Record<string, unknown> | null;
}

export function parseToolBench(config: Record<string, unknown>): ToolBenchConfig {
  return {
    rawOutput: isRecord(config.rawOutput) ? config.rawOutput : null,
    schema: isRecord(config.schema) ? config.schema : null,
  };
}

/** Argument keys the schema allows inside `arguments` (empty = unconstrained). */
function allowedArgumentKeys(schema: Record<string, unknown> | null): Set<string> | null {
  if (!isRecord(schema)) return null;
  const props = isRecord(schema.properties) ? schema.properties : null;
  const args = props && isRecord(props.arguments) ? props.arguments : null;
  const argProps = args && isRecord(args.properties) ? args.properties : null;
  if (!argProps) return null;
  return new Set(Object.keys(argProps));
}

/**
 * The repaired call: the raw call with the bench's fixes applied —
 * location and units set to the surveyed values, and every argument
 * the schema forbids dropped. Pure: the raw config object is never
 * mutated.
 */
export function repairToolCall(
  cfg: ToolBenchConfig,
  fix: { location: string; units: string | null; dropForbidden: boolean },
): Record<string, unknown> {
  const raw = cfg.rawOutput ?? {};
  const rawArgs = isRecord(raw.arguments) ? raw.arguments : {};
  const allowed = allowedArgumentKeys(cfg.schema);
  const args: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(rawArgs)) {
    if (fix.dropForbidden && allowed && !allowed.has(k)) continue;
    args[k] = v;
  }
  if (fix.location) args.location = fix.location;
  if (fix.units) args.units = fix.units;
  return { name: raw.name, arguments: args };
}

/* ------------------------------------------------------------------ */
/* react-trace (w4-l3)                                                 */
/* ------------------------------------------------------------------ */

export interface TraceEntry {
  id: string;
  kind: string;
  text: string;
}

export function parseTrace(config: Record<string, unknown>): TraceEntry[] {
  if (!Array.isArray(config.trace)) return [];
  const out: TraceEntry[] = [];
  for (const t of config.trace) {
    if (!isRecord(t)) continue;
    const id = str(t.id);
    const kind = str(t.kind);
    const text = str(t.text);
    if (id && kind && text) out.push({ id, kind, text });
  }
  return out;
}

/** The audited-ledger state the challenge grades. */
export function reactTraceState(audited: boolean, ungroundedThought: string | null): Record<string, unknown> {
  return { traceAudited: audited, ungroundedThought };
}

/* ------------------------------------------------------------------ */
/* reflexion-bench (w4-l4)                                             */
/* ------------------------------------------------------------------ */

export interface ReflexionChoices {
  reflectionStoredIn: string;
  weightsUpdated: boolean;
  planRevised: boolean;
}

export function reflexionState(choices: ReflexionChoices): Record<string, unknown> {
  return {
    reflectionStoredIn: choices.reflectionStoredIn,
    weightsUpdated: choices.weightsUpdated,
    planRevised: choices.planRevised,
  };
}

/* ------------------------------------------------------------------ */
/* Stations (mcp-charter w4-l5, method-bench w6-l1)                    */
/* ------------------------------------------------------------------ */

export interface Station {
  id: string;
  label: string;
  /** field name → human description of the value the field takes. */
  stateShape: Record<string, string>;
}

export function parseStations(config: Record<string, unknown>): Station[] {
  if (!Array.isArray(config.stations)) return [];
  const out: Station[] = [];
  for (const s of config.stations) {
    if (!isRecord(s)) continue;
    const id = str(s.id);
    const label = str(s.label);
    if (!id || !label) continue;
    const shape: Record<string, string> = {};
    if (isRecord(s.stateShape)) {
      for (const [k, v] of Object.entries(s.stateShape)) {
        if (typeof v === "string") shape[k] = v;
      }
    }
    out.push({ id, label, stateShape: shape });
  }
  return out;
}

/**
 * Nest per-station field selections into the graded state shape:
 * { host: { consentRequired: true }, client: { protocol: … }, … } —
 * exactly the dot-paths the state-predicate graders resolve.
 */
export function stationState(
  selections: Record<string, Record<string, unknown>>,
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [stationId, fields] of Object.entries(selections)) {
    out[stationId] = { ...fields };
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* crew-table (w4-l7)                                                  */
/* ------------------------------------------------------------------ */

/**
 * Compounded handover reliability: each pass preserves correctness
 * with probability p, independently — the chain delivers intact with
 * probability p^handovers. (0.9^4 = 0.6561; 0.95^6 ≈ 0.7351.)
 */
export function handoffReliability(perHandover: number, handovers: number): number {
  return Math.pow(perHandover, handovers);
}

export interface CrewChoices {
  handoffProtocolSet: boolean;
  singleOwnerPerStep: boolean;
}

export function crewState(choices: CrewChoices): Record<string, unknown> {
  return {
    handoffProtocolSet: choices.handoffProtocolSet,
    singleOwnerPerStep: choices.singleOwnerPerStep,
  };
}

/* ------------------------------------------------------------------ */
/* gatehouse (w4-l8)                                                   */
/* ------------------------------------------------------------------ */

export interface GatehouseChoices {
  readTool: string;
  paymentTool: string;
  deleteTool: string;
  codeExecution: string;
}

export function gatehouseState(choices: GatehouseChoices): Record<string, unknown> {
  return {
    readTool: choices.readTool,
    paymentTool: choices.paymentTool,
    deleteTool: choices.deleteTool,
    codeExecution: choices.codeExecution,
  };
}

/* ------------------------------------------------------------------ */
/* memory-vaults (w4-l6)                                               */
/* ------------------------------------------------------------------ */

export interface MemoryChoices {
  workingSet: string;
  longTermStore: string;
  summaryIsLossy: boolean;
}

export function memoryState(choices: MemoryChoices): Record<string, unknown> {
  return {
    workingSet: choices.workingSet,
    longTermStore: choices.longTermStore,
    summaryIsLossy: choices.summaryIsLossy,
  };
}
