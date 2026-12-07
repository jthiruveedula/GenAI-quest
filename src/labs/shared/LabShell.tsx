/**
 * LabShell — the shared lab chrome (M1-T9, architecture §9 + design-system
 * §"Lab panel"): instrument-styled panel, tier banner, and the honesty
 * label. Every lab renders inside this shell so tier/labelling behaviour
 * is identical across labs and driven by the level's lab config
 * (`config.simulatedDataLabel` is required by the content schema).
 *
 * Honesty rules (binding):
 * - Tier C always shows the config's `simulatedDataLabel` verbatim.
 * - A real path shows what actually produced the numbers.
 * - State is never conveyed by colour alone: the banner is text.
 *
 * Predict-Then-Play (panel ruling M1-4): when the level's lab config
 * carries a `prediction` (one committed call per level, authored in
 * content with its own grader), the shell renders it as a pre-state
 * GATE — the lab below is inert until the learner commits a call, the
 * call is graded immediately with the real graders (`grade(spec,
 * submission)` — no second grading path), and the reveal lands adjacent
 * to the learner's first manipulation of the machine. The gate lives
 * here, in the shell, so EVERY lab gets the identical pre-state; a lab
 * never re-implements it. (The tokenizer lab's per-task predict-reveal
 * exercises are a separate, lab-internal practice mechanic and stay.)
 * Gate verdicts are shown inline only — they are not lab state, pay no
 * XP, and never change a challenge's pass condition.
 */

import { useEffect, useState, type ReactNode } from "react";
import type { Lab } from "../../content/types";
import { grade } from "../../graders/grade";
import type { GradeResult } from "../../graders/types";
import { LAB_BUTTON_STYLE, LAB_INPUT_STYLE, LAB_ROW_STYLE } from "./controls";
import { parsePrediction, type PredictionConfig } from "./prediction";
import { probeCapabilities, resolveTier } from "./probe";
import type { TierInfo } from "./types";
/* Range-thumb sizing for every lab (Accessibility M-5) — imported here
 * so any lab mounted through the shell carries it. */
import "./lab-controls.css";

export interface LabShellProps {
  lab: Lab;
  /** Registry flag: does this lab type have a real-model path at all? */
  hasRealPath: boolean;
  /** The lab sets this true once its real path is loaded and producing numbers. */
  realEngaged?: boolean;
  /** Set when a real-path load was attempted and failed (→ Tier C + reason). */
  loadFailed?: boolean;
  /** Label for the real path, e.g. "Real tokenizer · GPT-2 BPE (bundled)". */
  realLabel?: string;
  /** World accent colour for the panel's lit part (design-system §4.2). */
  accent?: string;
  children: ReactNode;
}

/**
 * Presentational tier banner. Exported separately so labs (and tests) can
 * render the banner for a pre-resolved TierInfo without the async probe.
 */
export function TierBanner({ tier }: { tier: TierInfo }) {
  return (
    <p
      role="status"
      data-tier={tier.tier}
      style={{
        margin: "0 0 12px",
        padding: "6px 10px",
        border: "1px solid var(--ink-muted, #4b4f5e)",
        borderRadius: 4,
        fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
        fontSize: 12,
        lineHeight: 1.5,
      }}
    >
      Tier {tier.tier} · {tier.label}
    </p>
  );
}

/**
 * The Predict-Then-Play pre-state gate (M1-4). Until the learner commits
 * a call, the lab renders inside a disabled fieldset — visible (the
 * machine is right there, waiting) but untouchable. Committing grades
 * the call with the real grader and unlocks the machine in the same
 * interaction; the verdict + reveal stay pinned above the lab.
 */
