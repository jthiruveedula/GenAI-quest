/**
 * BossArtefact — the Gatekeeper's machine, mis-set (M1-T8 + Cinematic F3).
 *
 * THE COLD OPEN: on entry the machine runs ONE visibly faulty cycle
 * BEFORE any symptom text exists on the page — the sampling dial
 * spins hot, the context bench bar overflows its window track, the
 * retry counter ticks up — and only when the cycle ends does the page
 * reveal the brief (the parent renders symptom text on
 * `onColdOpenDone`). The learner's first boss thought is "I saw what
 * it did", not "I read what's wrong."
 *
 * Reduced motion (Still Ink): no cycle — the machine is shown in its
 * mis-set state statically and the brief is present immediately; the
 * evidence survives, the performance doesn't. The cycle is skippable
 * by button at any point. Motion is transform/opacity only, on the
 * named vocabulary (SETTLE transitions); the staged readouts are
 * display state, sequenced in THREE beats inside the 560 ms
 * hero-moment budget (panel R3 A4: the earlier 5-beat × 160 ms cut
 * both overran the budget and landed faster than a first-time viewer
 * could name any single fault; the retry counter no longer ticks —
 * it repeats in the brief — so the two staged gauges get the beats).
 *
 * Accessibility (review H-1/H-2): the artefact container is ordinary
 * semantic markup — NO role="img". The gauges and pipeline tables
 * are the diagnostic evidence the challenge is diagnosed from; a
 * presentational wrapper would hide them (and the skip button) from
 * assistive technology. The skip button is a plain sibling control.
 *
 * After the brief, the artefact carries the fault-selection surface:
 * one checkbox per option the grader names, planted faults and wrong
 * options alike, LABELS only — fault descriptions are
 * revealed after the pass (`revealed`), per the content's own rule
 * ("The fault descriptions are revealed after you pass").
 */

import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Level } from "../../content/types";
import { SETTLE } from "../../labs/motion";
import { parseBossFaults, parsePipelineState, setMatchItems } from "./player-lib";
import "./desk.css";

export interface BossArtefactProps {
  level: Level;
  reducedMotion: boolean;
  /** True when the cold open should not run (replay / already passed). */
  startOpen?: boolean;
  /** Fault ids currently selected (page-owned; grading happens there). */
  selected: string[];
  onToggle: (faultId: string, checked: boolean) => void;
  /** Show fault descriptions (only after a pass). */
  revealed: boolean;
  /** Selection enabled (boss gate open and brief reached). */
  interactive: boolean;
  onColdOpenDone: () => void;
  /** Sits under the checklist in its column: submit and verdict. */
  footer?: ReactNode;
}

interface Gauges {
  temperature?: number;
  stuffedTokens?: number;
  windowTokens?: number;
  maxRetries?: number;
}

function readGauges(level: Level): Gauges {
  const cfg = level.lab.config as Record<string, unknown>;
  const state = cfg.pipelineState as Record<string, Record<string, unknown>> | undefined;
  if (!state) return {};
  const num = (v: unknown): number | undefined =>
    typeof v === "number" && Number.isFinite(v) ? v : undefined;
  return {
    temperature: num(state.sampling?.temperature),
    stuffedTokens: num(state.context?.stuffedTokens),
    windowTokens: num(state.context?.windowTokens),
    maxRetries: num(state.retryWrapper?.maxRetries),
  };
}

/** Three beats × 180 ms = 540 ms — inside the 560 ms hero budget (R3 A4). */
const CYCLE_BEAT_MS = 180;
const CYCLE_BEATS = 3;

