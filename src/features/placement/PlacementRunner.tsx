/**
 * Placement Survey runner — GenAI Quest M1-T10 (panel M1-15).
 *
 * Runs the v2 survey from content/placement.json: five Gatekeeper
 * mini-lab trials (one per world boundary, graded by the real
 * graders through the player's own ChallengePanel seam) interleaved
 * with the MC screen items. The verdict comes from the engine alone
 * (placement-lib → evaluateBoundaries / recommendWorldFromBoundaries);
 * MC scores are reported as a screen and never move a band.
 *
 * Filing rule, stated on every trial: your FIRST submitted answer is
 * the survey evidence. Retries remain possible for practice — the
 * game has no attempt caps — but the filed measurement stands, like a
 * surveyor's first reading.
 *
 * The result is provisional (M1-15): "Placed — Gatekeeper
 * unchallenged" until the recommended-minus-one world's boss falls
 * cold, which is what actually charts the skip (engine boss-skip).
 */

import { useMemo, useState } from "react";
import type { PlacementIndex, WorldInfo } from "../../content/types";
import { applyPlacementResult, type QuestStructure } from "../../engine";
import type { GradeResult } from "../../graders/types";
import { LazyLab } from "../../labs/registry";
import { ChallengePanel } from "../../components/player/ChallengePanel";
import { PlateFrame } from "../../components/player/PlateFrame";
import { ViewTransitionLink } from "../../components/ViewTransitionLink";
import { useProgress } from "../../components/progress-context";
import {
  boundaryWorldIds,
  fileEvidence,
  itemHasMountedLab,
  labForItem,
  placementSteps,
  placementVerdict,
  type FiledEvidence,
} from "./placement-lib";
import type { ProgressV1 } from "../../storage/progress";

type Update = (fn: (p: ProgressV1) => ProgressV1) => void;

function chunksOf(item: PlacementIndex["items"][number]) {
  const chunks = (item.config as Record<string, unknown> | undefined)?.chunks;
  if (!Array.isArray(chunks)) return undefined;
  const out: { id: string; label: string }[] = [];
  for (const c of chunks) {
    if (c && typeof c === "object") {
      const o = c as Record<string, unknown>;
      if (typeof o.id === "string" && typeof o.text === "string") {
        out.push({ id: o.id, label: o.text });
      }
    }
  }
  return out.length > 0 ? out : undefined;
}

