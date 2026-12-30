/**
 * Chunking & retrieval lab — "The Harbour Archive benches" (World 3,
 * labType "chunking-retrieval", architecture §9).
 *
 * Six benches over the toy harbour archive (see retrieval.ts for the
 * pure computations every bench emits through): the two finders, the
 * Guillotine, the Crane's approximate lift, the full RAG run, the
 * Lens, and the Lighthouse audit — plus the Split Bench (eval-split,
 * World 5's RAG/agent evals level), which rides this lab's retrieval
 * arithmetic. All simulated by design over curated data from the
 * level's own config — the shell's tier banner carries the config's
 * honesty label.
 *
 * Controls use the shared 44 px styles; the one reorder animation
 * (the Lens) is a Settle transform, instant under the merged reduced
 * motion setting.
 */

import { useEffect, useMemo, useState } from "react";
import { SETTLE } from "../motion";
import { LAB_BUTTON_STYLE, LAB_INPUT_STYLE, LAB_ROW_STYLE } from "../shared/controls";
import { LabShell } from "../shared/LabShell";
import type { LabProps } from "../shared/types";
import { useLabEmit } from "../shared/useLabEmit";
import { useMergedReducedMotion } from "../shared/useMergedReducedMotion";
import {
  ANN_EFFORT_NOTES,
  RAG_STAGE_LOSSES,
  RAG_STAGE_READOUTS,
  annLift,
  answerableCount,
  entailedClaimIds,
  evalSplitState,
  keywordWinners,
  meanReciprocalRank,
  overlapIndex,
  parseAnn,
  parseChunking,
  parseEntailment,
  parseEvalSplit,
  parseFinderComparison,
  parseRerank,
  parseStages,
  precisionAtK,
  recallAtK,
  sharedContentWords,
  type AnnEffort,
} from "./retrieval";

const WORLD3_ACCENT = "var(--accent-w3)";
const WORLD5_ACCENT = "var(--accent-w5)";
const MONO = "var(--font-mono)";

function Note({ children }: { children: React.ReactNode }) {
  return <p className="lab-text-p">{children}</p>;
}

function Readout({ label, value }: { label: string; value: string | number }) {
  return (
    <p className="lab-mono-line">
      {label}: <strong>{value}</strong>
    </p>
  );
}

