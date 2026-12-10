/**
 * Mission player — the game-first level experience (rebuild Wave 1).
 *
 * Same route, same engine, same contracts as LevelPlayerPage — the
 * difference is the ORDER OF EXPERIENCE, generalized from the v1.2.2
 * L1 prototype into the config engine (mission-config.ts):
 *
 *   Mission brief (≤3 lines + stakes + a live mission readout) → the
 *   machine, on screen immediately → field orders checked off live
 *   as the learner plays → field notes (the level's teaching text,
 *   ≤40 words each) revealed only once the play has earned them →
 *   the SAME graded challenge, framed as the mission's final test →
 *   the completion ritual: the route inks in, the survey grade and
 *   the attempt record are read out, then Press Your Seal.
 *
 * The whole page renders inside the night-atlas scene (.gq-scene):
 * the scene scope re-lights the design tokens to the verified dark
 * pairs, so every token-driven component (plate, challenge, hints,
 * seal, the lab itself) renders as part of one place.
 *
 * Contracts deliberately untouched: the level JSON and its graders,
 * XP awards, the storage shape, the PredictionGate inside the lab
 * shell, the lab-state seam (stable, equality-guarded handleLabState
 * — the P0 pattern), and every engine call the standard player makes.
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
import { PressYourSeal } from "../components/player/PressYourSeal";
import {
  deriveMissionGoals,
  missionForLevel,
  missionFactsFromLabState,
  type MissionFacts,
  type MissionGoals,
} from "../components/player/mission-config";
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
  const [loaded, setLoaded] = useState(false);
  const [labState, setLabState] = useState<unknown>(undefined);
  const [sessionPass, setSessionPass] = useState<{ xpAwarded: number } | null>(null);
  const [factsTrail, setFactsTrail] = useState<MissionFacts[]>([]);
  const [sessionPrediction, setSessionPrediction] = useState(false);
  const [sessionAttempts, setSessionAttempts] = useState(0);

  const progressRef = useRef(progress);
  const labRecordedRef = useRef(false);
  // Whether the lab was ALREADY charted when this session began —
  // captured at the session's first emission, BEFORE that emission
  // charts the lab itself. The mission's return-visit restore reads
  // this, never the live flag: the live flag flips true on the first
  // emission of a FIRST visit too, and a restore keyed on it would
  // mark the machine-worked orders complete before the learner has
  // touched anything (the prototype's latent flaw, found by the
  // Wave 1 L3 e2e: "Feed the machine" read complete on load).
  const entryLabCompletedRef = useRef<boolean | null>(null);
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

  /* The lab-state seam — identical discipline to the standard player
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
      if (entryLabCompletedRef.current === null) {
        entryLabCompletedRef.current = getLevelState(
          progressRef.current,
          lvl.id,
        ).labCompleted;
      }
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
     facts to the trail the field orders derive from. labState
     identity changes only on a real change (the guard above), so
     this effect fires exactly when the machine's state actually moved. */
  useEffect(() => {
    const facts = missionFactsFromLabState(labState);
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
      <p role="status" className="mx-auto max-w-[720px] px-4 py-10 font-mono text-sm text-inkmuted">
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

  const config = missionForLevel(level.id);
  if (!config) {
    // Dispatch invariant: LevelPlayerPage routes here only for ids in
    // GAME_FIRST_LEVEL_IDS, which mirrors MISSION_CONFIGS' keys.
    return (
      <div className="mx-auto max-w-[720px] px-4 py-6 sm:px-6">
        <h1 className="font-display text-[1.6rem] font-bold">Mission not yet surveyed</h1>
        <p className="mt-2 text-inkmuted">
          This waypoint's mission is still being prepared. Return to the territory and choose
          another waypoint.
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

  const derivedGoals = deriveMissionGoals(
    config,
    factsTrail,
    sessionPrediction || state.prediction != null,
  );
  // A return visit restores the mission honestly: a charted waypoint
  // was played, called, and proved — its orders read complete and its
  // notes stay earned. A lab charted on an EARLIER expedition (the
  // entry snapshot, not the live flag) restores the orders the
  // engine's record can actually prove (restore: "lab"); the rest
  // re-earn in play, exactly as the lab does.
  const goals: MissionGoals = passed
    ? Object.fromEntries(config.orders.map((o) => [o.id, true] as const))
    : entryLabCompletedRef.current === true
      ? {
          ...derivedGoals,
          ...Object.fromEntries(
            config.orders
              .filter((o) => o.restore === "lab")
              .map((o) => [o.id, true] as const),
          ),
        }
      : derivedGoals;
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
      <div data-world={world.id} className="gq-scene mx-auto my-4 max-w-[820px] px-4 py-6 sm:px-6">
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
    <div data-world={world.id} className="gq-scene mx-auto my-4 max-w-[820px] px-4 py-6 sm:px-6">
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
      <MissionBrief config={config} goals={goals} finalTest={finalTest} />

      {/* Field orders — the micro-goals, beside the machine they govern */}
      <FieldOrders config={config} goals={goals} />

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
          <LazyLab
            lab={level.lab}
            onStateChange={handleLabState}
            savedPrediction={state.prediction ?? null}
            charted={passed}
            onPredictionCommit={handlePredictionCommit}
          />
        </PlateFrame>
        {state.labCompleted && (
          <p className="mt-2 font-mono text-[0.75rem] uppercase text-inkmuted">
            Lab charted ✓ — the machine's state feeds the final test below.
          </p>
        )}
      </section>

      {/* Field notes — the teaching text, earned by the play above */}
      <FieldNotes
        config={config}
        goals={goals}
        finalTestAttempted={finalTestAttempted}
        formulaLatex={formulaLatex}
      />

      {/* Concept figures: shown ungated, each plate carries its own alt text */}
      {figureBlocks.length > 0 && (
        <section aria-label="Concept figures" className="mt-8 space-y-4">
          {figureBlocks.map((block, i) => (
            <FigurePlate key={`${block.figureId}-${i}`} block={block} />
          ))}
        </section>
      )}

      {/* The final test — the same graded challenge, mission-framed */}
      <section aria-labelledby="challenge-title" className="mt-8">
        <h2 id="challenge-title" className="font-display text-[1.3rem] font-bold">
          Challenge
        </h2>
        <p className="mt-1 leading-relaxed">
          <strong>Final test — prove the machine's behaviour.</strong> {config.finalTestIntro}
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

      {/* The completion ritual: the route inks in on the Atlas, the
          survey record is read out, and only then the seal is pressed
          (state was saved before the ceremony, always). */}
      {passed && (
        <section
          aria-labelledby="charted-title"
          className="gq-scene-panel mt-10 p-4"
        >
          <h2 id="charted-title" className="text-center font-display text-[1.3rem] font-bold">
            Waypoint {level.order} charted
          </h2>
          <svg
            viewBox="0 0 320 48"
            className="mx-auto mt-3 w-full max-w-[320px]"
            aria-hidden="true"
            focusable="false"
          >
            <path
              d="M16 36 C 90 8, 150 44, 216 20 S 290 14, 304 18"
              fill="none"
              stroke="var(--border)"
              strokeWidth="2"
              strokeDasharray="3 6"
            />
            <path
              d="M16 36 C 90 8, 150 44, 216 20 S 290 14, 304 18"
              fill="none"
              stroke="var(--accent)"
              strokeWidth="3"
              strokeLinecap="round"
              pathLength={100}
              className="gq-route-ink"
            />
            <circle cx="16" cy="36" r="6" fill="var(--accent)" />
            <circle cx="304" cy="18" r="6" fill="none" stroke="var(--accent)" strokeWidth="2" />
          </svg>
          <p className="mt-1 text-center font-mono text-[0.8rem] text-inkmuted">
            {sessionPass !== null
              ? sessionPass.xpAwarded > 0
                ? `+${sessionPass.xpAwarded} XP banked for this pass`
                : "Replay pass — XP was already banked; the grade can still rise"
              : "Charted on an earlier expedition"}
            {grade ? ` · Survey grade ${grade}` : ""}
            {` · ${state.attempts} attempt${state.attempts === 1 ? "" : "s"} on the chart`}
          </p>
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
