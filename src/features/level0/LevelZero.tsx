/**
 * Level 0 — the landing IS a playable machine (panel M1-5).
 *
 * A fresh visitor's first screen accepts text input within one tap:
 * the real Sorting Machine (the tokenizer lab itself, T9's machine)
 * with a discovery counter over six input classes. Three discoveries
 * open the road into Waypoint 1 with the machine's behaviour already
 * in the learner's hands. No account, no install, no export prompt,
 * no XP — Level 0 writes nothing to the save; it is the doorway, not
 * a waypoint.
 *
 * Motion: the playground has no animation of its own — state changes
 * are instant text updates, which is the reduced-motion form by
 * construction.
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import type { Lab } from "../../content/types";
import { LazyLab } from "../../labs/registry";
import { labStatesEqual } from "../../labs/shared/emit-guard";
import { ViewTransitionLink } from "../../components/ViewTransitionLink";
import {
  detectDiscoveries,
  DISCOVERIES_TO_UNLOCK,
  DISCOVERY_INFO,
  DISCOVERY_ORDER,
  type DiscoveryId,
} from "./discoveries";

const LEVEL_ZERO_LAB: Lab = {
  labType: "tokenizer",
  title: "The Sorting Machine — break it",
  instructions:
    "Feed the machine any text you like. Watch how it cuts: pieces, not words, are what a language model actually reads.",
  completableOffline: true,
  config: {
    simulatedDataLabel: "Real GPT-2 tokenizer — the machine from Waypoint 2, on loan",
    starterText: "ChatGPT doesn't read words.",
  },
};

interface LabEmission {
  text?: string;
  tokenCount?: number;
  tokenizer?: string;
}

export function LevelZero({ firstLevelPath }: { firstLevelPath: string }) {
  const [emission, setEmission] = useState<LabEmission>({});
  // Stable, equality-guarded lab consumer (P0 fix — the inline arrow
  // that used to sit on LazyLab was a new identity every render and
  // re-fired the lab's emit effect; see labs/shared/emit-guard.ts).
  const handleEmission = useCallback((s: unknown) => {
    setEmission((prev) => (labStatesEqual(prev, s) ? prev : (s as LabEmission)));
  }, []);
  const [stamped, setStamped] = useState<ReadonlySet<DiscoveryId>>(new Set());

  const text = emission.text ?? "";
  const live = useMemo(() => detectDiscoveries(text), [text]);

  // A discovery, once made, stays stamped for the session.
  useEffect(() => {
    setStamped((prev) => {
      const next = new Set(prev);
      for (const id of live) next.add(id);
      return next.size === prev.size ? prev : next;
    });
  }, [live]);
  const all = stamped;

  const unlocked = all.size >= DISCOVERIES_TO_UNLOCK;
  const chars = text.length;
  const tokens = emission.tokenCount ?? 0;

  return (
    <section
      aria-labelledby="level-zero-title"
      className="contour mt-6 overflow-hidden rounded-[var(--radius-card)] border-2 border-[var(--accent)] bg-[var(--surface)] p-4 sm:p-6"
    >
      <div className="relative">
        <p className="font-mono text-[0.75rem] uppercase tracking-[0.04em] text-[var(--accent)]">
          Level 0 — before the first waypoint
        </p>
        <h2 id="level-zero-title" className="mt-1 font-display text-[1.6rem] font-bold leading-[1.15]">
          Break the tokenizer
        </h2>
        <p className="mt-2 max-w-[65ch] leading-relaxed">
          This machine cuts text into pieces — tokens — and pieces are all a
          language model ever reads. Feed it something strange. Stamp{" "}
          {DISCOVERIES_TO_UNLOCK} discoveries and the road to Waypoint 1
          opens.
        </p>

        <div className="mt-4">
          <LazyLab lab={LEVEL_ZERO_LAB} onStateChange={handleEmission} />
        </div>

        <p className="mt-3 font-mono text-sm" role="status">
          {chars} characters → {tokens} tokens
          {chars > 0 && tokens > 0
            ? ` · ${(chars / Math.max(1, tokens)).toFixed(1)} characters per piece — APIs bill by the piece, never by the word`
            : ""}
        </p>

        <ul className="mt-4 grid gap-2 sm:grid-cols-2" aria-label="Discoveries">
          {DISCOVERY_ORDER.map((id) => {
            const info = DISCOVERY_INFO[id];
            const made = all.has(id);
            return (
              <li
                key={id}
                className={`rounded-[var(--radius-instrument)] border px-3 py-2 ${
                  made ? "border-[var(--accent)]" : "border-dashed border-[var(--border)]"
                }`}
              >
                <span className="font-mono text-[0.75rem] font-bold uppercase tracking-[0.05em]">
                  {made ? "Stamped ✓" : "Unstamped"} · {info.label}
                </span>
                {made && <span className="mt-1 block text-sm leading-relaxed">{info.reaction}</span>}
              </li>
            );
          })}
        </ul>

        <p className="mt-3 font-mono text-[0.8rem] text-inkmuted" role="status">
          Discoveries: {all.size} of {DISCOVERY_ORDER.length} · {DISCOVERIES_TO_UNLOCK} opens the
          road
        </p>

        {unlocked ? (
          <div className="mt-4 rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--bg)] p-4">
            <p className="font-display text-lg font-bold">
              The machine is already less mysterious than it was a minute ago.
            </p>
            <p className="mt-1 text-sm text-inkmuted">
              Waypoint 1 starts the survey proper: what this machine is, and
              why it dreams in pieces.
            </p>
            <ViewTransitionLink
              to={firstLevelPath}
              className="mt-3 inline-flex min-h-11 items-center rounded-[var(--radius-card)] bg-[var(--brand)] px-5 text-sm font-semibold text-[var(--on-brand)]"
            >
              Begin Waypoint 1 →
            </ViewTransitionLink>
          </div>
        ) : (
          <p className="mt-4 text-sm text-inkmuted">
            Prefer to start straight away?{" "}
            <ViewTransitionLink to={firstLevelPath} className="text-[var(--brand)] underline">
              Begin Waypoint 1
            </ViewTransitionLink>{" "}
            — the playground keeps no score and asks for nothing.
          </p>
        )}
      </div>
    </section>
  );
}

export default LevelZero;
