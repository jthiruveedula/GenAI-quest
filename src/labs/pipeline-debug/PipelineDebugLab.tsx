/**
 * Pipeline-debug lab — "The Failing Plant" (World 3 boss engine,
 * labType "pipeline-debug", architecture §9).
 *
 * The boss artefact rendered as a bench: every stage and metric of
 * the deployed pipeline is laid out for inspection, and the learner
 * names the faults from the config's fault list. The emitted state is
 * the ordered selection of fault ids — exactly what the boss's
 * set-match challenge grades (the real BossPlayerPage renders the
 * same artefact from the same config; this lab is the bench form of
 * it, and the contract tests grade both against the same spec).
 *
 * Nothing here is simulated live: the pipelineState is the config's
 * own frozen evidence. Simulated by design (Tier C).
 */

import { useEffect, useMemo, useState } from "react";
import { LAB_ROW_STYLE } from "../shared/controls";
import { flattenPipelineState, orderSelection, parseInspectionFaults, toggleSelection } from "../shared/inspection";
import { LabShell } from "../shared/LabShell";
import type { LabProps } from "../shared/types";
import { useLabEmit } from "../shared/useLabEmit";

const WORLD3_ACCENT = "#0A6653"; // World 3 — Teal (design-system §4.2)
const MONO = "ui-monospace, SFMono-Regular, Menlo, monospace";

export default function PipelineDebugLab({ lab, onStateChange }: LabProps) {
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
    <LabShell lab={lab} hasRealPath={false} accent={WORLD3_ACCENT}>
      <p style={{ fontSize: 13, margin: "0 0 10px" }}>
        The plant below is the whole failing pipeline, opened for inspection — every stage's settings
        and every gauge as deployed. Trace the symptoms to their causes and name every fault you can
        prove from this evidence. Remember: a symptom is what the gauge shows; a fault is what is
        broken.
      </p>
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
    </LabShell>
  );
}
