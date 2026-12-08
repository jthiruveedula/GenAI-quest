/**
 * Mission chrome — presentational, config-driven (rebuild Wave 1).
 *
 * MissionBrief: the ≤3-line brief, the mission goal, the honest
 * stakes, and the LIVE progress readout (field orders n/N · field
 * notes n/N · final test state). FieldOrders: the mission's
 * micro-goals as a checklist that ticks itself off from the derived
 * goal state. FieldNotes: earned notes in teaching order; un-earned
 * notes appear only as locked rows naming the action that earns
 * them — their text is never rendered early (the note IS the reward
 * for the experience).
 *
 * The prototype shipped these for L1 with hard-coded content; the
 * rebuild drives them from mission-config.ts so every level's
 * mission renders through the same chrome.
 */

import type {
  MissionConfig,
  MissionGoals,
  MissionNote,
} from "./mission-config";
import { missionGoalsDone, missionNoteUnlocked } from "./mission-config";
import { LatexMath } from "./Latex";

export type FinalTestState = "not-taken" | "attempted" | "proved";

const FINAL_TEST_LABEL: Record<FinalTestState, string> = {
  "not-taken": "awaiting your survey",
  attempted: "taken — not yet proved",
  proved: "proved ✓",
};

export function MissionBrief({
  config,
  goals,
  finalTest,
}: {
  config: MissionConfig;
  goals: MissionGoals;
  finalTest: FinalTestState;
}) {
  const orders = missionGoalsDone(config, goals);
  const notes = config.notes.filter((n) =>
    missionNoteUnlocked(config, n, goals, finalTest !== "not-taken"),
  ).length;
  return (
    <section
      aria-labelledby="mission-title"
      className="gq-scene-panel mt-4 rounded-[var(--radius-card)] p-4"
    >
      <h2 id="mission-title" className="font-display text-[1.15rem] font-bold">
        {config.briefTitle}
      </h2>
      <p className="mt-2 leading-relaxed">{config.brief}</p>
      <p className="mt-2 font-display font-bold">{config.goalLine}</p>
      <p className="mt-2 text-sm text-inkmuted">{config.stakesLine}</p>
      <p
        role="status"
        className="mt-3 font-mono text-[0.8rem] uppercase tracking-[0.04em] text-inkmuted"
      >
        Field orders {orders}/{config.orders.length} · Field notes {notes}/
        {config.notes.length} · Final test: {FINAL_TEST_LABEL[finalTest]}
      </p>
    </section>
  );
}

export function FieldOrders({
  config,
  goals,
}: {
  config: MissionConfig;
  goals: MissionGoals;
}) {
  return (
    <section aria-labelledby="orders-title" className="mt-6">
      <h2 id="orders-title" className="font-display text-[1.15rem] font-bold">
        Field orders
      </h2>
      <ul className="mt-2 space-y-2">
        {config.orders.map((order, i) => {
          const done = goals[order.id] === true;
          return (
            <li
              key={order.id}
              className={`rounded-[var(--radius-instrument)] border px-4 py-3 ${
                done
                  ? "gq-order-done border-[var(--accent)]"
                  : "border-[var(--border)]"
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
  config,
  goals,
  finalTestAttempted,
  formulaLatex,
}: {
  config: MissionConfig;
  goals: MissionGoals;
  finalTestAttempted: boolean;
  /** The level's own formula (from its concept blocks), shown with its flagged note. */
  formulaLatex?: string;
}) {
  return (
    <section aria-labelledby="notes-title" className="mt-8">
      <h2 id="notes-title" className="font-display text-[1.3rem] font-bold">
        Field notes — earned by playing
      </h2>
      <div className="mt-3 space-y-3">
        {config.notes.map((note: MissionNote, i) => {
          const earned = missionNoteUnlocked(
            config,
            note,
            goals,
            finalTestAttempted,
          );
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
              className="gq-scene-panel gq-note-in rounded-[var(--radius-instrument)] px-4 py-3"
            >
              <h3 className="font-display font-bold">
                Field note {i + 1} — {note.title}
              </h3>
              <p className="mt-1 leading-relaxed">{note.body}</p>
              {note.formula === true && formulaLatex && (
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
