/**
 * Tokenizer lab — "The Sorting Machine" (M1-T9, architecture §9.2,
 * design-system lab table: text goes in the chute; pieces drop through
 * slots sized by the merge table; piece size/count = tokens).
 *
 * Real tokenization via @huggingface/tokenizers with bundled GPT-2 (BPE)
 * and BERT (WordPiece) files; a clearly-labelled demo tokenizer is the
 * fallback when the files cannot load. Learners paste text, see the
 * split + counts, and complete predict-then-reveal tasks.
 *
 * Intent gate (Performance review, Finding 2): the real files load only
 * after the learner shows intent — focus/keystroke/pointer inside the
 * lab, or the lab scrolled into view (IntersectionObserver). Before
 * that, splits come from the demo tokenizer and say so via the result
 * label; a fresh Level 0 visitor who never touches the machine never
 * pays the 1.36 MB fetch + parse.
 *
 * Emitted state (graded by the level's challenge grader via the player):
 *   { text, tokenizer, tokenCount, tokens: string[],
 *     predictions: { [taskId]: number }, counts: { [taskId]: number } }
 * `counts[taskId]` appears only after the learner reveals that task —
 * a state-predicate grader can require e.g. predictions.t1 within
 * tolerance of counts.t1, or an exact counts value via a numeric path.
 *
 * Position bench (lab mode "token-to-vector", e.g. World 1 L3): when
 * the config carries `sentences` + `targetState`, the lab also renders
 * the positional-information bench (see positionDemo.ts) and merges
 * the derived facts into the emission — the exact paths that level's
 * state-predicate challenge checks:
 *   { positionAdded, sameTokenTwoPositions, orderSwapChangesMeaning }
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Lab } from "../../content/types";
import { SETTLE, TRACE } from "../motion";
import {
  LAB_BUTTON_STYLE,
  LAB_INPUT_STYLE,
  LAB_ROW_STYLE,
  LAB_SUMMARY_STYLE,
} from "../shared/controls";
import { LabShell } from "../shared/LabShell";
import type { LabProps } from "../shared/types";
import { useLabEmit } from "../shared/useLabEmit";
import { useMergedReducedMotion } from "../shared/useMergedReducedMotion";
import {
  computePositionDemo,
  parsePositionDemoConfig,
  type PositionDemoConfig,
} from "./positionDemo";
import {
  displayToken,
  effectiveTokenizerKind,
  fragmentFlags,
  tokenizeText,
  TOKENIZER_LABELS,
  type TokenizeResult,
  type TokenizerKind,
} from "./tokenizerEngine";

const WORLD1_ACCENT = "#96460A"; // design-system §4.2, World 1 — Ember (light ink)
const DEFAULT_TEXT = "Tokenization is not the same as splitting words!";

interface PredictTask {
  id: string;
  prompt: string;
  text: string;
  tokenizer?: TokenizerKind;
}

interface TokenizerLabConfig {
  starterText: string;
  tasks: PredictTask[];
  positionDemo: PositionDemoConfig | null;
}

function parseConfig(lab: Lab): TokenizerLabConfig {
  const raw = lab.config as Record<string, unknown>;
  const tasks: PredictTask[] = [];
  if (Array.isArray(raw.tasks)) {
    for (const t of raw.tasks) {
      if (t && typeof t === "object") {
        const o = t as Record<string, unknown>;
        if (typeof o.id === "string" && typeof o.text === "string") {
          tasks.push({
            id: o.id,
            prompt: typeof o.prompt === "string" ? o.prompt : "Predict the token count, then reveal.",
            text: o.text,
            tokenizer: o.tokenizer === "bert" || o.tokenizer === "gpt2" ? o.tokenizer : undefined,
          });
        }
      }
    }
  }
  // Authored `examples` (the predict-the-split levels, W1 L1/L2) ARE
  // predict tasks: the level's title and instructions promise
  // "predict the count, then reveal", and the bench below is the
  // machinery for it — the examples simply were never wired in, so
  // the shipped lab rendered the free machine only and the authored
  // counts sat unused. Explicit `tasks` (none in shipped content)
  // take precedence; examples fill the bench otherwise.
  if (tasks.length === 0 && Array.isArray(raw.examples)) {
    raw.examples.forEach((ex, i) => {
      if (ex && typeof ex === "object") {
        const o = ex as Record<string, unknown>;
        if (typeof o.text === "string") {
          tasks.push({
            id: `ex-${i + 1}`,
            prompt: "Predict the token count, then reveal.",
            text: o.text,
          });
        }
      }
    });
  }
  return {
    starterText: typeof raw.starterText === "string" ? raw.starterText : DEFAULT_TEXT,
    tasks,
    positionDemo: parsePositionDemoConfig(raw),
  };
}

/** The Sorting Machine: chute + sized slots, one lit slot in world accent. */
function SortingMachineSvg({ accent, reduced }: { accent: string; reduced: boolean }) {
  return (
    <svg viewBox="0 0 220 84" width="220" height="84" aria-hidden="true" focusable="false">
      {/* feed chute */}
      <polygon points="20,6 110,6 78,34 52,34" fill="none" stroke="currentColor" strokeWidth="2" />
      {/* falling piece — loops the chute while the machine is awake;
          still ink under reduced motion (the lab's own hook decides) */}
      <rect
        x="58"
        y="38"
        width="14"
        height="10"
        fill={accent}
        style={
          reduced
            ? undefined
            : {
                animation: `gq-piece-fall 1600ms ${TRACE.easing} infinite`,
                transformBox: "fill-box",
              }
        }
      />
      {/* sized slots */}
      {[0, 1, 2, 3].map((i) => (
        <g key={i}>
          <rect
            x={20 + i * 48}
            y="58"
            width={26 + i * 4}
            height="16"
            fill={i === 1 ? accent : "none"}
            stroke="currentColor"
            strokeWidth="2"
          />
        </g>
      ))}
      <text x="20" y="82" fontSize="8" fill="currentColor">
        pieces drop through slots sized by the merge table
      </text>
    </svg>
  );
}

