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
 * Gate verdicts pay no XP and never change a challenge's pass
 * condition; since v1.0.1 the committed call itself is recorded in
 * the save (via the player's onPredictionCommit) so a return visit
 * restores the gate's completed state instead of resetting it.
 */

import { useContext, useEffect, useState, type ReactNode, type SyntheticEvent } from "react";
import type { Lab } from "../../content/types";
import { grade } from "../../graders/grade";
import type { GradeResult } from "../../graders/types";
import { LAB_BUTTON_STYLE, LAB_INPUT_STYLE, LAB_ROW_STYLE } from "./controls";
import {
  parsePrediction,
  type PredictionConfig,
  type PredictionReadoutEntry,
  type SavedPrediction,
  PredictionRecordContext,
} from "./prediction";
import { MachineUseContext } from "./machine-use";
import { probeCapabilities, resolveTier } from "./probe";
import type { TierInfo } from "./types";
/* Range-thumb sizing for every lab (Accessibility M-5) — imported here
 * so any lab mounted through the shell carries it. */
import "./lab-controls.css";
import "./lab.css";

export interface LabShellProps {
  lab: Lab;
  /** Registry flag: does this lab type have a real-model path at all? */
  hasRealPath: boolean;
  /** The lab sets this true once its real path is loaded and producing numbers. */
  realEngaged?: boolean;
  /** Set when a real-path load was attempted and failed (→ Tier C + reason). */
  loadFailed?: boolean;
  /**
   * The machine is a fixed readout with no controls. Committing the call
   * is then the only thing to do, so the commit counts as using the lab.
   */
  readingBench?: boolean;
  /** Label for the real path, e.g. "Real tokenizer · GPT-2 BPE (bundled)". */
  realLabel?: string;
  /** World accent colour for the panel's lit part (design-system §4.2). */
  accent?: string;
  /** Restored committed prediction (v1.0.1) — forwarded to the gate. */
  savedPrediction?: SavedPrediction | null;
  /** Level already charted in the save — the gate never re-locks. */
  charted?: boolean;
  /** Records a committed prediction in the save (player-supplied). */
  onPredictionCommit?: (answer: number, passed: boolean) => void;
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
      className="lab-tier"
    >
      Tier {tier.tier} · {tier.label}
    </p>
  );
}

/** Visible-space token label (the atlas convention: ␣ marks a space). */
function tokenLabel(token: string): string {
  return token.replace(/ /g, "␣");
}

/**
 * The candidate readout (v1.0.1 defect 1): the reveal copy promises
 * "the candidate readout appears beside your committed call", but the
 * gate only ever printed the verdict line. The readout is the lab
 * config's own candidate vector — every candidate with its
 * probability, the model's top call named, and the learner's
 * committed call marked on its row. Rendered ONLY after a commit:
 * before that it would give the prediction away.
 */
