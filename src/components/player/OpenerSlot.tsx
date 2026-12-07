/**
 * OpenerSlot — the retrieval opener at the head of a level (M1-6).
 *
 * A 60-second micro-challenge on NEW surface data from an earlier
 * level's concepts. The page gates presentation with the engine's
 * shouldPresentOpener (source charted?) and records the outcome with
 * recordOpenerOutcome; this slot owns only the question, one graded
 * attempt, and the verdict. Correct banks the review bonus through
 * the engine (the page reports what was actually awarded); a miss is
 * annotated and the level proceeds — an opener is never a gate.
 */

import { useRef, useState } from "react";
import { grade } from "../../graders/grade";
import { AnswerSurface } from "./AnswerSurface";
import { answerReady, initialAnswer, toSubmission, type OpenerConfig } from "./player-lib";

export interface OpenerSlotProps {
  opener: OpenerConfig;
  /** Title of the level the opener retrieves from (for the framing line). */
  sourceTitle?: string;
  /**
   * Record the outcome with the engine; returns the XP actually
   * awarded (0 when the daily bonus was already paid for the concept).
   */
  onAnswer: (correct: boolean) => number;
}

export function OpenerSlot({ opener, sourceTitle, onAnswer }: OpenerSlotProps) {
  const [answer, setAnswer] = useState<unknown>(() => initialAnswer(opener.grader, opener.id));
  const [outcome, setOutcome] = useState<{ correct: boolean; xpAwarded: number } | null>(null);
  const recordedRef = useRef(false);
  const outcomeRef = useRef<HTMLDivElement | null>(null);

  const ready = answerReady(opener.grader, answer, undefined);

  const submit = () => {
    if (!ready || recordedRef.current) return;
    recordedRef.current = true;
    const result = grade(opener.grader, toSubmission(opener.grader, answer, undefined));
    const xpAwarded = onAnswer(result.pass);
    setOutcome({ correct: result.pass, xpAwarded });
    // The submit button unmounts with the outcome (a11y M-4): land
    // focus on the outcome block, the ChallengePanel verdict pattern,
    // instead of dropping it to <body>.
    requestAnimationFrame(() => outcomeRef.current?.focus({ preventScroll: false }));
  };

  return (
    <section
      aria-labelledby={`opener-${opener.id}`}
      className="rounded-[var(--radius-card)] border border-dashed border-[var(--accent)] bg-[var(--surface)] p-4"
    >
      <h2 id={`opener-${opener.id}`} className="font-display text-lg font-bold">
        Retrieval opener
      </h2>
      <p className="mt-1 text-sm text-inkmuted">
        Sixty seconds, from memory
        {sourceTitle ? ` — this reaches back to ${sourceTitle}` : ""}. A miss never blocks the
        survey; a hit banks {opener.xpBonus} XP of review bonus, once per concept per day.
      </p>
      <p className="mt-3 leading-relaxed">{opener.prompt}</p>

      {outcome === null ? (
        <>
          <div className="mt-3">
            <AnswerSurface
              spec={opener.grader}
              value={answer}
              onChange={setAnswer}
              idPrefix={opener.id}
              prompt={opener.prompt}
            />
          </div>
          <button
            type="button"
            onClick={submit}
            disabled={!ready}
            className="mt-3 rounded-[var(--radius-instrument)] border-2 border-[var(--accent)] px-4 py-2 font-display font-bold text-[var(--accent)] disabled:opacity-50"
          >
            Answer the opener
          </button>
        </>
      ) : (
        <div ref={outcomeRef} tabIndex={-1} role="status" aria-live="polite" className="mt-3">
          <p className="font-display font-bold">
            {outcome.correct
              ? `Retrieved. ${outcome.xpAwarded > 0 ? `+${outcome.xpAwarded} XP review bonus banked.` : "Bonus already banked for this concept today — the retrieval still counts."}`
              : "Not retrieved this time — the margin note is made, and the survey proceeds."}
          </p>
          {opener.note && <p className="mt-1 text-sm text-inkmuted">{opener.note}</p>}
        </div>
      )}
    </section>
  );
}
