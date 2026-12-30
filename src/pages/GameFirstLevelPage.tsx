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
import { MachineUseContext } from "../labs/shared/machine-use";
import { labStatesEqual, serialiseLabState } from "../labs/shared/emit-guard";
import { parsePrediction } from "../labs/shared/prediction";
import { playFaultAnnotated, playWaypointCharted } from "../sound/sound";
import type { ProgressV1 } from "../storage/progress";
import { ChallengePanel } from "../components/player/ChallengePanel";
import { HintSheet } from "../components/player/HintSheet";
import { PlateFrame } from "../components/player/PlateFrame";
import { CompletionRitual, CompletionRoute, CompletionXp } from "../components/player/CompletionRitual";
import { SurveyDesk } from "../components/player/SurveyDesk";
import type { SurveyStep } from "../components/player/SurveyRoute";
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
     (stable callback, equality-guarded store; emissions never chart
     the lab). */
  const handleLabState = useCallback((next: unknown) => {
    setLabState((prev: unknown) => (labStatesEqual(prev, next) ? prev : next));
  }, []);

  /* Charts the lab on the first real use of the machine (see
     labs/shared/machine-use.ts), once per mount. Opening the page
     emits idle state but earns nothing. */
  const handleMachineUsed = useCallback(() => {
    if (labRecordedRef.current || !levelId) return;
    const lvl = getLevel(levelId);
    if (!lvl) return;
    labRecordedRef.current = true;
    const today = localToday();
    let nextProgress = completeLab(progressRef.current, lvl.id, lvl.contentVersion).progress;
    nextProgress = applyActivityToStreak(nextProgress, today, "lab-attempt");
    progressRef.current = nextProgress;
    update(() => nextProgress);
  }, [levelId, update]);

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
  const goals: MicroGoalState = passed && state.labCompleted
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

  const steps: SurveyStep[] = [
    { label: "Lesson", done: true, target: "survey-lesson" },
    { label: "Lab", done: state.labCompleted, target: "survey-lab" },
    { label: "Challenge", done: passed, target: "survey-challenge" },
    { label: "Charted", done: passed, target: passed ? "survey-charted" : undefined },
  ];

  return (
    <SurveyDesk
      world={world}
      level={level}
      total={levelsForWorld(world.id).length}
      steps={steps}
      labDone={state.labCompleted}
      passed={passed}
      pills={
        <div className="mt-3 flex flex-wrap gap-2 empty:hidden">
          {grade && (
            <p className="rounded-full border border-[var(--border)] px-3 py-1 font-mono text-[0.72rem] uppercase">
              Survey grade {grade}
            </p>
          )}
        </div>
      }
    >
      {/* Mission brief — the whole framing, before any teaching text */}
      <div id="survey-lesson">
      <MissionBrief goals={goals} finalTest={finalTest} />
      </div>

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
            <MachineUseContext.Provider value={handleMachineUsed}>
              <LazyLab
                lab={level.lab}
                onStateChange={handleLabState}
                savedPrediction={state.prediction ?? null}
                charted={passed && state.labCompleted}
                onPredictionCommit={handlePredictionCommit}
              />
            </MachineUseContext.Provider>
          </div>
        </PlateFrame>
        <p className="mt-2 font-mono text-[0.75rem] uppercase text-inkmuted">
          {state.labCompleted
            ? "Lab charted ✓ — the machine's state feeds the final test below."
            : "Lab not charted yet — commit your call, then work the machine to chart it."}
        </p>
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
      <section id="survey-challenge" aria-labelledby="challenge-title" className="gq-sec gq-challenge">
        <h2 id="challenge-title" className="gq-h2">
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
        <div className="gq-ledger mt-5">
          <HintSheet
            levelId={level.id}
            hints={level.hints}
            isBoss={false}
            progress={progress}
            onBuy={handleBuyHint}
          />
        </div>
      </section>

      {/* Pass: the completion plate (state already saved). */}
      {passed && (
        <CompletionRitual
          worldId={world.id}
          titleId="charted-title"
          title={`Waypoint ${level.order} charted`}
          summary={
            <>
              {/* A fresh award is stated once, beside the rank bar. */}
              {[
                sessionPass === null
                  ? "Charted on an earlier expedition"
                  : sessionPass.xpAwarded > 0
                    ? null
                    : "Replay pass — XP was already banked; the grade can still rise",
                grade ? `Survey grade ${grade}` : null,
              ]
                .filter(Boolean)
                .join(" · ")}
            </>
          }
        >
          <PressYourSeal
            worldOrder={world.order}
            face={`W${world.order}·${level.order}`}
            territory={world.territoryName ?? world.title}
            alreadySet={sessionPass === null}
            reducedMotion={reducedMotion}
          />
          {level.departureLine && (
            <p className="mx-auto mt-2 max-w-[520px] font-display italic leading-relaxed">
              {level.departureLine}
            </p>
          )}
          {sessionPass !== null && (
            <>
              <CompletionRoute
                total={levelsForWorld(world.id).length}
                current={level.order}
                reducedMotion={reducedMotion}
              />
              <CompletionXp
                xp={sessionPass.xpAwarded}
                note="banked for this pass"
                lifetimeXp={progress.lifetimeXp}
              />
            </>
          )}
          <div className="gq-completion-actions">
            <ViewTransitionLink to={hook.to} className="gq-button-primary">
              {hook.label} →
            </ViewTransitionLink>
            <ViewTransitionLink to={`/world/${world.id}`} className="gq-plate-back">
              Back to {world.territoryName ?? world.title}
            </ViewTransitionLink>
          </div>
        </CompletionRitual>
      )}

      {/* Go deeper */}
      {level.goDeeper.length > 0 && (
        <section aria-labelledby="deeper-title" className="gq-sec">
          <h2 id="deeper-title" className="gq-h2">
            Go deeper — primary sources
          </h2>
          <ul className="gq-sources">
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
    </SurveyDesk>
  );
}