export function BossArtefact({
  level,
  reducedMotion,
  startOpen = false,
  selected,
  onToggle,
  revealed,
  interactive,
  onColdOpenDone,
  footer,
}: BossArtefactProps) {
  const skipCycle = reducedMotion || startOpen;
  const [phase, setPhase] = useState<"cycle" | "brief">(skipCycle ? "brief" : "cycle");
  const [beat, setBeat] = useState(0);
  const doneRef = useRef(false);

  const sections = parsePipelineState(level);
  const faults = parseBossFaults(level);
  const { grader } = level.challenge;
  const options = grader.kind === "set-match" ? setMatchItems(grader) : faults;
  const descriptions = new Map(faults.map((f) => [f.id, f.description]));
  const gauges = readGauges(level);

  const finishCycle = () => {
    if (doneRef.current) return;
    doneRef.current = true;
    setPhase("brief");
    onColdOpenDone();
  };

  useEffect(() => {
    if (phase !== "cycle") {
      if (skipCycle && !doneRef.current) {
        doneRef.current = true;
        onColdOpenDone();
      }
      return;
    }
    if (beat >= CYCLE_BEATS) {
      const t = setTimeout(finishCycle, CYCLE_BEAT_MS);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => setBeat((b) => b + 1), CYCLE_BEAT_MS);
    return () => clearTimeout(t);
    // finishCycle is stable enough for this staged sequence.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, beat, skipCycle]);

  // Faulty-cycle readout values: the two staged gauges misbehave in
  // three beats, then settle on the artefact's real (mis-set) state.
  // The retry counter does NOT tick (R3 A4) — it stands at its real
  // value from the first frame; the brief repeats it in words.
  const cycleTemp =
    phase === "brief" || gauges.temperature === undefined
      ? gauges.temperature
      : [1.1, 1.6, gauges.temperature][Math.min(beat, CYCLE_BEATS - 1)];
  const benchRatio =
    gauges.stuffedTokens !== undefined && gauges.windowTokens
      ? gauges.stuffedTokens / gauges.windowTokens
      : null;
  const cycleBench =
    phase === "brief" || benchRatio === null
      ? benchRatio
      : [0.72, 0.98, benchRatio][Math.min(beat, CYCLE_BEATS - 1)];
  const cycleRetries = gauges.maxRetries;

  return (
    <div className="gq-boss-report">
      <div>
      <div>
        <p className="font-mono text-[0.7rem] uppercase tracking-[0.06em] text-inkmuted">
          {phase === "cycle" ? "The machine is running…" : "The machine, as found"}
        </p>

        {/* The gauges: dials you can watch misbehave. */}
        <div className="gq-evidence-gauges">
          {gauges.temperature !== undefined && (
            <div>
              <p className="font-mono text-[0.7rem] uppercase text-inkmuted">Sampling dial</p>
              <p className="font-mono text-xl font-bold" aria-live="off">
                T = {cycleTemp?.toFixed(1)}
              </p>
              <p className="text-[0.75rem] text-inkmuted">for factual policy answers</p>
            </div>
          )}
          {benchRatio !== null && (
            <div>
              <p className="font-mono text-[0.7rem] uppercase text-inkmuted">Context bench</p>
              <div
                aria-hidden="true"
                className="mt-2 h-3 overflow-hidden rounded bg-[var(--border)]"
              >
                <div
                  className="h-full origin-left bg-[var(--accent)]"
                  style={{
                    transform: `scaleX(${Math.min(cycleBench ?? 0, 1.3)})`,
                    transition: reducedMotion
                      ? undefined
                      : `transform ${SETTLE.drawDurationMs}ms ${SETTLE.easing}`,
                  }}
                />
              </div>
              <p className="mt-1 font-mono text-[0.8rem]">
                {gauges.stuffedTokens?.toLocaleString()} / {gauges.windowTokens?.toLocaleString()} tokens
              </p>
            </div>
          )}
          {gauges.maxRetries !== undefined && (
            <div>
              <p className="font-mono text-[0.7rem] uppercase text-inkmuted">Retry wrapper</p>
              <p className="font-mono text-xl font-bold">{cycleRetries} retries</p>
              <p className="text-[0.75rem] text-inkmuted">each re-sends the whole bench</p>
            </div>
          )}
        </div>

        {/* The full pipeline state, as mono instrument readouts. */}
        <div className="gq-evidence-sections">
          {sections.map((section) => (
            <div key={section.key}>
              <p className="font-mono text-[0.7rem] font-bold uppercase tracking-[0.05em]">
                {section.title}
              </p>
              <dl className="mt-1 space-y-0.5 font-mono text-[0.78rem]">
                {section.rows.map((row) => (
                  <div key={row.key} className="flex gap-2">
                    <dt className="shrink-0 text-inkmuted">{row.key}:</dt>
                    <dd className="break-words">{row.value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          ))}
        </div>

      </div>

      {/* The skip control is a sibling AFTER the artefact display —
          never inside a labelled region (a11y H-2). */}
      {phase === "cycle" && (
        <button
          type="button"
          onClick={finishCycle}
          className="gq-button-quiet mt-3"
        >
          Skip the cold open →
        </button>
      )}

      {phase === "brief" && (
        <p role="status" aria-live="polite" className="sr-only">
          The machine has run its cycle. The survey brief follows.
        </p>
      )}

      </div>

      {/* Fault selection — the challenge surface over the artefact. The
          column exists from the first frame so nothing shifts sideways. */}
      <div className="gq-boss-column">
      <div className="gq-boss-sticky">
      {phase === "brief" && interactive && options.length > 0 && (
        <fieldset>
          <legend className="font-display text-lg font-bold">
            Fault report{" "}
            <span className="font-mono text-[0.8rem] font-normal text-inkmuted">
              · {selected.length} marked, {faults.length} planted
            </span>
            {/* The legend carries the actual challenge prompt (a11y
                M-3): a screen-reader learner entering this group hears
                the question it answers, not just its name. */}
            <span className="sr-only"> — {level.challenge.prompt}</span>
          </legend>
          <div className="mt-2">
            {options.map((option) => (
              <div key={option.id} className="gq-fault">
                <label>
                  <input
                    type="checkbox"
                    checked={selected.includes(option.id)}
                    onChange={(e) => onToggle(option.id, e.target.checked)}
                  />
                  <span className="font-medium">{option.label}</span>
                </label>
                {revealed && descriptions.get(option.id) && (
                  <p className="pb-2 pl-9 text-sm leading-relaxed text-inkmuted">
                    {descriptions.get(option.id)}
                  </p>
                )}
              </div>
            ))}
          </div>
        </fieldset>
      )}
      {phase === "brief" && interactive && footer}
      </div>
      </div>
    </div>
  );
}
