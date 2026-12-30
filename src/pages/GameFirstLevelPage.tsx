/**
 * Game-first level player (PROTOTYPE — design review, L1 only).
 *
 * Same route, same engine, same contracts as LevelPlayerPage — the
 * difference is purely the ORDER OF EXPERIENCE:
 *
 *   shipped player:  Lesson text → lab buried mid-page → quiz-like
 *                    challenge.
 *   this variant:    Mission brief (≤3 lines + a live mission-goal
 *                    readout) → the machine, on screen immediately →
 *                    three field orders checked off live as the
 *                    learner plays → field notes (ALL of the level's
 *                    teaching text) revealed only once the play has
 *                    earned them → the SAME graded challenge, framed
 *                    as the mission's final test → the SAME Press
 *                    Your Seal finish.
 *
 * Contracts deliberately untouched: the level JSON and its graders,
 * XP awards, the storage shape, the PredictionGate inside the lab
 * shell (a call is still committed before any reveal), the lab-state
 * seam (stable, equality-guarded handleLabState — the P0 pattern),
 * and every engine call the shipped player makes. L1 carries no
 * retrieval opener and no Surveyor's Shortcut, so those two blocks
 * of the shipped player have no counterpart here.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { Navigate, useParams } from "react-router-dom";
import { ContentLoadError } from "../components/ErrorBoundary";
import { ViewTransitionLink } from "../components/ViewTransitionLink";
import { FigurePlate } from "../components/figures/FigurePlate";
import { useProgress } from "../components/progress-context";
import {
  getLevel,
  getWorld,
  levelsForWorld,
  loadWorldLevelsAsync,
} from "../content/loader";
import type { ConceptBlock, Level, WorldInfo } from "../content/types";
import {
  applyActivityToStreak,
  completeLab,
  deriveLevelStatus,
  evaluateBadges,
  getLevelState,
  gradeForLevel,
  isWorldUnlocked,
  passChallenge,
  purchaseHint,
  recordChallengeAttempt,
  recordPrediction,
  seedLeitnerConcepts,
} from "../engine";
import type { GradeResult } from "../graders/types";
import { LazyLab } from "../labs/registry";
import { labStatesEqual, serialiseLabState } from "../labs/shared/emit-guard";
import { parsePrediction } from "../labs/shared/prediction";
import { playFaultAnnotated, playWaypointCharted } from "../sound/sound";
import type { ProgressV1 } from "../storage/progress";
import { ChallengePanel } from "../components/player/ChallengePanel";
import { HintSheet } from "../components/player/HintSheet";
import { PlateFrame } from "../components/player/PlateFrame";
import { CompletionRitual } from "../components/player/CompletionRitual";
import { PressYourSeal } from "../components/player/PressYourSeal";
import {
  deriveMicroGoals,
  factsFromLabState,
  type LabFacts,
  type MicroGoalState,
} from "../components/player/game-first";
import {
  FieldNotes,
  FieldOrders,
  MissionBrief,
  type FinalTestState,
} from "../components/player/GameFirstMission";
import { localToday, nextAfterLevel, parseMastery } from "../components/player/player-lib";
import { buildStructure } from "../routes/structure";

export default function GameFirstLevelPage() {
  const { worldId, levelId } = useParams();
  return (
    <GameFirstSession
      key={`${worldId ?? ""}:${levelId ?? ""}`}
      worldId={worldId}
      levelId={levelId}
    />
  );
}

function GameFirstSession({ worldId, levelId }: { worldId?: string; levelId?: string }) {
  const { progress, update, reducedMotion } = useProgress();
  /* An already-cached world renders at once (no loading flash on revisit). */
  const [loaded, setLoaded] = useState(() => worldId !== undefined && levelsForWorld(worldId).length > 0);
  const [labState, setLabState] = useState<unknown>(undefined);
  const [sessionPass, setSessionPass] = useState<{ xpAwarded: number } | null>(null);
  const [factsTrail, setFactsTrail] = useState<LabFacts[]>([]);
  const [sessionPrediction, setSessionPrediction] = useState(false);
  const [sessionAttempts, setSessionAttempts] = useState(0);

  const progressRef = useRef(progress);
  const labRecordedRef = useRef(false);
  useEffect(() => {
    progressRef.current = progress;
  }, [progress]);
  const applyNext = (next: ProgressV1) => {
    progressRef.current = next;
    update(() => next);
  };

  const [failedWorld, setFailedWorld] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    if (worldId) {
      void loadWorldLevelsAsync(worldId)
        .then(() => {
          if (live) setLoaded(true);
        })
        .catch(() => {
          if (live) setFailedWorld(worldId);
        });
    }
    return () => {
      live = false;
    };
  }, [worldId, attempt]);

  /* The lab-state seam — identical discipline to the shipped player
     (stable callback, equality-guarded store, first emission charts
     the lab exactly once per mount). */
  const handleLabState = useCallback(
    (next: unknown) => {
      setLabState((prev: unknown) => (labStatesEqual(prev, next) ? prev : next));
      if (labRecordedRef.current) return;
      labRecordedRef.current = true;
      if (!levelId) return;
      const lvl = getLevel(levelId);
      if (!lvl) return;
      const today = localToday();
      let nextProgress = completeLab(progressRef.current, lvl.id, lvl.contentVersion).progress;
      nextProgress = applyActivityToStreak(nextProgress, today, "lab-attempt");
      progressRef.current = nextProgress;
      update(() => nextProgress);
    },
    [levelId, update],
  );

  const handlePredictionCommit = useCallback(
    (answer: number, predictionPassed: boolean) => {
      setSessionPrediction(true);
      if (!levelId) return;
      const next = recordPrediction(progressRef.current, levelId, answer, predictionPassed);
      progressRef.current = next;
      update(() => next);
    },
    [levelId, update],
  );

  /* The mission's eyes: every genuinely-new lab emission appends its
     facts to the trail the micro-goals derive from. labState identity
     changes only on a real change (the guard above), so this effect
     fires exactly when the machine's state actually moved. */
  useEffect(() => {
    const facts = factsFromLabState(labState);
    if (!facts) return;
    setFactsTrail((prev) => {
      const last = prev[prev.length - 1];
      if (last && serialiseLabState(last) === serialiseLabState(facts)) return prev;
      return [...prev, facts];
    });
  }, [labState]);

  const world: WorldInfo | undefined = worldId ? getWorld(worldId) : undefined;
  const level: Level | undefined = levelId ? getLevel(levelId) : undefined;
  const structure = buildStructure();

  if (!world) return <Navigate to="/404" replace />;

  if (worldId && failedWorld === worldId) {
    return (
      <ContentLoadError
        what="This waypoint's chart"
        onRetry={() => {
          setFailedWorld(null);
          setAttempt((a) => a + 1);
        }}
      />
    );
  }

  if (!loaded) {
    return (
      <p role="status" className="mx-auto min-h-[100dvh] max-w-[720px] px-4 py-10 font-mono text-sm text-inkmuted">
        Unrolling the chart…
      </p>
    );
  }

  if (!level) {
    return (
      <div className="mx-auto max-w-[720px] px-4 py-6 sm:px-6">
        <h1 className="font-display text-[1.6rem] font-bold">Waypoint not charted</h1>
        <p className="mt-2 text-inkmuted">
          This survey has not been charted yet — its content is still being prepared. Return to the
          territory and choose another waypoint.
        </p>
        <p className="mt-4">
          <ViewTransitionLink to={`/world/${world.id}`} className="text-[var(--brand)] underline">
            ← Back to {world.territoryName ?? world.title}
          </ViewTransitionLink>
        </p>
      </div>
    );
  }

  const state = getLevelState(progress, level.id);
  const status = deriveLevelStatus(progress, structure, world.id, level.id);
  const worldUnlocked = isWorldUnlocked(progress, structure, world.id);
  const mastery = parseMastery(level);
  const grade = gradeForLevel(progress, level.id, mastery?.thresholds);
  const passed = state.challengePassed;
  const hook = nextAfterLevel(world, levelsForWorld(world.id), level.id);

  /* ------------------------- mission state ------------------------- */

  const playedGoals = deriveMicroGoals(
    factsTrail,
    sessionPrediction || state.prediction != null,
  );
  // A return visit restores the mission honestly: a charted waypoint
  // was played, called, and proved — its orders read complete and its
  // notes stay earned, exactly as the shipped player restores the
  // gate and the challenge instead of resetting them.
  const goals: MicroGoalState = passed
    ? { fed: true, broken: true, called: true }
    : state.labCompleted
      ? { fed: true, broken: true, called: playedGoals.called }
      : playedGoals;
  const finalTestAttempted = sessionAttempts > 0 || state.attempts > 0;
  const finalTest: FinalTestState = passed
    ? "proved"
    : finalTestAttempted
      ? "attempted"
      : "not-taken";
  const formulaBlock = level.concept.blocks.find((b) => b.kind === "formula");
  const formulaLatex =
    formulaBlock && "latex" in formulaBlock && typeof formulaBlock.latex === "string"
      ? formulaBlock.latex
      : undefined;
  const figureBlocks = level.concept.blocks.filter(
    (b): b is Extract<ConceptBlock, { kind: "figure" }> => b.kind === "figure",
  );

  /* ---------------------------- handlers ---------------------------- */

  const handleGraded = (result: GradeResult, passXp: number) => {
    setSessionAttempts((a) => a + 1);
    const today = localToday();
    const nowIso = new Date().toISOString();
    let next = recordChallengeAttempt(progressRef.current, level.id, result);
    next = applyActivityToStreak(next, today, "challenge-attempt");
    if (result.pass) {
      const passedResult = passChallenge(next, level.id, passXp, result.score01, level.contentVersion, nowIso);
      next = seedLeitnerConcepts(passedResult.progress, level.concepts, today);
      setSessionPass({ xpAwarded: passedResult.xpAwarded });
      playWaypointCharted();
    } else {
      playFaultAnnotated();
    }
    next = evaluateBadges(next, { worlds: structure }, nowIso).progress;
    applyNext(next);
  };

  const handleBuyHint = () => {
    const result = purchaseHint(progressRef.current, level.id, { isBoss: false });
    applyNext(result.progress);
  };

  /* ----------------------------- render ----------------------------- */

  if (!worldUnlocked || status === "locked") {
    return (
      <div data-world={world.id} className="mx-auto max-w-[720px] px-4 py-6 sm:px-6">
        <p className="font-mono text-[0.75rem] uppercase tracking-[0.04em] text-[var(--accent)]">
          World {world.order} — {world.territoryName ?? world.title}
        </p>
        <h1 className="mt-1 font-display text-[1.6rem] font-bold leading-[1.15]">{level.title}</h1>
        <p className="mt-3 leading-relaxed">
          This waypoint is still under fog.{" "}
          {!worldUnlocked
            ? `The territory opens when the previous world's Gatekeeper falls — XP alone does not open it.`
            : `Chart the waypoint before this one first; the route is surveyed in order.`}
        </p>
        <p className="mt-4">
          <ViewTransitionLink to={`/world/${world.id}`} className="text-[var(--brand)] underline">
            ← Back to {world.territoryName ?? world.title}
          </ViewTransitionLink>
        </p>
      </div>
    );
  }

  return (
    <div data-world={world.id} className="mx-auto max-w-[720px] px-4 py-6 sm:px-6">
      <p className="font-mono text-[0.75rem] uppercase tracking-[0.04em] text-[var(--accent)]">
        World {world.order} — {world.territoryName ?? world.title} · Waypoint {level.order}
      </p>
      <h1 className="mt-1 font-display text-[1.6rem] font-bold leading-[1.15]">{level.title}</h1>
      <p className="mt-2 text-inkmuted">{level.subtitle}</p>

      {grade && (
        <div className="mt-3 flex flex-wrap gap-2">
          <p className="rounded-full border border-[var(--border)] px-3 py-1 font-mono text-[0.72rem] uppercase">
            Survey grade {grade}
            {mastery?.note ? ` — ${mastery.metric ?? "artefact quality"}` : ""}
          </p>
        </div>
      )}

      {/* Mission brief — the whole framing, before any teaching text */}
      <MissionBrief goals={goals} finalTest={finalTest} />

      {/* Field orders — the micro-goals, beside the machine they govern */}
      <FieldOrders goals={goals} />

      {/* The machine — first viewport after the brief; no lesson before it */}
      <section aria-labelledby="lab-title" className="mt-6">
        <h2 id="lab-title" className="sr-only">
          Lab — operate the machine
        </h2>
        <PlateFrame
          worldOrder={world.order}
          coordinate={`W${world.order} · ${(world.territoryName ?? world.title).toUpperCase()} · WAYPOINT ${level.order}`}
          caption={(() => {
            const prediction = parsePrediction(level.lab);
            return prediction ? `Your call first — ${prediction.prompt}` : undefined;
          })()}
        >
          {/* Reserve the machine's footprint so the lazy lab chunk
              landing never shoves the panels and footer below it. */}
          <div className="min-h-[34rem]">
            <LazyLab
              lab={level.lab}
              onStateChange={handleLabState}
              savedPrediction={state.prediction ?? null}
              charted={passed}
              onPredictionCommit={handlePredictionCommit}
            />
          </div>
        </PlateFrame>
        {state.labCompleted && (
          <p className="mt-2 font-mono text-[0.75rem] uppercase text-inkmuted">
            Lab charted ✓ — the machine's state feeds the final test below.
          </p>
        )}
      </section>

      {/* Field notes — the teaching text, earned by the play above. The
          concept figures arrive with the dial note, so the dial never
          hints at the prediction before the call. */}
      <FieldNotes
        goals={goals}
        finalTestAttempted={finalTestAttempted}
        formulaLatex={formulaLatex}
        dialFigures={figureBlocks.map((block, i) => (
          <div key={`${block.figureId}-${i}`} className="mt-3">
            <FigurePlate block={block} />
          </div>
        ))}
      />

      {/* The final test — the same graded challenge, mission-framed */}
      <section aria-labelledby="challenge-title" className="mt-8">
        <h2 id="challenge-title" className="font-display text-[1.3rem] font-bold">
          Challenge
        </h2>
        <p className="mt-1 leading-relaxed">
          <strong>Final test — prove the machine's behaviour.</strong> You have worked the dial
          and called its move; now run its own rule on its own numbers. This is the survey the
          mission is graded on.
        </p>
        <div className="mt-4">
          <ChallengePanel
            key={`${level.id}-standard`}
            seedKey={`${level.id}-standard`}
            prompt={level.challenge.prompt}
            spec={level.challenge.grader}
            artefactLabel={level.challenge.artefactLabel}
            passXp={level.challenge.passXp}
            labState={labState}
            reducedMotion={reducedMotion}
            onGraded={(result) => handleGraded(result, level.challenge.passXp)}
            priorResult={
              sessionPass === null && (passed || state.attempts > 0)
                ? { passed, bestScore01: state.bestScore01, attempts: state.attempts }
                : null
            }
          />
        </div>
        <div className="mt-5">
          <HintSheet
            levelId={level.id}
            hints={level.hints}
            isBoss={false}
            progress={progress}
            onBuy={handleBuyHint}
          />
        </div>
      </section>

      {/* Pass: seal ceremony (state already saved), departure, forward hook */}
      {passed && (
        <section
          aria-labelledby="charted-title"
          className="mt-10 rounded-[var(--radius-card)] border-2 border-double border-[var(--accent)] bg-[var(--surface)] p-4"
        >
          <h2 id="charted-title" className="text-center font-display text-[1.3rem] font-bold">
            Waypoint {level.order} charted
          </h2>
          <p className="mt-1 text-center font-mono text-[0.8rem] text-inkmuted">
            {sessionPass !== null
              ? sessionPass.xpAwarded > 0
                ? `+${sessionPass.xpAwarded} XP banked for this pass`
                : "Replay pass — XP was already banked; the grade can still rise"
              : "Charted on an earlier expedition"}
            {grade ? ` · Survey grade ${grade}` : ""}
          </p>
          {sessionPass !== null && (
            <CompletionRitual
              total={levelsForWorld(world.id).length}
              current={level.order}
              xp={sessionPass.xpAwarded}
              reducedMotion={reducedMotion}
            />
          )}
          <PressYourSeal
            worldOrder={world.order}
            face={`W${world.order}·${level.order}`}
            alreadySet={sessionPass === null}
            reducedMotion={reducedMotion}
          />
          {level.departureLine && (
            <p className="mx-auto mt-2 max-w-[520px] text-center italic leading-relaxed">
              {level.departureLine}
            </p>
          )}
          <div className="mt-4 flex flex-col items-center gap-2">
            <ViewTransitionLink
              to={hook.to}
              className="rounded-[var(--radius-instrument)] bg-[var(--brand)] px-5 py-2.5 font-display font-bold text-[var(--on-brand)]"
            >
              {hook.label} →
            </ViewTransitionLink>
            <ViewTransitionLink to={`/world/${world.id}`} className="text-sm text-[var(--brand)] underline">
              Back to {world.territoryName ?? world.title}
            </ViewTransitionLink>
          </div>
        </section>
      )}

      {/* Go deeper */}
      {level.goDeeper.length > 0 && (
        <section aria-labelledby="deeper-title" className="mt-8">
          <h2 id="deeper-title" className="font-display text-[1.3rem] font-bold">
            Go deeper — primary sources
          </h2>
          <ul className="mt-2 space-y-2 text-sm">
            {level.goDeeper.map((s) => (
              <li key={s.url}>
                <a href={s.url} target="_blank" rel="noreferrer" className="text-[var(--brand)] underline">
                  {s.title}
                </a>{" "}
                <span className="text-inkmuted">
                  — {s.authorsOrOrg} ({s.year})
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