function ScrollChip({ id, dim }: { id: string; dim?: boolean }) {
  return (
    <span
      style={{
        display: "inline-block",
        border: "1px solid var(--border)",
        borderRadius: "var(--radius-instrument)",
        padding: "4px 8px",
        margin: "0 8px 8px 0",
        fontFamily: MONO,
        fontSize: "0.75rem",
        opacity: dim ? 0.55 : 1,
      }}
    >
      {id}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* finder-comparison                                                   */
/* ------------------------------------------------------------------ */

function FinderComparison({ lab, onStateChange }: LabProps) {
  const cfg = useMemo(() => parseFinderComparison(lab.config as Record<string, unknown>), [lab]);
  const [guesses, setGuesses] = useState<Record<string, string | null>>(() =>
    Object.fromEntries(cfg.challengeQueries.map((q) => [q.id, null])),
  );
  const [revealed, setRevealed] = useState(false);
  const emit = useLabEmit(onStateChange);
  const shared = useMemo(
    () =>
      cfg.paraphrasePair
        ? sharedContentWords(cfg.paraphrasePair.query, cfg.paraphrasePair.document)
        : [],
    [cfg],
  );
  const correctCount = cfg.challengeQueries.filter((q) => guesses[q.id] === q.winningFinder).length;
  useEffect(() => {
    emit({
      sharedContentWords: shared,
      sharedCount: shared.length,
      guesses: { ...guesses },
      correctCount: revealed ? correctCount : null,
      keywordWinners: keywordWinners(cfg),
    });
  }, [emit, shared, guesses, revealed, correctCount, cfg]);

  return (
    <div>
      {cfg.paraphrasePair && (
        <>
          <Note>
            First bench — the paraphrase. The question: “{cfg.paraphrasePair.query}” The scroll: “
            {cfg.paraphrasePair.document}” Count the shared content words yourself, then read the
            bench's count.
          </Note>
          <Readout
            label="Shared content words"
            value={`${shared.join(", ") || "none"} — ${shared.length} of them`}
          />
          {cfg.paraphrasePair.missedSynonyms.length > 0 && (
            <p style={{ fontSize: "0.8125rem" }}>
              The word-matcher also misses the synonyms:{" "}
              {cfg.paraphrasePair.missedSynonyms.map((s) => `${s.queryWord} ↔ ${s.documentWord}`).join("; ")}
              . The dense finder's pins were trained to land those near each other — paraphrase is its
              home water.
            </p>
          )}
        </>
      )}
      {cfg.exactTermPair && (
        <p style={{ fontSize: "0.8125rem" }}>
          Second bench — “{cfg.exactTermPair.query}”: the <strong>word-matcher leads</strong>.{" "}
          {cfg.exactTermPair.reason}
        </p>
      )}
      <fieldset style={{ border: "none", margin: "12px 0 0", padding: 0 }}>
        <legend style={{ fontSize: "0.8125rem", fontWeight: 600, padding: "0 0 8px" }}>
          Four questions arrive at the desk — which finder should lead on each?
        </legend>
        {cfg.challengeQueries.map((q) => (
          <div key={q.id} style={{ border: "1px solid var(--border)", borderRadius: "var(--radius-instrument)", padding: "8px 12px", marginBottom: 8 }}>
            <p style={{ fontSize: "0.8125rem", margin: "0 0 4px" }}>“{q.text}”</p>
            <div style={{ display: "flex", gap: 16 }}>
              {(["keyword", "dense"] as const).map((finder) => (
                <label key={finder} style={LAB_ROW_STYLE}>
                  <input
                    type="radio"
                    name={`finder-${q.id}`}
                    checked={guesses[q.id] === finder}
                    onChange={() => setGuesses((prev) => ({ ...prev, [q.id]: finder }))}
                  />
                  {finder === "keyword" ? "Word-matcher (BM25)" : "Dense (embeddings)"}
                </label>
              ))}
            </div>
            {revealed && (
              <p style={{ fontSize: "0.8125rem", margin: "4px 0 0" }} aria-live="polite">
                {guesses[q.id] === q.winningFinder
                  ? `✓ The ${q.winningFinder === "keyword" ? "word-matcher" : "dense finder"} leads.`
                  : `✗ The ${q.winningFinder === "keyword" ? "word-matcher" : "dense finder"} leads on this one — judge by the sharpest term.`}
              </p>
            )}
          </div>
        ))}
      </fieldset>
      <button type="button" className="lab-button" style={LAB_BUTTON_STYLE} onClick={() => setRevealed(true)}>
        Reveal the finders' verdicts
      </button>
      {revealed && <Readout label="Your calls" value={`${correctCount} of ${cfg.challengeQueries.length} right`} />}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* chunking-strategies                                                 */
/* ------------------------------------------------------------------ */

function ChunkingStrategies({ lab, onStateChange }: LabProps) {
  const cfg = useMemo(() => parseChunking(lab.config as Record<string, unknown>), [lab]);
  const [strategyIdx, setStrategyIdx] = useState(0);
  const [chunkSize, setChunkSize] = useState(500);
  const [overlap, setOverlap] = useState(100);
  const strategy = cfg.strategies[strategyIdx];
  const computed = strategy ? answerableCount(strategy, cfg.questionPairs) : 0;
  const priced = useMemo(
    () => overlapIndex(cfg.documentTokens, chunkSize, overlap),
    [cfg.documentTokens, chunkSize, overlap],
  );
  const emit = useLabEmit(onStateChange);
  useEffect(() => {
    emit({
      strategy: strategy?.name ?? null,
      answerable: computed,
      overlap: { chunkSize, overlapTokens: overlap, chunkCount: priced.chunkCount, totalIndexed: priced.totalIndexed },
    });
  }, [emit, strategy, computed, chunkSize, overlap, priced]);

  return (
    <div>
      <Note>
        The harbour charter lies on the bench as eight numbered sections. Cut it three ways and, for
        each cutting, check the four questions whose answers need two neighbouring sections kept
        together: {cfg.questionPairs.map(([a, b]) => `§${a}+§${b}`).join(", ")}.
      </Note>
      <div style={{ display: "flex", gap: 16, flexWrap: "wrap" }}>
        {cfg.strategies.map((s, i) => (
          <label key={s.name} style={LAB_ROW_STYLE}>
            <input type="radio" name="chunk-strategy" checked={strategyIdx === i} onChange={() => setStrategyIdx(i)} />
            {s.name}
          </label>
        ))}
      </div>
      {strategy && (
        <div aria-live="polite">
          {strategy.chunks.map((chunk, i) => (
            <p key={i} style={{ fontSize: "0.8125rem", margin: "8px 0" }}>
              Chunk {i + 1}: {chunk.map((s) => <ScrollChip key={s} id={`§${s}`} />)}
            </p>
          ))}
          <Readout
            label="Questions answerable"
            value={`${computed} of ${cfg.questionPairs.length}`}
          />
        </div>
      )}
      <h4 style={{ margin: "16px 0 8px", fontSize: "0.8125rem" }}>Price the overlap patch</h4>
      <Note>
        The charter is {cfg.documentTokens} tokens. Set the blade and the shared border, and read
        what the index ends up holding.
      </Note>
      <label style={{ display: "block", fontSize: "0.8125rem", marginBottom: 8 }}>
        Chunk size (tokens){" "}
        <input
          type="number"
          inputMode="numeric"
          value={chunkSize}
          min={50}
          max={2000}
          step={50}
          onChange={(e) => setChunkSize(Number(e.target.value))}
          style={LAB_INPUT_STYLE}
          aria-label="Chunk size in tokens"
        />
      </label>
      <label style={{ display: "block", fontSize: "0.8125rem", marginBottom: 8 }}>
        Overlap (tokens){" "}
        <input
          type="number"
          inputMode="numeric"
          value={overlap}
          min={0}
          max={500}
          step={10}
          onChange={(e) => setOverlap(Number(e.target.value))}
          style={LAB_INPUT_STYLE}
          aria-label="Overlap in tokens"
        />
      </label>
      <Readout label="Chunks" value={`${priced.chunkCount} (starting at ${priced.starts.join(", ")})`} />
      <Readout label="Tokens the index holds" value={String(priced.totalIndexed)} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* ann-recall                                                          */
/* ------------------------------------------------------------------ */

function AnnRecall({ lab, onStateChange }: LabProps) {
  const cfg = useMemo(() => parseAnn(lab.config as Record<string, unknown>), [lab]);
  const [effort, setEffort] = useState<AnnEffort>(1);
  const returned = useMemo(() => annLift(cfg, effort), [cfg, effort]);
  const recall = recallAtK(cfg.exactTop5, returned, 5);
  const emit = useLabEmit(onStateChange);
  useEffect(() => {
    emit({ effort, returned: [...returned], recallAt5: recall });
  }, [emit, effort, returned, recall]);

  return (
    <div>
      <Note>
        Lift the same question twice. The exact lift compares it against every scroll; the Crane's
        approximate lift hops the graph and comes back quickly — with scrolls missing. Turn the
        effort dial and watch recall and latency trade places.
      </Note>
      <p style={{ fontSize: "0.8125rem" }}>
        Exact top 5: {cfg.exactTop5.map((id) => <ScrollChip key={id} id={id} />)}
      </p>
      <div style={{ display: "flex", gap: 16, flexWrap: "wrap" }} role="radiogroup" aria-label="Crane effort">
        {([1, 2, 3] as AnnEffort[]).map((e) => (
          <label key={e} style={LAB_ROW_STYLE}>
            <input type="radio" name="ann-effort" checked={effort === e} onChange={() => setEffort(e)} />
            Effort {e}
          </label>
        ))}
      </div>
      <p style={{ fontSize: "0.8125rem" }} aria-live="polite">
        The Crane returns:{" "}
        {returned.map((id) => (
          <ScrollChip key={id} id={id} dim={!cfg.exactTop5.includes(id)} />
        ))}
      </p>
      <p style={{ fontSize: "0.8125rem" }}>{ANN_EFFORT_NOTES[effort]}</p>
      <Readout label="recall@5" value={recall.toFixed(2)} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* rag-pipeline                                                        */
/* ------------------------------------------------------------------ */

function RagPipeline({ lab, onStateChange }: LabProps) {
  const stages = useMemo(() => parseStages(lab.config as Record<string, unknown>), [lab]);
  const [cursor, setCursor] = useState(-1);
  const [removed, setRemoved] = useState<string | null>(null);
  const [runs, setRuns] = useState(0);
  const emit = useLabEmit(onStateChange);
  useEffect(() => {
    emit({
      stagesRun: stages.slice(0, cursor + 1),
      removedStage: removed,
      completedRuns: runs,
    });
  }, [emit, stages, cursor, removed, runs]);

  const run = () => {
    setCursor(stages.length - 1);
    setRuns((r) => r + 1);
  };

  return (
    <div>
      <Note>
        Run one question — “When does the last ferry leave?” — through the whole pipeline, stopping
        at every station. Then run it with one station removed and read what the answer loses.
      </Note>
      <ol className="lab-bare-list">
        {stages.map((stage, i) => (
          <li
            key={stage}
            style={{
              border: "1px solid var(--border)",
              borderRadius: "var(--radius-instrument)",
              padding: "8px 12px",
              marginBottom: 8,
              opacity: cursor >= i ? 1 : 0.55,
              fontSize: "0.8125rem",
            }}
          >
            <strong>
              {i + 1}. {stage}
            </strong>
            {cursor >= i && <p style={{ margin: "4px 0 0" }}>{RAG_STAGE_READOUTS[i] ?? ""}</p>}
            {removed === stage && (
              <p style={{ margin: "4px 0 0" }}>
                <em>Station removed:</em> {RAG_STAGE_LOSSES[i] ?? ""}
              </p>
            )}
          </li>
        ))}
      </ol>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", margin: "8px 0" }}>
        <button
          type="button"
          className="lab-button"
          style={LAB_BUTTON_STYLE}
          disabled={cursor >= stages.length - 1}
          onClick={() => setCursor((c) => Math.min(stages.length - 1, c + 1))}
        >
          Advance one station
        </button>
        <button type="button" className="lab-button" style={LAB_BUTTON_STYLE} onClick={run}>
          Run the whole pipeline
        </button>
      </div>
      <label style={{ ...LAB_ROW_STYLE }}>
        Remove a station:{" "}
        <select
          value={removed ?? ""}
          onChange={(e) => setRemoved(e.target.value === "" ? null : e.target.value)}
          style={{ minHeight: 44, font: "inherit", border: "1px solid var(--border-strong)", borderRadius: "var(--radius-instrument)" }}
          aria-label="Station to remove"
        >
          <option value="">None — the full run</option>
          {stages.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* rerank-and-rewrite                                                  */
/* ------------------------------------------------------------------ */

function RankedList({ title, top, showRelevance }: { title: string; top: { id: string; relevant: boolean }[]; showRelevance: boolean }) {
  const reducedMotion = useMergedReducedMotion();
  return (
    <div style={{ flex: "1 1 220px" }}>
      <h4 style={{ margin: "0 0 8px", fontSize: "0.8125rem" }}>{title}</h4>
      <ol className="lab-bare-list">
        {top.map((s, i) => (
          <li
            key={s.id}
            style={{
              border: "1px solid var(--border)",
              borderRadius: "var(--radius-instrument)",
              padding: "8px 12px",
              marginBottom: 8,
              fontSize: "0.8125rem",
              transition: reducedMotion ? undefined : SETTLE.transition,
            }}
          >
            {i + 1}. <span style={{ fontFamily: MONO }}>{s.id}</span>
            {showRelevance ? (s.relevant ? " — relevant" : " — irrelevant") : ""}
          </li>
        ))}
      </ol>
    </div>
  );
}

function RerankBench({ lab, onStateChange }: LabProps) {
  const cfg = useMemo(() => parseRerank(lab.config as Record<string, unknown>), [lab]);
  const [reranked, setReranked] = useState(false);
  const precisionBefore = precisionAtK(cfg.before.top5, 5);
  const precisionAfter = precisionAtK(cfg.after.top5, 5);
  const emit = useLabEmit(onStateChange);
  useEffect(() => {
    emit({ reranked, precisionBefore, precisionAfter: reranked ? precisionAfter : null });
  }, [emit, reranked, precisionBefore, precisionAfter]);

  return (
    <div>
      <Note>
        The Crane's catch is fast and coarse — five scrolls, only some of them worth anything. Run it
        through the Lens: the cross-encoder reads each scroll jointly with the question and reorders
        the pile.
      </Note>
      <div style={{ display: "flex", gap: 16, flexWrap: "wrap" }}>
        <RankedList title="The Crane's catch (before)" top={cfg.before.top5} showRelevance />
        {reranked && <RankedList title="After the Lens" top={cfg.after.top5} showRelevance />}
      </div>
      <Readout label="precision@5 before" value={precisionBefore.toFixed(2)} />
      <button type="button" className="lab-button" style={LAB_BUTTON_STYLE} onClick={() => setReranked(true)}>
        Run the Lens (rerank)
      </button>
      {reranked && (
        <div aria-live="polite">
          <Readout label="precision@5 after" value={precisionAfter.toFixed(2)} />
          <p style={{ fontSize: "0.8125rem" }}>
            The Lens re-read the Crane's wider catch jointly with the question: two relevant scrolls
            the rough ranking had buried are promoted into the top five, and the noise is pushed out.
            The bi-encoder bought reach; the cross-encoder bought judgement.
          </p>
        </div>
      )}
      {cfg.hyde && (
        <details style={{ marginTop: 12 }}>
          <summary style={{ minHeight: 44, display: "flex", alignItems: "center", cursor: "pointer", fontSize: "0.8125rem" }}>
            HyDE — let the Lens draft a hypothetical answer
          </summary>
          <p style={{ fontSize: "0.8125rem" }}>
            Question: “{cfg.hyde.question}” The Lens drafts: “{cfg.hyde.hypotheticalAnswer}”{" "}
            {cfg.hyde.note} Search by the draft's pin instead of the question's — the scrolls actually
            retrieved are real.
          </p>
        </details>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* entailment-check                                                    */
/* ------------------------------------------------------------------ */

function EntailmentCheck({ lab, onStateChange }: LabProps) {
  const cfg = useMemo(() => parseEntailment(lab.config as Record<string, unknown>), [lab]);
  const [verdicts, setVerdicts] = useState<Record<string, boolean | null>>(() =>
    Object.fromEntries(cfg.claims.map((c) => [c.id, null])),
  );
  const [checked, setChecked] = useState(false);
  const emit = useLabEmit(onStateChange);
  const correctCount = cfg.claims.filter((c) => verdicts[c.id] === c.entailed).length;
  useEffect(() => {
    emit({
      verdicts: { ...verdicts },
      correctCount: checked ? correctCount : null,
      entailedClaimIds: entailedClaimIds(cfg),
    });
  }, [emit, verdicts, checked, correctCount, cfg]);

  const spanText = (id: string) => cfg.spans.find((s) => s.id === id)?.text ?? "";

  return (
    <div>
      <Note>
        Three scrolls lie on the keeper's bench; six drafted claims carry citation markers. For each
        claim, find the words in its cited span that would force a reader to agree — or find that
        they are not there.
      </Note>
      {cfg.spans.map((s) => (
        <p key={s.id} style={{ fontSize: "0.8125rem", borderLeft: `3px solid ${WORLD3_ACCENT}`, padding: "4px 12px", margin: "0 0 8px" }}>
          <strong>[{s.id}]</strong> {s.text}
        </p>
      ))}
      {cfg.claims.map((c) => (
        <fieldset
          key={c.id}
          className="lab-card"
        >
          <legend className="lab-cell-chip">
            “{c.text}” <span style={{ fontFamily: MONO }}>[{c.citedSpan}]</span>
          </legend>
          <p style={{ fontSize: "0.75rem", margin: "0 0 4px" }}>Cited span [{c.citedSpan}]: “{spanText(c.citedSpan)}”</p>
          <div style={{ display: "flex", gap: 16 }}>
            {([true, false] as const).map((v) => (
              <label key={String(v)} style={LAB_ROW_STYLE}>
                <input
                  type="radio"
                  name={`entail-${c.id}`}
                  checked={verdicts[c.id] === v}
                  onChange={() => setVerdicts((prev) => ({ ...prev, [c.id]: v }))}
                />
                {v ? "Entailed by the span" : "Not entailed"}
              </label>
            ))}
          </div>
          {checked && (
            <p style={{ fontSize: "0.8125rem", margin: "8px 0 0" }} aria-live="polite">
              {verdicts[c.id] === c.entailed
                ? c.entailed
                  ? "✓ Entailed — the span says it, in so many words."
                  : "✓ Not entailed — the span never says it; the marker was decoration."
                : "✗ The bench disagrees — re-read the span, word by word."}
            </p>
          )}
        </fieldset>
      ))}
      <button
        type="button"
        className="lab-button"
        style={LAB_BUTTON_STYLE}
        disabled={!cfg.claims.every((c) => verdicts[c.id] !== null)}
        onClick={() => setChecked(true)}
      >
        Check the audit
      </button>
      {checked && <Readout label="Audit score" value={`${correctCount} of ${cfg.claims.length} claims judged right`} />}
      <p style={{ fontSize: "0.8125rem", marginTop: 12 }}>
        And when the bench holds no span that supports an answer, the oath's second clause applies:
        “not in the documents” is an allowed answer — the pipeline reporting its own chart honestly.
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* The lab                                                             */
/* ------------------------------------------------------------------ */

/* ------------------------------------------------------------------ */
/* eval-split (w5-l3)                                                  */
/* ------------------------------------------------------------------ */

function EvalSplit({ lab, onStateChange }: LabProps) {
  const cfg = useMemo(() => parseEvalSplit(lab.config as Record<string, unknown>), [lab]);
  const [retrievalSeparate, setRetrievalSeparate] = useState(false);
  const [generationSeparate, setGenerationSeparate] = useState(false);
  const emit = useLabEmit(onStateChange);
  const mrr = meanReciprocalRank(cfg.firstRelevantRanks);
  useEffect(() => {
    emit(
      evalSplitState(
        {
          retrievalScoredSeparately: retrievalSeparate,
          generationScoredSeparately: generationSeparate,
        },
        mrr,
      ),
    );
  }, [emit, retrievalSeparate, generationSeparate, mrr]);
  return (
    <div>
      <Note>
        One bad answer, two possible machines at fault: the finder that fetched the wrong scrolls,
        or the writer that misread the right ones. Score them on separate cards or you will fix
        the wrong one. Retrieval's card is the rank of the first relevant passage, per query.
      </Note>
      <Readout label="Queries" value={cfg.queries ?? cfg.firstRelevantRanks.length} />
      {cfg.firstRelevantRanks.map((rank, i) => (
        <Readout key={i} label={`Query ${i + 1} — first relevant at rank ${rank}`} value={`1/${rank} = ${(1 / rank).toFixed(4)}`} />
      ))}
      <Readout label="MRR — the mean of the reciprocals" value={mrr.toFixed(4)} />
      <Readout label="Generation card" value={cfg.generationCard} />
      <label
        style={{
          ...LAB_ROW_STYLE,
          border: "1px solid var(--border)",
          borderRadius: "var(--radius-instrument)",
          padding: "4px 12px",
          marginBottom: 8,
        }}
      >
        <input type="checkbox" checked={retrievalSeparate} onChange={(e) => setRetrievalSeparate(e.target.checked)} />
        Score retrieval on its own card (ranks and recall, before any writing)
      </label>
      <label
        style={{
          ...LAB_ROW_STYLE,
          border: "1px solid var(--border)",
          borderRadius: "var(--radius-instrument)",
          padding: "4px 12px",
          marginBottom: 8,
        }}
      >
        <input type="checkbox" checked={generationSeparate} onChange={(e) => setGenerationSeparate(e.target.checked)} />
        Score generation on its own card (faithfulness and answer relevance)
      </label>
    </div>
  );
}

export default function ChunkingRetrievalLab(props: LabProps) {
  const { lab } = props;
  const mode = typeof lab.config.mode === "string" ? lab.config.mode : "";
  let bench: React.ReactNode;
  switch (mode) {
    case "finder-comparison":
      bench = <FinderComparison {...props} />;
      break;
    case "chunking-strategies":
      bench = <ChunkingStrategies {...props} />;
      break;
    case "ann-recall":
      bench = <AnnRecall {...props} />;
      break;
    case "rag-pipeline":
      bench = <RagPipeline {...props} />;
      break;
    case "rerank-and-rewrite":
      bench = <RerankBench {...props} />;
      break;
    case "entailment-check":
      bench = <EntailmentCheck {...props} />;
      break;
    case "eval-split":
      bench = <EvalSplit {...props} />;
      break;
    default:
      bench = (
        <Note>
          This retrieval bench (“{mode || "unconfigured"}”) has no instrument built for it yet. The
          lesson above is complete; the bench arrives in a later update.
        </Note>
      );
  }
  return (
    <LabShell lab={lab} hasRealPath={false} accent={mode === "eval-split" ? WORLD5_ACCENT : WORLD3_ACCENT}>
      {bench}
    </LabShell>
  );
}
