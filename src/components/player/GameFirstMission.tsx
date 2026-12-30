/**
 * Game-first mission chrome (PROTOTYPE) — presentational only.
 *
 * MissionBrief: the ≤3-line brief, the mission goal, and the LIVE
 * progress readout (field orders n/3 · field notes n/5 · final test
 * state). FieldOrders: the three micro-goals as a checklist that
 * ticks itself off from the derived goal state. FieldNotes: earned
 * notes as cards in teaching order; un-earned notes appear only as
 * locked rows naming the action that earns them — their text is
 * never rendered early (the note IS the reward for the experience).
 */

import type { ReactNode } from "react";
import type { FieldNote, MicroGoalState } from "./game-first";
import { FIELD_NOTES, FIELD_ORDERS, microGoalsDone, noteUnlocked } from "./game-first";
import { LatexMath } from "./Latex";

export type FinalTestState = "not-taken" | "attempted" | "proved";

const FINAL_TEST_LABEL: Record<FinalTestState, string> = {
  "not-taken": "awaiting your survey",
  attempted: "taken — not yet proved",
  proved: "proved ✓",
};

export function MissionBrief({
  goals,
  finalTest,
}: {
  goals: MicroGoalState;
  finalTest: FinalTestState;
}) {
  const orders = microGoalsDone(goals);
  const notes = FIELD_NOTES.filter((n) => noteUnlocked(n, goals, finalTest !== "not-taken")).length;
  return (
    <section
      aria-labelledby="mission-title"
      className="mt-4 rounded-[var(--radius-card)] border-2 border-[var(--accent)] bg-[var(--surface)] p-4"
    >
      <h2 id="mission-title" className="font-display text-[1.15rem] font-bold">
        Mission — nobody has checked how it reads
      </h2>
      <p className="mt-2 leading-relaxed">
        The coast's machine talks, but nobody has verified how it reads — its continuations are
        taken on faith. Your orders: work the machine yourself, call its next move before it
        makes it, then prove its behaviour in the final test.
      </p>
      <p className="mt-2 font-display font-bold">
        Mission goal — chart Waypoint 1: finish the three field orders, earn the field notes,
        prove the final test, press your seal.
      </p>
      <p
        role="status"
        className="mt-3 font-mono text-[0.8rem] uppercase tracking-[0.04em] text-inkmuted"
      >
        Field orders {orders}/3 · Field notes {notes}/{FIELD_NOTES.length} · Final test:{" "}
        {FINAL_TEST_LABEL[finalTest]}
      </p>
    </section>
  );
}

export function FieldOrders({ goals }: { goals: MicroGoalState }) {
  return (
    <section aria-labelledby="orders-title" className="mt-6">
      <h2 id="orders-title" className="font-display text-[1.15rem] font-bold">
        Field orders
      </h2>
      <ul className="mt-2 space-y-2">
        {FIELD_ORDERS.map((order, i) => {
          const done = goals[order.id];
          return (
            <li
              key={order.id}
              className={`rounded-[var(--radius-instrument)] border px-4 py-3 ${
                done ? "border-[var(--accent)]" : "border-[var(--border)]"
              }`}
            >
              <p className="font-display font-bold">
                {i + 1}. {order.title} {done ? "✓" : ""}
              </p>
              <p className="mt-0.5 text-sm text-inkmuted">
                {done ? "Order complete." : order.instruction}
              </p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function FieldNotes({
  goals,
  finalTestAttempted,
  formulaLatex,
  dialFigures,
}: {
  goals: MicroGoalState;
  finalTestAttempted: boolean;
  /** The level's own chain-rule formula (from its concept blocks), shown with its note. */
  formulaLatex?: string;
  /** The level's concept figures: they show the dial, so they are earned with its note. */
  dialFigures?: ReactNode;
}) {
  return (
    <section aria-labelledby="notes-title" className="mt-8">
      <h2 id="notes-title" className="font-display text-[1.3rem] font-bold">
        Field notes — earned by playing
      </h2>
      <div className="mt-3 space-y-3">
        {FIELD_NOTES.map((note: FieldNote, i) => {
          const earned = noteUnlocked(note, goals, finalTestAttempted);
          if (!earned) {
            return (
              <p
                key={note.id}
                className="rounded-[var(--radius-instrument)] border border-dashed border-[var(--border)] px-4 py-3 font-mono text-[0.8rem] uppercase tracking-[0.04em] text-inkmuted"
              >
                Field note {i + 1} — not yet earned · {note.earnsFrom}
              </p>
            );
          }
          return (
            <article
              key={note.id}
              className="rounded-[var(--radius-instrument)] border border-[var(--accent)] bg-[var(--surface)] px-4 py-3"
            >
              <h3 className="font-display font-bold">
                Field note {i + 1} — {note.title}
              </h3>
              <p className="mt-1 leading-relaxed">{note.body}</p>
              {note.id === "dial" && dialFigures}
              {note.id === "chain-rule" && formulaLatex && (
                <div className="mt-2">
                  <LatexMath latex={formulaLatex} />
                </div>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}