export function PredictionGate({
  prediction,
  children,
}: {
  prediction: PredictionConfig;
  children: ReactNode;
}) {
  const [selected, setSelected] = useState<number | null>(null);
  const [numericText, setNumericText] = useState("");
  const [verdict, setVerdict] = useState<GradeResult | null>(null);

  const spec = prediction.grader as unknown as Record<string, unknown>;
  const isMc = spec.kind === "multiple-choice";
  const options = isMc ? (spec.options as string[]) : [];
  const unit = typeof spec.unit === "string" ? spec.unit : undefined;
  const ready = isMc ? selected !== null : numericText.trim() !== "" && Number.isFinite(Number(numericText));

  const commit = () => {
    if (!ready) return;
    setVerdict(grade(prediction.grader, isMc ? (selected as number) : Number(numericText)));
  };

  return (
    <>
      <section
        aria-label="Predict before you play"
        style={{
          border: "1px dashed var(--ink-muted, #4b4f5e)",
          borderRadius: 4,
          padding: "10px 12px",
          margin: "0 0 12px",
        }}
      >
        <h4 style={{ margin: "0 0 6px" }}>Predict, then play</h4>
        <p style={{ margin: "0 0 8px" }}>{prediction.prompt}</p>
        {verdict === null ? (
          <>
            {isMc ? (
              <fieldset style={{ border: "none", margin: 0, padding: 0 }}>
                <legend className="sr-only" style={{ position: "absolute", left: -9999 }}>
                  Your call
                </legend>
                {options.map((opt, i) => (
                  <label key={i} style={{ ...LAB_ROW_STYLE, marginBottom: 4 }}>
                    <input
                      type="radio"
                      name={`prediction-${prediction.id}`}
                      checked={selected === i}
                      onChange={() => setSelected(i)}
                    />
                    {opt}
                  </label>
                ))}
              </fieldset>
            ) : (
              <label>
                Your call{" "}
                <input
                  type="number"
                  inputMode="decimal"
                  value={numericText}
                  onChange={(e) => setNumericText(e.target.value)}
                  style={LAB_INPUT_STYLE}
                />
                {unit ? ` ${unit}` : ""}
              </label>
            )}{" "}
            <button type="button" onClick={commit} disabled={!ready} style={LAB_BUTTON_STYLE}>
              Commit your call
            </button>
            <p style={{ fontSize: 12, margin: "8px 0 0" }}>
              The machine stays untouched until you commit — a call you can be wrong about is the
              lesson.
            </p>
          </>
        ) : (
          <div aria-live="polite">
            <p style={{ margin: "0 0 6px" }}>
              <strong>{verdict.pass ? "Your call landed." : "Not this time."}</strong>
              {prediction.reveal ? ` ${prediction.reveal}` : ""}
            </p>
            {prediction.calibrationNote && (
              <p style={{ fontSize: 12, margin: 0 }}>{prediction.calibrationNote}</p>
            )}
          </div>
        )}
      </section>
      <fieldset
        disabled={verdict === null}
        aria-label={verdict === null ? "Lab locked until you commit your prediction" : undefined}
        style={{ border: "none", margin: 0, padding: 0, minWidth: 0 }}
      >
        {children}
      </fieldset>
    </>
  );
}

export function LabShell({
  lab,
  hasRealPath,
  realEngaged = false,
  loadFailed = false,
  realLabel,
  accent,
  children,
}: LabShellProps) {
  const prediction = parsePrediction(lab);
  const [tier, setTier] = useState<TierInfo | null>(null);

  useEffect(() => {
    let cancelled = false;
    void probeCapabilities().then((probe) => {
      if (cancelled) return;
      setTier(
        resolveTier({
          hasRealPath,
          realEngaged,
          loadFailed,
          probe,
          simulatedDataLabel: lab.config.simulatedDataLabel,
          realLabel,
        }),
      );
    });
    return () => {
      cancelled = true;
    };
  }, [hasRealPath, realEngaged, loadFailed, lab, realLabel]);

  return (
    <section
      aria-label={lab.title}
      style={{
        border: "1px solid var(--ink, #191a24)",
        borderTop: `4px solid ${accent ?? "var(--brand, #4b2fbf)"}`,
        borderRadius: 4,
        padding: 16,
        background: "var(--surface, #ffffff)",
        color: "var(--ink, #191a24)",
      }}
    >
      <h3 style={{ margin: "0 0 4px" }}>{lab.title}</h3>
      <p style={{ margin: "0 0 12px" }}>{lab.instructions}</p>
      {tier ? (
        <TierBanner tier={tier} />
      ) : (
        <p role="status" style={{ fontSize: 12, margin: "0 0 12px" }}>
          Checking this device’s capabilities…
        </p>
      )}
      {prediction ? (
        <PredictionGate prediction={prediction}>{children}</PredictionGate>
      ) : (
        children
      )}
    </section>
  );
}