export default function TokenizerLab({
  lab,
  onStateChange,
  initialState,
  savedPrediction,
  charted,
  onPredictionCommit,
}: LabProps) {
  const config = useMemo(() => parseConfig(lab), [lab]);
  const reducedMotion = useMergedReducedMotion();
  const restored = (initialState ?? {}) as {
    text?: string;
    predictions?: Record<string, number>;
    positionAdded?: boolean;
  };
  const [text, setText] = useState(restored.text ?? config.starterText);
  const [kind, setKind] = useState<TokenizerKind>("gpt2");
  const [result, setResult] = useState<TokenizeResult | null>(null);
  // Intent gate (Performance Finding 2): the real tokenizer files are
  // fetched + parsed ONLY once the learner shows intent — a focus,
  // keystroke or pointer press inside the lab, or the lab scrolling
  // into view. Until then every split comes from the labelled demo
  // tokenizer (see effectiveTokenizerKind), so a fresh visitor who
  // never touches the machine pays no 1.36 MB fetch/parse for it.
  const [intentArmed, setIntentArmed] = useState(false);
  const armIntent = useCallback(() => {
    setIntentArmed((prev) => (prev ? prev : true));
  }, []);
  const rootRef = useRef<HTMLDivElement | null>(null);

  // Scroll-into-view is intent too: a learner reading the lab on the
  // home route (Level 0) gets the real machine without a first tap.
  useEffect(() => {
    const el = rootRef.current;
    if (!el || typeof IntersectionObserver !== "function") return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          armIntent();
          observer.disconnect();
        }
      },
      { rootMargin: "200px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [armIntent]);
  const [predictions, setPredictions] = useState<Record<string, number>>(restored.predictions ?? {});
  const [counts, setCounts] = useState<Record<string, number>>({});
  // The position bench switch — the learner's own hand on the machine.
  const [positionAdded, setPositionAdded] = useState(restored.positionAdded ?? false);
  const demo = useMemo(
    () =>
      config.positionDemo
        ? computePositionDemo(config.positionDemo.sentences, positionAdded)
        : null,
    [config.positionDemo, positionAdded],
  );

  useEffect(() => {
    let cancelled = false;
    // Unarmed → "demo" (no fetch, no parse); armed → the selected real
    // kind. The result's own label says which produced the split, so
    // the demo phase can never masquerade as a real BPE/WordPiece cut.
    void tokenizeText(text, effectiveTokenizerKind(kind, intentArmed)).then((r) => {
      if (!cancelled) setResult(r);
    });
    return () => {
      cancelled = true;
    };
  }, [text, kind, intentArmed]);

  // Emission goes through the guarded seam (useLabEmit): the emit
  // identity is stable and identical re-emissions are dropped, so
  // this effect keys on the actual state inputs ONLY — never on the
  // consumer's callback (P0 fix, see shared/emit-guard.ts).
  const emit = useLabEmit(onStateChange);
  useEffect(() => {
    emit({
      text,
      tokenizer: result?.kind ?? kind,
      tokenCount: result?.count ?? 0,
      tokens: result?.tokens.map((t) => t.text) ?? [],
      predictions,
      counts,
      // Position bench facts (L3's challenge paths) — present only in
      // token-to-vector mode, derived from the learner's switch by the
      // toy-vector maths in positionDemo.ts, never hard-coded.
      ...(demo
        ? {
            positionAdded: demo.positionAdded,
            sameTokenTwoPositions: demo.sameTokenTwoPositions,
            orderSwapChangesMeaning: demo.orderSwapChangesMeaning,
          }
        : {}),
    });
  }, [emit, text, kind, result, predictions, counts, demo]);

  const revealTask = (task: PredictTask) => {
    // A Reveal click is itself an intent gesture (it reaches this
    // handler only via pointer/keyboard), so it may use the real
    // tokenizer directly — and it arms the gate for the main split.
    armIntent();
    void tokenizeText(task.text, task.tokenizer ?? kind).then((r) => {
      setCounts((prev) => ({ ...prev, [task.id]: r.count }));
    });
  };

  const realEngaged = result !== null && result.kind !== "demo";
  // "Load failed" is honest only once a real load was actually
  // attempted — before intent, a demo result is the gate working,
  // not a failure (the tier banner must not claim otherwise).
  const loadFailed = intentArmed && result !== null && kind !== "demo" && result.kind === "demo";
  // Which pieces of the current split are fragments of a cut word —
  // computed once per result for the chip tray's ember tint.
  const flags = result ? fragmentFlags(text, result.tokens.map((t) => t.text)) : [];

  return (
    <LabShell
      lab={lab}
      hasRealPath
      realEngaged={realEngaged}
      loadFailed={loadFailed}
      realLabel={kind === "demo" ? undefined : TOKENIZER_LABELS[kind]}
      accent={WORLD1_ACCENT}
      savedPrediction={savedPrediction}
      charted={charted}
      onPredictionCommit={onPredictionCommit}
    >
      {/* Intent-gate surface: any focus, keystroke or pointer press
          inside the lab arms the real-tokenizer load (Performance
          Finding 2). Handlers are capture/bubble listeners on the
          wrapper only — they change no behaviour, just observe. */}
      <div
        ref={rootRef}
        onFocusCapture={armIntent}
        onPointerDown={armIntent}
        onKeyDown={armIntent}
      >
      <SortingMachineSvg accent={WORLD1_ACCENT} reduced={reducedMotion} />

      <div style={{ margin: "12px 0" }}>
        <label htmlFor="tok-text">Text for the Sorting Machine</label>
        <textarea
          id="tok-text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={3}
          style={{ display: "block", width: "100%", marginTop: 4 }}
        />
      </div>

      <fieldset style={{ margin: "12px 0" }}>
        <legend>Tokenizer (the machine’s merge table)</legend>
        {(Object.keys(TOKENIZER_LABELS) as Array<Exclude<TokenizerKind, "demo">>).map((k) => (
          <label key={k} style={{ ...LAB_ROW_STYLE, display: "inline-flex", marginRight: 16 }}>
            <input
              type="radio"
              name="tokenizer-kind"
              value={k}
              checked={kind === k}
              onChange={() => setKind(k)}
            />
            {k === "gpt2" ? "GPT-2 · BPE" : "BERT · WordPiece"}
          </label>
        ))}
      </fieldset>

      <p aria-live="polite" style={{ fontFamily: "ui-monospace, Menlo, monospace" }}>
        {result
          ? `${result.count} token${result.count === 1 ? "" : "s"} · produced by: ${result.label}` +
            (result.kind === "bert" ? " · special tokens [CLS]/[SEP] are off in this lab" : "")
          : "Sorting…"}
      </p>

      {result && (
        <>
          <ol
            // A new split re-drops the tray: the key changes with the
            // result, so each piece lands as the machine produces it
            // (Settle — transform/opacity, staggered; still ink when
            // the learner asked for reduced motion).
            key={`${result.kind}:${result.count}:${text}`}
            aria-label="Tokens"
            style={{ display: "flex", flexWrap: "wrap", gap: 6, listStyle: "none", padding: 0 }}
          >
            {result.tokens.map((t, i) => {
              const fragment = flags[i] ?? false;
              return (
                <li
                  key={i}
                  style={{
                    border: "1px solid var(--ink-muted, #4b4f5e)",
                    borderRadius: 4,
                    padding: "2px 8px",
                    fontFamily: "ui-monospace, Menlo, monospace",
                    background: fragment
                      ? `color-mix(in srgb, ${WORLD1_ACCENT} 22%, var(--bg, #fbfaf6))`
                      : i % 2
                        ? "var(--surface, #fff)"
                        : "var(--bg, #fbfaf6)",
                    fontWeight: fragment ? 700 : undefined,
                    animation: reducedMotion
                      ? undefined
                      : `gq-chip-in ${SETTLE.durationMs}ms ${SETTLE.easing} both`,
                    animationDelay: reducedMotion ? undefined : `${Math.min(i * 35, 630)}ms`,
                  }}
                >
                  {displayToken(t.text)} <small>#{t.id}</small>
                </li>
              );
            })}
          </ol>
          {flags.some(Boolean) && (
            <p style={{ margin: "6px 0 0", fontSize: "0.85rem" }}>
              Ember-tinted pieces are <strong>fragments</strong> — what is left of a word
              the merge table could not keep whole.
            </p>
          )}

          <details>
            <summary style={LAB_SUMMARY_STYLE}>Token table (text version of the split)</summary>
            <table>
              <thead>
                <tr>
                  <th scope="col">#</th>
                  <th scope="col">Token</th>
                  <th scope="col">Token id</th>
                  <th scope="col">Characters</th>
                </tr>
              </thead>
              <tbody>
                {result.tokens.map((t, i) => (
                  <tr key={i}>
                    <td>{i + 1}</td>
                    <td>{displayToken(t.text)}</td>
                    <td>{t.id}</td>
                    <td>{t.text.length}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        </>
      )}

      {config.positionDemo && demo && (
        <section aria-label="Position bench" style={{ marginTop: 16 }}>
          <h4>From pieces to numbers — the position bench</h4>
          <p>
            Toy 2-D teaching vectors — real model embeddings have hundreds to thousands of
            dimensions. Each word below enters the model as its embedding
            {positionAdded ? " plus the positional signal for its slot" : " alone"}.
          </p>
          <label style={{ ...LAB_ROW_STYLE, margin: "8px 0" }}>
            <input
              type="checkbox"
              checked={positionAdded}
              onChange={(e) => setPositionAdded(e.target.checked)}
            />
            Positional information
          </label>
          {demo.sentences.map((sv) => (
            <div key={sv.sentence} style={{ marginBottom: 10 }}>
              <p style={{ margin: "4px 0" }}>
                <code>{sv.sentence}</code>
              </p>
              <ol
                // Toggling positional information re-drops the tray:
                // the vectors the learner just changed land as new
                // pieces (Settle; still ink under reduced motion).
                key={`${sv.sentence}:${positionAdded}`}
                aria-label={`Input vectors for ${sv.sentence}`}
                style={{ display: "flex", flexWrap: "wrap", gap: 6, listStyle: "none", padding: 0 }}
              >
                {sv.tokens.map((t, i) => (
                  <li
                    key={i}
                    style={{
                      border: "1px solid var(--ink-muted, #4b4f5e)",
                      borderRadius: 4,
                      padding: "2px 8px",
                      fontFamily: "ui-monospace, Menlo, monospace",
                      animation: reducedMotion
                        ? undefined
                        : `gq-chip-in ${SETTLE.durationMs}ms ${SETTLE.easing} both`,
                      animationDelay: reducedMotion ? undefined : `${Math.min(i * 35, 315)}ms`,
                    }}
                  >
                    {t} → [{sv.vectors[i][0].toFixed(2)}, {sv.vectors[i][1].toFixed(2)}]
                  </li>
                ))}
              </ol>
            </div>
          ))}
          <p aria-live="polite">
            {demo.sharedToken
              ? `The word '${demo.sharedToken.token}' sits at position ${demo.sharedToken.positions[0] + 1} in one sentence and position ${demo.sharedToken.positions[1] + 1} in the other. With positional information ${positionAdded ? "on" : "off"}, its input vectors are ${demo.sameTokenTwoPositions === "different-vectors" ? "different" : "identical"} — and swapping the word order ${demo.orderSwapChangesMeaning ? "changes" : "cannot change"} what a position-blind reader can tell apart.`
              : "Toggle positional information and watch the input vectors."}
          </p>
        </section>
      )}

      {config.tasks.length > 0 && (
        <section aria-label="Predict the count" style={{ marginTop: 16 }}>
          <h4>Predict, then reveal</h4>
          {config.tasks.map((task) => (
            <div key={task.id} style={{ marginBottom: 12 }}>
              <p>
                {task.prompt} <code>{task.text}</code>
              </p>
              <label>
                Your prediction (tokens){" "}
                <input
                  type="number"
                  min={0}
                  inputMode="numeric"
                  value={predictions[task.id] ?? ""}
                  onChange={(e) =>
                    setPredictions((prev) => {
                      const next = { ...prev };
                      if (e.target.value === "") delete next[task.id];
                      else next[task.id] = Number(e.target.value);
                      return next;
                    })
                  }
                  style={LAB_INPUT_STYLE}
                />
              </label>{" "}
              <button type="button" onClick={() => revealTask(task)} style={LAB_BUTTON_STYLE}>
                Reveal count
              </button>{" "}
              {task.id in counts && (
                <span aria-live="polite">
                  Actual: <strong>{counts[task.id]}</strong>
                  {Number.isFinite(predictions[task.id]) &&
                    ` — your prediction was ${predictions[task.id]}` +
                      (predictions[task.id] === counts[task.id] ? " (exact!)" : "")}
                </span>
              )}
            </div>
          ))}
        </section>
      )}
      </div>
    </LabShell>
  );
}
