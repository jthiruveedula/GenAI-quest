/**
 * Level player (M1-T8, Builder D) — route `/world/:worldId/level/:levelId`.
 *
 * The survey, in order: Lesson (concept blocks) → Retrieval opener
 * (engine-gated) → Lab (PlateFrame + the lazy lab registry; the first
 * lab state the machine emits charts the lab through the engine) →
 * Challenge (all six grader kinds via grade()) → on pass the engine
 * records XP / grade / streak / Leitner seeding, and THEN Press Your
 * Seal renders — state is saved before the ceremony, always — with
 * the departure line as the closing line and a forward hook to the
 * next waypoint (no forced map round-trip).
 *
 * Content loads per world: the page awaits loadWorldLevelsAsync for
 * its world before reading the sync accessors (the loader's contract).
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { Navigate, useParams } from "react-router-dom";
import { ContentLoadError } from "../components/ErrorBoundary";
import { ViewTransitionLink } from "../components/ViewTransitionLink";
import { useProgress } from "../components/progress-context";
import {
  getLevel,
  getWorld,
  levelsForWorld,
  loadWorldLevelsAsync,
} from "../content/loader";
import type { Level, WorldInfo } from "../content/types";
import {
  applyActivityToStreak,
  completeLab,
  deriveLevelStatus,
  evaluateBadges,
  getLevelState,
  gradeForLevel,
  isShortcutWaypoint,
  isWorldUnlocked,
  passChallenge,
  purchaseHint,
  recordChallengeAttempt,
  recordOpenerOutcome,
  recordPrediction,
  seedLeitnerConcepts,
  shouldPresentOpener,
} from "../engine";
import type { GradeResult } from "../graders/types";
import { LazyLab } from "../labs/registry";
import { labStatesEqual } from "../labs/shared/emit-guard";
import { parsePrediction } from "../labs/shared/prediction";
import { playFaultAnnotated, playWaypointCharted } from "../sound/sound";
import type { ProgressV1 } from "../storage/progress";
import { isGameFirstLevel } from "../components/player/game-first";
import GameFirstLevelPage from "./GameFirstLevelPage";
import { ChallengePanel } from "../components/player/ChallengePanel";
import { ConceptBlocks } from "../components/player/ConceptBlocks";
import { HintSheet } from "../components/player/HintSheet";
import { OpenerSlot } from "../components/player/OpenerSlot";
import { PlateFrame } from "../components/player/PlateFrame";
import { CompletionRitual } from "../components/player/CompletionRitual";
import { PressYourSeal } from "../components/player/PressYourSeal";
import {
  localToday,
  nextAfterLevel,
  openerConceptTag,
  parseMastery,
  parseOpener,
  parseShortcut,
} from "../components/player/player-lib";
import { buildStructure } from "../routes/structure";

export default function LevelPlayerPage() {
  const { worldId, levelId } = useParams();
  // Game-first prototype (design review): the flagged levels render
  // the play-first variant; every other level keeps this player, so
  // the two experiences can be compared on the same build.
  if (isGameFirstLevel(levelId)) return <GameFirstLevelPage />;
  return <LevelSession key={`${worldId ?? ""}:${levelId ?? ""}`} worldId={worldId} levelId={levelId} />;
}

function LevelSession({ worldId, levelId }: { worldId?: string; levelId?: string }) {
  const { progress, update, reducedMotion } = useProgress();
  const [loaded, setLoaded] = useState(false);
  const [labState, setLabState] = useState<unknown>(undefined);
  const [shortcutMode, setShortcutMode] = useState(false);
  const [sessionPass, setSessionPass] = useState<{ xpAwarded: number } | null>(null);

  const progressRef = useRef(progress);
  const labRecordedRef = useRef(false);
  useEffect(() => {
    progressRef.current = progress;
  }, [progress]);
  const applyNext = (next: ProgressV1) => {
    progressRef.current = next;
    update(() => next);
  };

  // Load-failure surface (code-review H-1): a rejected content load
  // shows ContentLoadError; retry re-runs the effect against the
  // loader's cleared pending entry. Keyed by worldId for safety,
  // though the route wrapper remounts this session per level anyway.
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

  /**
   * The lab-state seam (P0 fix — see labs/shared/emit-guard.ts).
   * This callback is STABLE across renders (useCallback over the
   * route params + the provider's stable `update`), and the stored
   * state is only replaced when an emission is not deep-equal to it,
   * so a fresh-but-identical emission object can never re-render the
   * page. The first emission of a lab mount also charts the lab
   * through the engine — guarded by labRecordedRef, so it fires
   * exactly once per mount, never per emission.
   */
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

  /**
   * Prediction commits (v1.0.1 defect 4): recorded in the save so a
   * return visit restores the gate's completed state. Stable identity
   * (route params + the ref pattern) — the lab seam must never see a
   * fresh callback per render (P0 fix discipline).
   */
  const handlePredictionCommit = useCallback(
    (answer: number, predictionPassed: boolean) => {
      if (!levelId) return;
      const next = recordPrediction(progressRef.current, levelId, answer, predictionPassed);
      progressRef.current = next;
      update(() => next);
    },
    [levelId, update],
  );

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

  const state = getLevelState(progress, level.id);
  const status = deriveLevelStatus(progress, structure, world.id, level.id);
  const worldUnlocked = isWorldUnlocked(progress, structure, world.id);
  const mastery = parseMastery(level);
  const grade = gradeForLevel(progress, level.id, mastery?.thresholds);
  const opener = parseOpener(level);
  const shortcut = parseShortcut(level);
  const isShortcut = isShortcutWaypoint(structure, world.id, level.id);
  const isFork = level.role === "fork";
  const passed = state.challengePassed;
  const hook = nextAfterLevel(world, levelsForWorld(world.id), level.id);

  /* ---------------------------- handlers ---------------------------- */
  /* handleLabState lives with the hooks above: it must stay a stable
     useCallback (P0 fix — see labs/shared/emit-guard.ts). */

  const handleGraded = (result: GradeResult, passXp: number) => {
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

  const handleOpenerAnswer = (correct: boolean): number => {
    if (!opener) return 0;
    const tag = openerConceptTag(progressRef.current, levelsForWorld(world.id), opener.sourceLevel);
    if (tag === null) return 0;
    const outcome = recordOpenerOutcome(progressRef.current, tag, correct, localToday());
    applyNext(outcome.progress);
    return outcome.xpAwarded;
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
            : `Chart the waypoint before this one first; the route is surveyed in order${isFork ? " along the spine" : ""}.`}
        </p>
        <p className="mt-4">
          <ViewTransitionLink to={`/world/${world.id}`} className="text-[var(--brand)] underline">
            ← Back to {world.territoryName ?? world.title}
          </ViewTransitionLink>
        </p>
      </div>
    );
  }

  const steps: { label: string; done: boolean }[] = [
    { label: "Lesson", done: true },
    ...(opener ? [{ label: "Opener", done: false }] : []),
    { label: "Lab", done: state.labCompleted },
    { label: "Challenge", done: passed },
    { label: "Charted", done: passed },
  ];

  const activeSpec = shortcutMode && shortcut ? shortcut.challenge.grader : level.challenge.grader;
  const activePrompt = shortcutMode && shortcut ? shortcut.challenge.prompt : level.challenge.prompt;
  const activePassXp = shortcutMode && shortcut ? shortcut.challenge.passXp : level.challenge.passXp;
  const activeArtefact =
    shortcutMode && shortcut ? shortcut.challenge.artefactLabel : level.challenge.artefactLabel;

  return (
    <div data-world={world.id} className="mx-auto max-w-[720px] px-4 py-6 sm:px-6">
      <p className="font-mono text-[0.75rem] uppercase tracking-[0.04em] text-[var(--accent)]">
        World {world.order} — {world.territoryName ?? world.title} · Waypoint {level.order}
        {isFork ? " · Side survey" : ""}
      </p>
      <h1 className="mt-1 font-display text-[1.6rem] font-bold leading-[1.15]">{level.title}</h1>
      <p className="mt-2 text-inkmuted">{level.subtitle}</p>

      <div className="mt-3 flex flex-wrap gap-2">
        {isFork && (
          <p className="rounded-full border border-[var(--accent)] px-3 py-1 font-mono text-[0.72rem] uppercase text-[var(--accent)]">
            Side survey — a fork branch: chart any 2 of the 3 branches for the Gatekeeper
          </p>
        )}
        {isShortcut && (
          <p className="rounded-full border border-[var(--accent)] px-3 py-1 font-mono text-[0.72rem] uppercase text-[var(--accent)]">
            Surveyor's Shortcut waypoint — a tighter survey is offered below
          </p>
        )}
        {grade && (
          <p className="rounded-full border border-[var(--border)] px-3 py-1 font-mono text-[0.72rem] uppercase">
            Survey grade {grade}
            {mastery?.note ? ` — ${mastery.metric ?? "artefact quality"}` : ""}
          </p>
        )}
      </div>

      <ol aria-label="Survey steps" className="mt-4 flex flex-wrap gap-2 font-mono text-[0.75rem] uppercase tracking-[0.04em]">
        {steps.map((step, i) => (
          <li
            key={step.label}
            className={`rounded-full border px-3 py-1 ${step.done ? "border-[var(--accent)] text-[var(--accent)]" : "border-[var(--border)]"}`}
          >
            {i + 1}. {step.label}
            {step.done ? " ✓" : ""}
          </li>
        ))}
      </ol>

      {/* Lesson */}
      <section aria-labelledby="lesson-title" className="mt-8">
        <h2 id="lesson-title" className="font-display text-[1.3rem] font-bold">
          Lesson
        </h2>
        {level.learningObjectives.length > 0 && (
          <>
            <p className="mt-1 text-sm text-inkmuted">By the end of this waypoint you can:</p>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
              {level.learningObjectives.map((o) => (
                <li key={o}>{o}</li>
              ))}
            </ul>
          </>
        )}
        <div className="mt-4">
          <ConceptBlocks blocks={level.concept.blocks} />
        </div>
      </section>

      {/* Retrieval opener */}
      {opener && shouldPresentOpener(progress, opener) && (
        <div className="mt-8">
          <OpenerSlot
            key={opener.id}
            opener={opener}
            sourceTitle={getLevel(opener.sourceLevel)?.title}
            onAnswer={handleOpenerAnswer}
          />
        </div>
      )}

      {/* Lab */}
      <section aria-labelledby="lab-title" className="mt-8">
        <h2 id="lab-title" className="sr-only">
          Lab — operate the machine
        </h2>
        <PlateFrame
          worldOrder={world.order}
          coordinate={`W${world.order} · ${(world.territoryName ?? world.title).toUpperCase()} · WAYPOINT ${level.order}`}
          caption={(() => {
            // Cinematic F7 / panel R3 A3: the prediction is the
            // frame's lower-third — the question asked OVER the
            // machine, in the frame's bottom band, not a form above
            // the picture. The gate itself still lives in the lab
            // shell; the caption carries its question onto the plate.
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
            Lab charted ✓ — the machine's state feeds the challenge below.
          </p>
        )}
      </section>

      {/* Challenge */}
      <section aria-labelledby="challenge-title" className="mt-8">
        <h2 id="challenge-title" className="font-display text-[1.3rem] font-bold">
          Challenge
        </h2>
        {shortcut && (
          <div className="mt-3 rounded-[var(--radius-instrument)] border border-[var(--accent)] px-4 py-3">
            <p className="font-display font-bold">{shortcut.label}</p>
            {shortcut.rule && <p className="mt-1 text-sm leading-relaxed">{shortcut.rule}</p>}
            <button
              type="button"
              onClick={() => setShortcutMode((m) => !m)}
              aria-pressed={shortcutMode}
              className="mt-2 rounded-[var(--radius-instrument)] border-2 border-[var(--accent)] px-3 py-1.5 font-mono text-[0.8rem] font-bold text-[var(--accent)]"
            >
              {shortcutMode ? "Back to the standard survey" : "Take the Shortcut survey"}
            </button>
          </div>
        )}
        <div className="mt-4">
          <ChallengePanel
            key={`${level.id}-${shortcutMode ? "shortcut" : "standard"}`}
            seedKey={`${level.id}-${shortcutMode ? "shortcut" : "standard"}`}
            prompt={activePrompt}
            spec={activeSpec}
            artefactLabel={activeArtefact}
            passXp={activePassXp}
            labState={labState}
            reducedMotion={reducedMotion}
            onGraded={(result) => handleGraded(result, activePassXp)}
            priorResult={
              // Only results banked BEFORE this session count as
              // "prior": an in-session pass (sessionPass set) keeps
              // the live verdict the learner just earned.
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
