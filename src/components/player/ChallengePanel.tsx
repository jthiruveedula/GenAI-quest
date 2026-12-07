/**
 * ChallengePanel — answer, submit, verdict (M1-T8).
 *
 * Owns the answer surface for one GraderSpec and the grading moment:
 * submit → grade(spec, submission) → the caller records the attempt
 * with the engine (this component never touches progress itself).
 * Verdicts render the graders' labelled feedback — messages, never
 * raw ids — inside an aria-live region, and focus moves to the
 * verdict so keyboard and screen-reader users land on the result.
 * Retry is live immediately; there is no attempt cap, ever.
 *
 * Motion (M1-07): the verdict block arrives with the Trace settle on
 * a transform (named vocabulary only); under reduced motion it simply
 * appears — the delta is the text, which never auto-dismisses.
 */

import { useRef, useState } from "react";
import type { GraderSpec, GradeResult } from "../../graders/types";
import { grade } from "../../graders/grade";
import { SETTLE } from "../../labs/motion";
import { AnswerSurface, type SetMatchCandidate } from "./AnswerSurface";
import { answerReady, initialAnswer, toSubmission } from "./player-lib";

/**
 * The challenge outcome already on record in the save (v1.0.1,
 * defect 4). Supplied by the player ONLY for results banked before
 * this session — an in-session pass keeps the live verdict instead.
 */
export interface PriorChallengeResult {
  passed: boolean;
  bestScore01: number;
  attempts: number;
}

export interface ChallengePanelProps {
  /** Stable seed for the initial answer (level id) — also remount identity. */
  seedKey: string;
  prompt: string;
  spec: GraderSpec;
  artefactLabel: string;
  passXp: number;
  candidates?: SetMatchCandidate[];
  /** Latest lab state (the submission for state-predicate challenges). */
  labState?: unknown;
  reducedMotion: boolean;
  /** Called with every graded result, pass or fail, from the submit handler. */
  onGraded: (result: GradeResult) => void;
  submitLabel?: string;
  /**
   * The recorded result from an earlier expedition. When it is a
   * pass, the panel presents that completed state — score, attempts,
   * and a deliberate Replay affordance — instead of a silently
   * cleared answer surface. Replays re-grade through the same
   * onGraded path; the engine keeps XP banked and lets the grade rise.
   */
  priorResult?: PriorChallengeResult | null;
}

export function ChallengePanel({
  seedKey,
  prompt,
  spec,
  artefactLabel,
  passXp,
  candidates,
  labState,
  reducedMotion,
  onGraded,
  submitLabel = "Submit survey",
  priorResult = null,
}: ChallengePanelProps) {
  const [answer, setAnswer] = useState<unknown>(() => initialAnswer(spec, seedKey));
  const [verdict, setVerdict] = useState<GradeResult | null>(null);
  const [replaying, setReplaying] = useState(false);
  const verdictRef = useRef<HTMLDivElement | null>(null);

  const ready = answerReady(spec, answer, labState);

  const submit = () => {
    if (!ready) return;
    const result = grade(spec, toSubmission(spec, answer, labState));
    setVerdict(result);
    onGraded(result);
    // Land the learner on the verdict (focus follows the action).
    requestAnimationFrame(() => verdictRef.current?.focus({ preventScroll: false }));
  };

  // Completed state (v1.0.1 defect 4): a pass banked on an earlier
  // expedition is PRESENTED — never silently cleared. The interactive
  // surface returns only through the deliberate Replay button (or
  // once a fresh verdict exists in this session).
  if (priorResult?.passed && !replaying && verdict === null) {
    return (
      <div>
        <p className="leading-relaxed">{prompt}</p>
        <p className="mt-1 font-mono text-[0.75rem] uppercase tracking-[0.04em] text-inkmuted">
          Artefact: {artefactLabel} · Reward {passXp} XP · No attempt cap
        </p>
        <div
          role="status"
          className="mt-4 rounded-[var(--radius-instrument)] border border-[var(--border)] bg-[var(--surface)] px-4 py-3"
        >
          <p className="font-display text-lg font-bold">Survey proved on an earlier expedition.</p>
          <p className="mt-1 font-mono text-[0.8rem] text-inkmuted">
            Best score {(priorResult.bestScore01 * 100).toFixed(0)}% · {priorResult.attempts}{" "}
            attempt{priorResult.attempts === 1 ? "" : "s"} on record · XP banked at the first pass
          </p>
          <p className="mt-2 text-sm text-inkmuted">
            Replaying can raise the survey grade; it never earns the XP twice.
          </p>
          <button
            type="button"
            onClick={() => setReplaying(true)}
            className="mt-3 rounded-[var(--radius-instrument)] border-2 border-[var(--accent)] px-4 py-2 font-display font-bold text-[var(--accent)]"
          >
            Replay the challenge
          </button>
        </div>
      </div>
    );
  }

  return (
    <div>
      <p className="leading-relaxed">{prompt}</p>
      <p className="mt-1 font-mono text-[0.75rem] uppercase tracking-[0.04em] text-inkmuted">
        Artefact: {artefactLabel} · Reward {passXp} XP · No attempt cap
      </p>
      {priorResult && !priorResult.passed && priorResult.attempts > 0 && (
        <p role="status" className="mt-2 font-mono text-[0.8rem] text-inkmuted">
          On record: {priorResult.attempts} attempt{priorResult.attempts === 1 ? "" : "s"} · best
          score {(priorResult.bestScore01 * 100).toFixed(0)}% — the survey is still open.
        </p>
      )}
      <div className="mt-4">
        <AnswerSurface
          spec={spec}
          value={answer}
          onChange={(v) => {
            setAnswer(v);
            setVerdict(null);
          }}
          idPrefix={seedKey}
          candidates={candidates}
          hasLabState={labState !== undefined}
          prompt={prompt}
        />
      </div>
      <button
        type="button"
        onClick={submit}
        disabled={!ready}
        className="mt-4 rounded-[var(--radius-instrument)] bg-[var(--brand)] px-5 py-2.5 font-display font-bold text-[var(--on-brand)] disabled:opacity-50"
      >
        {submitLabel}
      </button>

      {verdict && (
        <div
          ref={verdictRef}
          tabIndex={-1}
          role="status"
          aria-live="polite"
          className="mt-5 rounded-[var(--radius-instrument)] border border-[var(--border)] bg-[var(--surface)] px-4 py-3 outline-none"
          style={
            reducedMotion
              ? undefined
              : { animation: `gq-player-verdict ${SETTLE.durationMs}ms ${SETTLE.easing}` }
          }
        >
          <p className="font-display text-lg font-bold">
            {verdict.pass ? "Survey proved." : "Not yet — the annotation is in the margin."}
          </p>
          {verdict.feedback.length > 0 ? (
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
              {verdict.feedback.map((f, i) => (
                <li key={`${f.key}-${i}`}>{f.message}</li>
              ))}
            </ul>
          ) : (
            <p className="mt-1 font-mono text-[0.8rem] text-inkmuted">
              Score {(verdict.score01 * 100).toFixed(0)}% — every check green.
            </p>
          )}
          {!verdict.pass && (
            <p className="mt-2 text-sm text-inkmuted">
              Adjust the artefact and submit again — retries are free and unlimited.
            </p>
          )}
          <style>{`@keyframes gq-player-verdict { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: translateY(0); } }`}</style>
        </div>
      )}
    </div>
  );
}