export function CandidateReadout({
  entries,
  committedLabel,
}: {
  entries: PredictionReadoutEntry[];
  /** The learner's committed call, as a display label (option text / number). */
  committedLabel: string | null;
}) {
  const top = entries.reduce((a, b) => (b.probability > a.probability ? b : a), entries[0]);
  return (
    <div style={{ margin: "8px 0 0" }}>
      <p
        style={{
          margin: "0 0 4px",
          fontFamily: "var(--font-mono)",
          fontSize: "0.75rem",
          textTransform: "uppercase",
          letterSpacing: "0.04em",
        }}
      >
        Candidate readout
      </p>
      <ul className="lab-bare-list">
        {entries.map((e) => {
          const isCall = committedLabel !== null && e.token === committedLabel;
          const pct = Math.round(e.probability * 1000) / 10;
          return (
            <li
              key={e.token}
              style={{
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                gap: 8,
                fontFamily: "var(--font-mono)",
                fontSize: "0.8125rem",
                margin: "2px 0",
              }}
            >
              <span style={{ minWidth: 90 }}>{tokenLabel(e.token)}</span>
              <span
                aria-hidden="true"
                style={{
                  display: "inline-block",
                  height: 10,
                  width: `${Math.max(2, e.probability * 160)}px`,
                  background: "var(--accent)",
                  opacity: isCall ? 1 : 0.45,
                }}
              />
              <span>{pct}%</span>
              {e === top && <span style={{ fontSize: "0.75rem", whiteSpace: "nowrap" }}>· the model’s top call</span>}
              {isCall && <span style={{ fontSize: "0.75rem", whiteSpace: "nowrap" }}>· your call</span>}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/**
 * The Predict-Then-Play pre-state gate (M1-4). Until the learner commits
 * a call, the lab renders inside a disabled fieldset — visible (the
 * machine is right there, waiting) but untouchable. Committing grades
 * the call with the real grader and unlocks the machine in the same
 * interaction; the verdict + reveal stay pinned above the lab.
 *
 * Completed state (v1.0.1 defect 4): a committed call is recorded in
 * the save (the player's `recordPrediction`), and on a return visit
 * the gate restores it — committed call, verdict, readout, machine
 * unlocked — with a deliberate "commit a new call" replay affordance
 * instead of a silent reset. A level whose challenge is already
 * charted never re-locks the machine, even if no call was ever
 * committed there.
 */
export function PredictionGate({
  prediction,
  saved = null,
  charted = false,
  onCommit,
  children,
}: {
  prediction: PredictionConfig;
  saved?: SavedPrediction | null;
  charted?: boolean;
  onCommit?: (answer: number, passed: boolean) => void;
  children: ReactNode;
}) {
  const [selected, setSelected] = useState<number | null>(null);
  const [numericText, setNumericText] = useState("");
  const [verdict, setVerdict] = useState<GradeResult | null>(null);
  const [freshCall, setFreshCall] = useState<SavedPrediction | null>(null);
  const [repredicting, setRepredicting] = useState(false);

  const spec = prediction.grader as unknown as Record<string, unknown>;
  const isMc = spec.kind === "multiple-choice";
  const options = isMc ? (spec.options as string[]) : [];
  const unit = typeof spec.unit === "string" ? spec.unit : undefined;
  const ready = isMc ? selected !== null : numericText.trim() !== "" && Number.isFinite(Number(numericText));

  // The completed state on display: this session's fresh commit wins;
  // otherwise the restored record — unless the learner deliberately
  // chose to re-predict, which returns the gate to its form.
  const done: SavedPrediction | null = freshCall ?? (repredicting ? null : saved);
  const locked = done === null && verdict === null && !charted;

  const answerLabel = (answer: number): string =>
    isMc ? (options[answer] ?? `#${answer}`) : `${answer}${unit ? ` ${unit}` : ""}`;

  const commit = () => {
    if (!ready) return;
    const answer = isMc ? (selected as number) : Number(numericText);
    const result = grade(prediction.grader, answer);
    setVerdict(result);
    setFreshCall({ answer, passed: result.pass });
    setRepredicting(false);
    onCommit?.(answer, result.pass);
  };

  const startRepredict = () => {
    setRepredicting(true);
    setFreshCall(null);
    setVerdict(null);
    setSelected(null);
    setNumericText("");
  };

  return (
    <>
      <section
        aria-label="Predict before you play"
        className="lab-call"
      >
        <h4 style={{ margin: "0 0 8px" }}>Predict, then play</h4>
        <p style={{ margin: "0 0 8px" }}>{prediction.prompt}</p>
        {done !== null || verdict !== null ? (
          <div aria-live="polite">
            <p style={{ margin: "0 0 8px" }}>
              <strong>
                {(verdict ? verdict.pass : done!.passed) ? "Your call landed." : "Not this time."}
              </strong>{" "}
              Your call: <strong>{answerLabel((freshCall ?? done)!.answer)}</strong>.
              {prediction.reveal ? ` ${prediction.reveal}` : ""}
            </p>
            {prediction.readout && (
              <CandidateReadout
                entries={prediction.readout}
                committedLabel={isMc ? answerLabel((freshCall ?? done)!.answer) : null}
              />
            )}
            {prediction.calibrationNote && (
              <p style={{ fontSize: "0.75rem", margin: "8px 0 0" }}>{prediction.calibrationNote}</p>
            )}
            {saved !== null && (
              <p style={{ margin: "8px 0 0" }}>
                <button type="button" onClick={startRepredict} className="lab-button" style={LAB_BUTTON_STYLE}>
                  Commit a new call
                </button>{" "}
                <span style={{ fontSize: "0.75rem" }}>
                  A fresh call replaces the one on your calibration record.
                </span>
              </p>
            )}
          </div>
        ) : (
          <>
            {isMc ? (
              <fieldset className="lab-bare-fieldset">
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
            <button type="button" onClick={commit} disabled={!ready} className="lab-button" style={LAB_BUTTON_STYLE}>
              Commit your call
            </button>
            <p style={{ fontSize: "0.75rem", margin: "8px 0 0" }}>
              {charted
                ? "This waypoint is already charted — the machine stays open either way. A call you can be wrong about is still the lesson."
                : "The machine stays untouched until you commit — a call you can be wrong about is the lesson."}
            </p>
          </>
        )}
      </section>
      <fieldset
        disabled={locked}
        aria-label={locked ? "Lab locked until you commit your prediction" : undefined}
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
  readingBench = false,
  realLabel,
  accent,
  savedPrediction: savedProp,
  charted: chartedProp,
  onPredictionCommit: onCommitProp,
  children,
}: LabShellProps) {
  const record = useContext(PredictionRecordContext);
  const savedPrediction = savedProp ?? record.savedPrediction ?? null;
  const charted = chartedProp ?? record.charted ?? false;
  const onPredictionCommit = onCommitProp ?? record.onPredictionCommit;
  const prediction = parsePrediction(lab);
  const onMachineUsed = useContext(MachineUseContext);
  const [tier, setTier] = useState<TierInfo | null>(null);

  useEffect(() => {
    let cancelled = false;
    void probeCapabilities(realEngaged).then((probe) => {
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

  // Delegated here so all labs share one rule: pressing a button or
  // changing a control counts as use; reading, focusing and scrolling do
  // not. The gate's fieldset disables the controls until a call is
  // committed, so a locked machine cannot raise either event.
  const reportPress = (event: SyntheticEvent) => {
    const target = event.target as Element;
    if (target.closest("button:not(:disabled), [role='button']")) onMachineUsed?.();
  };
  const machine = (
    <div onClick={reportPress} onChange={() => onMachineUsed?.()}>
      {children}
    </div>
  );

  return (
    <section
      aria-label={lab.title}
      className="lab-shell"
      style={{ borderTopColor: accent ?? "var(--brand)" }}
    >
      <div className="lab-title-row">
        <h3>{lab.title}</h3>
        {tier ? (
          <TierBanner tier={tier} />
        ) : (
          <p role="status" className="lab-tier">
            Checking this device’s capabilities…
          </p>
        )}
      </div>
      <p className="lab-instructions">{lab.instructions}</p>
      {prediction ? (
        <PredictionGate
          prediction={prediction}
          saved={savedPrediction}
          charted={charted}
          onCommit={(answer, passed) => {
            onPredictionCommit?.(answer, passed);
            if (readingBench) onMachineUsed?.();
          }}
        >
          {machine}
        </PredictionGate>
      ) : (
        machine
      )}
    </section>
  );
}
