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
}: ChallengePanelProps) {
  const [answer, setAnswer] = useState<unknown>(() => initialAnswer(spec, seedKey));
  const [verdict, setVerdict] = useState<GradeResult | null>(null);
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

  return (
    <div>
      <p className="leading-relaxed">{prompt}</p>
      <p className="mt-1 font-mono text-[0.75rem] uppercase tracking-[0.04em] text-inkmuted">
        Artefact: {artefactLabel} · Reward {passXp} XP · No attempt cap
      </p>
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