export function PlacementRunner({
  index,
  structure,
  worlds,
  update,
  onRestart,
}: {
  index: PlacementIndex;
  structure: QuestStructure;
  worlds: readonly WorldInfo[];
  update: Update;
  onRestart: () => void;
}) {
  const { reducedMotion } = useProgress();
  const steps = useMemo(() => placementSteps(index), [index]);
  const boundaries = useMemo(() => boundaryWorldIds(index), [index]);
  const [phase, setPhase] = useState<"intro" | "run" | "done">("intro");
  const [stepIdx, setStepIdx] = useState(0);
  const [filed, setFiled] = useState<ReadonlyMap<string, FiledEvidence>>(new Map());
  const [labState, setLabState] = useState<unknown>(undefined);
  const [applied, setApplied] = useState(false);

  const worldTitle = (id: string | null) =>
    worlds.find((w) => w.id === id)?.territoryName ??
    worlds.find((w) => w.id === id)?.title ??
    id ??
    "";

  if (steps.length === 0) {
    return (
      <p className="mt-6 rounded-[var(--radius-instrument)] border border-dashed border-[var(--border)] p-3 font-mono text-[0.8rem] text-inkmuted">
        The survey content is not in its v2 form, so the Gatekeeper trials
        cannot be run honestly. The road from World 1 is fully open.
      </p>
    );
  }

  const verdict =
    phase === "done" ? placementVerdict(index, filed, structure) : null;

  const applyResult = () => {
    if (!verdict?.attempted || !verdict.recommendedWorld || applied) return;
    update((p) =>
      applyPlacementResult(p, verdict.recommendedWorld as string, new Date().toISOString()),
    );
    setApplied(true);
  };

  /* ------------------------------ intro ------------------------------ */
  if (phase === "intro") {
    return (
      <section
        aria-labelledby="survey-intro-title"
        className="mt-6 rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-4"
      >
        <h2 id="survey-intro-title" className="font-display text-xl font-bold">
          The survey, plainly
        </h2>
        <ul className="mt-3 list-disc space-y-1.5 pl-5 leading-relaxed">
          <li>
            Five Gatekeeper trials — one per territory boundary — each worked
            on a live machine or a fresh artefact, on data no lesson used.
          </li>
          <li>
            A handful of screen questions ride along. They sharpen the
            reading; they never move your placement on their own.
          </li>
          <li>
            Your first filed answer per trial is the evidence. You may stop
            at any point — you are placed at the last boundary you proved.
          </li>
          <li>
            Placement pays no XP and completes nothing. It is provisional
            until the Gatekeeper falls.
          </li>
        </ul>
        <button
          type="button"
          onClick={() => setPhase("run")}
          className="mt-4 min-h-11 rounded-[var(--radius-card)] bg-[var(--brand)] px-5 text-sm font-semibold text-[var(--on-brand)]"
        >
          Begin the survey
        </button>
      </section>
    );
  }

  /* ------------------------------- done ------------------------------ */
  if (phase === "done" && verdict) {
    return (
      <section
        aria-labelledby="survey-result-title"
        className="mt-6 rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-4"
      >
        <h2 id="survey-result-title" className="font-display text-xl font-bold">
          Survey filed
        </h2>
        {!verdict.attempted ? (
          <p className="mt-2 leading-relaxed">
            No trial was filed, so nothing is recorded — the Atlas is exactly
            as it was. Take the survey whenever you are ready, or keep
            walking the road from World 1.
          </p>
        ) : (
          <>
            <ol className="mt-4 space-y-2">
              {boundaries.map((worldId) => {
                const result = verdict.results.find((r) => r.boundaryId === worldId);
                const proven = verdict.verdicts[worldId] === true;
                return (
                  <li
                    key={worldId}
                    className="flex items-center gap-3 rounded-[var(--radius-instrument)] border border-[var(--border)] px-3 py-2 font-mono text-sm"
                  >
                    <span
                      aria-hidden="true"
                      className={`grid size-8 shrink-0 place-items-center rounded-full border-2 font-display text-sm font-bold ${
                        proven
                          ? "border-[var(--success)] text-[var(--success)]"
                          : "border-dashed border-[var(--border)] text-inkmuted"
                      }`}
                    >
                      {proven ? "✓" : "—"}
                    </span>
                    <span className="flex-1">
                      {worldTitle(worldId)} boundary —{" "}
                      {result === undefined
                        ? "not attempted"
                        : proven
                          ? "Proven"
                          : "Not proven"}
                      {result?.mcScore01 !== undefined
                        ? ` · screen ${(result.mcScore01 * 100).toFixed(0)}% (screen only)`
                        : ""}
                    </span>
                  </li>
                );
              })}
            </ol>
            <p className="mt-4 font-display text-lg font-bold">
              Placed: {worldTitle(verdict.recommendedWorld)} — Gatekeeper
              unchallenged
            </p>
            <p className="mt-1 text-sm text-inkmuted leading-relaxed">
              The placement is provisional. The territory before it opens for
              real when its Gatekeeper falls cold; failing that survey costs
              nothing — the world simply opens for normal play.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              {verdict.challengeWorld && (
                <ViewTransitionLink
                  to={`/world/${verdict.challengeWorld}/boss`}
                  onClick={applyResult}
                  className="inline-flex min-h-11 items-center rounded-[var(--radius-card)] bg-[var(--brand)] px-4 text-sm font-semibold text-[var(--on-brand)]"
                >
                  Challenge the {worldTitle(verdict.challengeWorld)} Gatekeeper
                </ViewTransitionLink>
              )}
              {verdict.recommendedWorld && (
                <ViewTransitionLink
                  to={`/world/${verdict.recommendedWorld}`}
                  onClick={applyResult}
                  className="inline-flex min-h-11 items-center rounded-[var(--radius-card)] border border-[var(--border)] px-4 text-sm"
                >
                  Start at {worldTitle(verdict.recommendedWorld)}
                </ViewTransitionLink>
              )}
              <button
                type="button"
                onClick={onRestart}
                className="min-h-11 rounded-[var(--radius-card)] border border-[var(--border)] px-4 text-sm"
              >
                Retake the survey
              </button>
            </div>
            {applied && (
              <p role="status" className="mt-3 font-mono text-[0.8rem] text-inkmuted">
                Placement recorded on your chart.
              </p>
            )}
          </>
        )}
        {!verdict.attempted && (
          <button
            type="button"
            onClick={onRestart}
            className="mt-4 min-h-11 rounded-[var(--radius-card)] border border-[var(--border)] px-4 text-sm"
          >
            Start the survey
          </button>
        )}
      </section>
    );
  }

  /* ------------------------------- run ------------------------------- */
  const item = steps[stepIdx];
  const boundaryIdx = boundaries.indexOf(item.worldId);
  const isFiled = filed.has(item.id);
  const lab = itemHasMountedLab(item) ? labForItem(item) : null;
  const isLast = stepIdx + 1 >= steps.length;

  const handleGraded = (result: GradeResult) => {
    setFiled((prev) => fileEvidence(prev, item.id, result));
  };

  const advance = () => {
    setLabState(undefined);
    if (isLast) setPhase("done");
    else setStepIdx((i) => i + 1);
  };

  return (
    <section aria-labelledby="survey-step-title" className="mt-6">
      <p className="font-mono text-[0.75rem] uppercase tracking-[0.04em] text-inkmuted">
        {item.kind === "mini-lab"
          ? `Gatekeeper trial ${boundaryIdx + 1} of ${boundaries.length} — ${worldTitle(item.worldId)} boundary`
          : `Screen question — ${worldTitle(item.worldId)} (never moves placement alone)`}
        {" · "}Step {stepIdx + 1} of {steps.length}
      </p>
      <h2 id="survey-step-title" className="sr-only">
        {item.kind === "mini-lab" ? "Gatekeeper trial" : "Screen question"}
      </h2>

      {lab && (
        <div className="mt-4">
          <PlateFrame
            worldOrder={boundaryIdx + 1}
            coordinate={`PLACEMENT · BOUNDARY ${boundaryIdx + 1} · ${worldTitle(item.worldId).toUpperCase()}`}
            caption={lab.title}
          >
            <LazyLab lab={lab} onStateChange={setLabState} />
          </PlateFrame>
        </div>
      )}

      <div className="mt-5 rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-4">
        <ChallengePanel
          key={item.id}
          seedKey={item.id}
          prompt={item.prompt}
          spec={item.grader}
          artefactLabel={
            item.kind === "mini-lab" ? "Gatekeeper trial" : "Screen question"
          }
          passXp={0}
          candidates={chunksOf(item)}
          labState={labState}
          reducedMotion={reducedMotion}
          onGraded={handleGraded}
          submitLabel="File this answer"
        />
        <p className="mt-3 font-mono text-[0.75rem] text-inkmuted">
          {isFiled
            ? "Filed — your first answer stands as the survey evidence. Practising further changes nothing on the record."
            : "Your first filed answer is the evidence — like a surveyor's first reading."}
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            disabled={!isFiled}
            onClick={advance}
            className="min-h-11 rounded-[var(--radius-card)] bg-[var(--brand)] px-4 text-sm font-semibold text-[var(--on-brand)] disabled:opacity-40"
          >
            {isLast ? "File the survey" : "Next"}
          </button>
          <button
            type="button"
            onClick={() => setPhase("done")}
            className="min-h-11 rounded-[var(--radius-card)] border border-[var(--border)] px-4 text-sm"
          >
            Stop the survey here
          </button>
        </div>
      </div>
    </section>
  );
}
