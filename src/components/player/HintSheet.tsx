/**
 * HintSheet — the field-note sheet (M1-T8, design-system §8.10, M-04).
 *
 * The frame string (panel R2, Narrative Finding 3) sits above every
 * note: it names the previous cartographer AND carries M1-14's price
 * honesty sentence. Tiers are bought in order through the engine
 * (Builder B's purchaseHint owns charging + the §7.4 waiver); this
 * sheet is presentational — it renders what progress says is owned
 * and asks the page to buy the next tier.
 *
 * Faded hints (M1-7): Tier 2/3 notes are completion problems — the
 * content blanks the final step with a ⟦ ___ ⟧ marker. The sheet
 * renders each blank as a fill-in the learner completes themselves.
 * Content carries no answer key for the blanks, so the fill-ins are
 * deliberately UNGRADED: the effort is the retrieval practice, and
 * nothing here pretends to check them (gap flagged in the T8 report).
 *
 * The waiver is stated before purchase, in plain words, whenever the
 * learner cannot afford the next tier: the note is given anyway.
 */

import { useEffect, useRef, type ReactNode } from "react";
import type { Hint } from "../../content/types";
import { hintCostForTier, nextHintTier, purchasedHintTiers } from "../../engine/hints";
import type { ProgressV1 } from "../../storage/progress";
import { HINT_FRAME } from "./player-lib";

export interface HintSheetProps {
  levelId: string;
  hints: Hint[];
  isBoss: boolean;
  progress: ProgressV1;
  /** Buy the next tier (page applies the engine purchase + persists). */
  onBuy: () => void;
}

/** Render hint text, turning each ⟦ … ⟧ blank into a fill-in input. */
function renderHintText(text: string, tier: number): ReactNode {
  const parts = text.split(/⟦[^⟧]*⟧/g);
  if (parts.length === 1) return text;
  const nodes: ReactNode[] = [];
  parts.forEach((part, i) => {
    nodes.push(<span key={`t-${i}`}>{part}</span>);
    if (i < parts.length - 1) {
      nodes.push(
        <input
          key={`b-${i}`}
          type="text"
          aria-label={`Field note tier ${tier}: fill in the blanked final step (self-check — it is not graded)`}
          placeholder="your step…"
          className="mx-1 inline-block w-36 rounded-[var(--radius-instrument)] border border-dashed border-[var(--accent)] bg-[var(--surface)] px-1.5 py-0.5 font-mono text-[0.85rem]"
        />,
      );
    }
  });
  return nodes;
}

export function HintSheet({ levelId, hints, isBoss, progress, onBuy }: HintSheetProps) {
  const owned = purchasedHintTiers(progress, levelId);
  const nextTier = nextHintTier(progress, levelId, isBoss);
  const nextCost = nextTier !== null ? hintCostForTier(nextTier, isBoss) : null;
  const nextHint = nextTier !== null ? hints.find((h) => h.tier === nextTier) : undefined;
  const waived = nextCost !== null && progress.xp < nextCost;

  // Focus (a11y M-4): buying the FINAL tier unmounts the buy button.
  // When the sheet transitions from "a tier remains" to "every note
  // read" during this mount, land focus on that closing line instead
  // of dropping it to <body>. A sheet that mounts already-complete
  // never steals focus (the previous-tier ref starts at the mounted
  // value).
  const allReadRef = useRef<HTMLParagraphElement | null>(null);
  const prevNextTierRef = useRef<number | null>(nextTier);
  useEffect(() => {
    if (prevNextTierRef.current !== null && nextTier === null && owned.length > 0) {
      allReadRef.current?.focus({ preventScroll: false });
    }
    prevNextTierRef.current = nextTier;
  }, [nextTier, owned.length]);

  return (
    <section
      aria-labelledby={`hints-${levelId}`}
      className="rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-4"
    >
      <h3 id={`hints-${levelId}`} className="font-display text-lg font-bold">
        Field notes
      </h3>
      <p className="mt-1 text-sm italic text-inkmuted">{HINT_FRAME}</p>

      {owned.length === 0 && (
        <p className="mt-3 text-sm text-inkmuted">
          No notes read yet on this survey. They are offered on demand — and a note is never the
          only way through.
        </p>
      )}

      <ol className="mt-3 space-y-3">
        {owned.map((tier) => {
          const hint = hints.find((h) => h.tier === tier);
          if (!hint) return null;
          return (
            <li
              key={tier}
              className="rounded-[var(--radius-instrument)] border border-[var(--border)] px-3 py-2"
            >
              <p className="font-mono text-[0.7rem] font-bold uppercase tracking-[0.06em] text-[var(--accent)]">
                Field note {tier} · read
              </p>
              <p className="mt-1 leading-relaxed">{renderHintText(hint.text, tier)}</p>
            </li>
          );
        })}
      </ol>

      {nextTier !== null && nextHint && (
        <div className="mt-4 border-t border-[var(--border)] pt-3">
          <p className="font-mono text-[0.8rem]">
            Field note {nextTier} — {waived ? "free" : `${nextCost} XP`}
            {waived && " — you're out of XP, so the note is given anyway. A broke surveyor is never locked out of help."}
          </p>
          <button
            type="button"
            onClick={onBuy}
            className="mt-2 rounded-[var(--radius-instrument)] border-2 border-[var(--accent)] px-4 py-2 font-display font-bold text-[var(--accent)]"
          >
            Read field note {nextTier}
            {waived ? " (free)" : ` — ${nextCost} XP`}
          </button>
        </div>
      )}
      {nextTier === null && owned.length > 0 && (
        <p ref={allReadRef} tabIndex={-1} className="mt-3 font-mono text-[0.8rem] text-inkmuted">
          Every note on this route has been read.
        </p>
      )}
    </section>
  );
}
