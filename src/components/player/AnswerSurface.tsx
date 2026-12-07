/**
 * AnswerSurface — the per-grader-kind answer input (M1-T8).
 *
 * One controlled surface per GraderSpec kind, shared by the level
 * challenge, the Surveyor's Shortcut, and the retrieval opener, so a
 * kind behaves identically everywhere it is graded:
 * - numeric: a number input with the spec's unit;
 * - multiple-choice: a radio group;
 * - sequence-match: an ordering list with Move up / Move down buttons
 *   (fully keyboard-operable; no drag-only interaction);
 * - set-match: checkboxes over the candidate items (labels, never ids);
 * - structured-output: a JSON textarea;
 * - state-predicate: no input — the submission IS the lab state, and
 *   the surface says so in plain words.
 *
 * Values are the raw surface values from player-lib (`initialAnswer`);
 * the caller converts with `toSubmission` and grades with grade().
 */

import type { GraderSpec } from "../../graders/types";

export interface SetMatchCandidate {
  id: string;
  label: string;
}

export interface AnswerSurfaceProps {
  spec: GraderSpec;
  value: unknown;
  onChange: (value: unknown) => void;
  /** Unique prefix for input ids/names (several surfaces can share a page). */
  idPrefix: string;
  /** Candidates for set-match (defaults to the spec's expected items, labelled). */
  candidates?: SetMatchCandidate[];
  /** state-predicate only: whether a lab state has been received yet. */
  hasLabState?: boolean;
  /**
   * The challenge/opener prompt. Grouped surfaces (radio/checkbox)
   * carry it in their <legend> (a11y M-3): a screen-reader learner
   * entering the group hears the actual question it answers, with the
   * generic instruction kept as the legend's tail — never the generic
   * instruction alone.
   */
  prompt?: string;
}

export function AnswerSurface({
  spec,
  value,
  onChange,
  idPrefix,
  candidates,
  hasLabState = false,
  prompt,
}: AnswerSurfaceProps) {
  switch (spec.kind) {
    case "numeric":
      return (
        <label className="block font-mono text-[0.9rem]">
          Your answer{" "}
          <input
            type="number"
            inputMode="decimal"
            value={typeof value === "string" || typeof value === "number" ? value : ""}
            onChange={(e) => onChange(e.target.value)}
            aria-label={`Answer in ${spec.unit}`}
            className="ml-1 w-36 rounded-[var(--radius-instrument)] border border-[var(--border)] bg-[var(--surface)] px-2 py-1.5"
          />{" "}
          {spec.unit}
        </label>
      );

    case "multiple-choice":
      return (
        <fieldset>
          <legend className="sr-only">
            {prompt ? `${prompt} — choose one answer` : "Choose one answer"}
          </legend>
          <div className="space-y-2">
            {spec.options.map((option, i) => (
              <label
                key={i}
                className="flex cursor-pointer items-start gap-2 rounded-[var(--radius-instrument)] border border-[var(--border)] bg-[var(--surface)] px-3 py-2"
              >
                <input
                  type="radio"
                  name={`${idPrefix}-mc`}
                  checked={value === i}
                  onChange={() => onChange(i)}
                  className="mt-1"
                />
                <span>{option}</span>
              </label>
            ))}
          </div>
        </fieldset>
      );

    case "sequence-match": {
      const order = Array.isArray(value) ? (value as string[]) : [];
      const move = (idx: number, dir: -1 | 1) => {
        const target = idx + dir;
        if (target < 0 || target >= order.length) return;
        const next = [...order];
        [next[idx], next[target]] = [next[target], next[idx]];
        onChange(next);
      };
      return (
        <ol className="space-y-2" aria-label="Your ordering — use the buttons to arrange the steps">
          {order.map((item, i) => (
            <li
              key={item}
              className="flex items-center gap-2 rounded-[var(--radius-instrument)] border border-[var(--border)] bg-[var(--surface)] px-3 py-2"
            >
              <span className="font-mono text-[0.8rem] text-inkmuted">{i + 1}.</span>
              <span className="flex-1">{item}</span>
              <button
                type="button"
                onClick={() => move(i, -1)}
                disabled={i === 0}
                aria-label={`Move "${item}" earlier`}
                className="rounded border border-[var(--border)] px-2 py-1 font-mono text-[0.75rem] disabled:opacity-40"
              >
                ↑ Up
              </button>
              <button
                type="button"
                onClick={() => move(i, 1)}
                disabled={i === order.length - 1}
                aria-label={`Move "${item}" later`}
                className="rounded border border-[var(--border)] px-2 py-1 font-mono text-[0.75rem] disabled:opacity-40"
              >
                ↓ Down
              </button>
            </li>
          ))}
        </ol>
      );
    }

    case "set-match": {
      const selected = Array.isArray(value) ? (value as string[]) : [];
      const items: SetMatchCandidate[] =
        candidates ??
        spec.expected.map((id) => ({ id, label: spec.labels?.[id] ?? id }));
      const toggle = (id: string, checked: boolean) => {
        onChange(checked ? [...selected, id] : selected.filter((x) => x !== id));
      };
      return (
        <fieldset>
          <legend className="sr-only">
            {prompt
              ? `${prompt} — select every item that belongs`
              : "Select every item that belongs"}
          </legend>
          <div className="space-y-2">
            {items.map((item) => (
              <label
                key={item.id}
                className="flex cursor-pointer items-start gap-2 rounded-[var(--radius-instrument)] border border-[var(--border)] bg-[var(--surface)] px-3 py-2"
              >
                <input
                  type="checkbox"
                  checked={selected.includes(item.id)}
                  onChange={(e) => toggle(item.id, e.target.checked)}
                  className="mt-1"
                />
                <span>{item.label}</span>
              </label>
            ))}
          </div>
        </fieldset>
      );
    }

    case "structured-output":
      return (
        <label className="block">
          <span className="font-mono text-[0.85rem]">Your JSON output</span>
          <textarea
            value={typeof value === "string" ? value : ""}
            onChange={(e) => onChange(e.target.value)}
            rows={8}
            spellCheck={false}
            className="mt-1 w-full rounded-[var(--radius-instrument)] border border-[var(--border)] bg-[var(--surface)] px-3 py-2 font-mono text-[0.85rem]"
          />
        </label>
      );

    case "state-predicate":
      return (
        <p className="rounded-[var(--radius-instrument)] border border-[var(--border)] px-3 py-2 font-mono text-[0.85rem]" role="status">
          {hasLabState
            ? "This challenge grades the machine itself: leave the lab in the state the challenge asks for, then submit."
            : "This challenge grades the machine itself — work the lab above first, then submit."}
        </p>
      );
  }
}
