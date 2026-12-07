/**
 * Inspection-bench helpers — the pure core shared by the boss-mode labs
 * (prompt-builder's extractor-inspection and pipeline-debug's
 * pipeline-inspection).
 *
 * Boss configs carry two artefacts:
 * - `pipelineState`: the mis-set machine, as nested records — rendered
 *   as flattened display sections (key → string rows), the same shape
 *   the boss player's BossArtefact presents, so a lab bench and the
 *   Gatekeeper's artefact never disagree about what the machine says.
 * - `faults`: the selectable fault options (id + learner-facing label +
 *   description). The labs emit the learner's selected fault ids as a
 *   plain string[] — exactly the submission shape the bosses'
 *   set-match graders accept.
 *
 * Pure and defensive, parsePrediction-style: malformed entries are
 * dropped, never thrown on.
 */

export interface InspectionFault {
  id: string;
  label: string;
  description: string;
  kind?: string;
  sourceLevel?: string;
}

export interface InspectionSection {
  key: string;
  title: string;
  rows: { key: string; value: string }[];
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

/** The selectable faults on an inspection artefact, in config order. */
export function parseInspectionFaults(config: Record<string, unknown>): InspectionFault[] {
  const raw = config.faults;
  if (!Array.isArray(raw)) return [];
  const out: InspectionFault[] = [];
  for (const f of raw) {
    if (!isRecord(f) || typeof f.id !== "string") continue;
    out.push({
      id: f.id,
      label: typeof f.label === "string" ? f.label : f.id,
      description: typeof f.description === "string" ? f.description : "",
      kind: typeof f.kind === "string" ? f.kind : undefined,
      sourceLevel: typeof f.sourceLevel === "string" ? f.sourceLevel : undefined,
    });
  }
  return out;
}

function stringifyValue(v: unknown): string {
  if (typeof v === "string") return v;
  if (typeof v === "number" || typeof v === "boolean") return String(v);
  if (v === null || v === undefined) return "—";
  return JSON.stringify(v);
}

function humaniseKey(key: string): string {
  return key
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .replace(/^./, (c) => c.toUpperCase());
}

/** Flatten `pipelineState` into display sections (mono readouts). */
export function flattenPipelineState(config: Record<string, unknown>): InspectionSection[] {
  const raw = config.pipelineState;
  if (!isRecord(raw)) return [];
  return Object.entries(raw).map(([key, section]) => {
    if (isRecord(section)) {
      return {
        key,
        title: humaniseKey(key),
        rows: Object.entries(section).map(([k, v]) => ({ key: k, value: stringifyValue(v) })),
      };
    }
    return { key, title: humaniseKey(key), rows: [{ key, value: stringifyValue(section) }] };
  });
}

/** Toggle one id in a selection list, preserving config order at emit time. */
export function toggleSelection(selected: readonly string[], id: string, on: boolean): string[] {
  return on ? [...selected, id] : selected.filter((x) => x !== id);
}

/** Order a selection by the fault list's config order (stable emissions). */
export function orderSelection(faults: readonly InspectionFault[], selected: readonly string[]): string[] {
  const wanted = new Set(selected);
  return faults.filter((f) => wanted.has(f.id)).map((f) => f.id);
}
