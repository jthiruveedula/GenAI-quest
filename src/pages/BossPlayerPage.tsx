/**
 * Boss player (M1-T8, Builder D) — route `/world/:worldId/boss`.
 *
 * The Gatekeeper survey. Locked: the gate state is shown honestly —
 * every spine waypoint's charted status and the fork quota (any 2 of
 * 3 branches) — with the standing line that XP alone does not open
 * this gate. Open: the Cinematic F3 cold open runs first (the machine
 * misbehaves before any symptom text exists), then the brief, the
 * retrieval opener, and the fault-selection challenge over the
 * artefact, graded by the boss's set-match spec with labelled
 * feedback. A pass records the REAL score + banked extras through
 * passBoss (panel R2 Finding 1), seeds the boss's Leitner concepts,
 * and closes with the epilogue, Press Your Seal, the departure line,
 * the next-world teaser, and the forward hook.
 */

import { useEffect, useRef, useState } from "react";
import { Navigate, useParams } from "react-router-dom";
import { ContentLoadError } from "../components/ErrorBoundary";
import { ViewTransitionLink } from "../components/ViewTransitionLink";
import { useProgress } from "../components/progress-context";
import {
  getLevel,
  getWorld,
  levelsForWorld,
  loadWorldLevelsAsync,
  loadWorlds,
} from "../content/loader";
import type { Level, WorldInfo } from "../content/types";
import {
  applyActivityToStreak,
  evaluateBadges,
  getLevelState,
  gradeForLevel,
  gradeHasExtras,
  isBossAttemptable,
  markWorldSkipped,
  nextRank,
  passBoss,
  placementChallengeWorld,
  purchaseHint,
  recordChallengeAttempt,
  recordOpenerOutcome,
  seedLeitnerConcepts,
  shouldPresentOpener,
  worldPartition,
} from "../engine";
import type { GradeResult } from "../graders/types";
import { grade } from "../graders/grade";
import { playFaultAnnotated, playWaypointCharted } from "../sound/sound";
import type { ProgressV1 } from "../storage/progress";
import { BossArtefact } from "../components/player/BossArtefact";
import { ConceptBlocks } from "../components/player/ConceptBlocks";
import { HintSheet } from "../components/player/HintSheet";
import { OpenerSlot } from "../components/player/OpenerSlot";
import { CompletionRitual, CompletionXp } from "../components/player/CompletionRitual";
import { PlateFrame } from "../components/player/PlateFrame";
import { PressYourSeal } from "../components/player/PressYourSeal";
import { FirstBossSavePrompt } from "../features/profile/FirstBossSavePrompt";
import {
  localToday,
  nextAfterBoss,
  openerConceptTag,
  parseMastery,
  parseOpener,
} from "../components/player/player-lib";
import { buildStructure } from "../routes/structure";

export default function BossPlayerPage() {
  const { worldId } = useParams();
  return <BossSession key={worldId ?? ""} worldId={worldId} />;
}

function BossSession({ worldId }: { worldId?: string }) {
  const { progress, update, reducedMotion } = useProgress();
  const [loaded, setLoaded] = useState(false);
  const [briefShown, setBriefShown] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [verdict, setVerdict] = useState<GradeResult | null>(null);
  const [sessionPass, setSessionPass] = useState<{ xpAwarded: number } | null>(null);
  const [nextLevels, setNextLevels] = useState<Level[]>([]);
  const verdictRef = useRef<HTMLDivElement | null>(null);

  const progressRef = useRef(progress);
  useEffect(() => {
    progressRef.current = progress;
  }, [progress]);
  const applyNext = (next: ProgressV1) => {
    progressRef.current = next;
    update(() => next);
  };

  const world: WorldInfo | undefined = worldId ? getWorld(worldId) : undefined;
  const worlds = loadWorlds();
  const nextWorld = world ? worlds.find((w) => w.order === world.order + 1) : undefined;

  // Load-failure surface (code-review H-1): a rejected load of THIS
  // world shows ContentLoadError; retry re-runs the effect against
  // the loader's cleared pending entry.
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

  useEffect(() => {
    let live = true;
    if (nextWorld) {
      void loadWorldLevelsAsync(nextWorld.id)
        .then(() => {
          if (live) setNextLevels(levelsForWorld(nextWorld.id));
        })
        .catch(() => {
          // The next-world teaser is an enhancement, not this page's
          // content: a failed load degrades to no teaser (the state
          // it already starts in) rather than failing the boss page.
          // The catch exists so the rejection is handled, not lost.
        });
    }
    return () => {
      live = false;
    };
  }, [nextWorld]);

  if (!world) return <Navigate to="/404" replace />;

  if (worldId && failedWorld === worldId) {
    return (
      <ContentLoadError
        what="The Gatekeeper's chart"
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
        Approaching the Gatekeeper…
      </p>
    );
  }

  const boss = getLevel(world.bossId);
  const structure = buildStructure();
  const passed = progress.bossesPassed.includes(world.id);
  // The placement proof challenge (§7.6, panel M1-15): a learner whose
  // recorded placement recommends the NEXT world may attempt THIS
  // world's Gatekeeper cold — the engine's one lab-gate bypass. T10
  // wires the flag the engine already supports; without it, a placed
  // learner following the survey's own action hit a locked gate.
  const placementChallenge =
    progress.placement !== null &&
    placementChallengeWorld(progress.placement.recommendedWorld, structure) ===
      world.id;
  const attemptable = isBossAttemptable(progress, structure, world.id, {
    viaPlacementChallenge: placementChallenge,
  });
  const mastery = boss ? parseMastery(boss) : null;
  const bossGrade = boss ? gradeForLevel(progress, boss.id, mastery?.thresholds) : null;
  const opener = boss ? parseOpener(boss) : null;

  if (!boss) {
    return (
      <div className="mx-auto max-w-[720px] px-4 py-6 sm:px-6">
        <h1 className="font-display text-[1.6rem] font-bold">The Gatekeeper is not yet surveyed</h1>
        <p className="mt-2 text-inkmuted">
          This territory's boss content is still being prepared.
        </p>
        <p className="mt-4">
          <ViewTransitionLink to={`/world/${world.id}`} className="text-[var(--brand)] underline">
            ← Back to {world.territoryName ?? world.title}
          </ViewTransitionLink>
        </p>
      </div>
    );
  }

  /* ------------------------- gate (locked) ------------------------- */

  if (!attemptable && !passed) {
    const entry = structure.find((w) => w.worldId === world.id);
    const partition = entry ? worldPartition(entry) : null;
    const byId = new Map(levelsForWorld(world.id).map((l) => [l.id, l]));
    const charted = (id: string) => getLevelState(progress, id).labCompleted;
    const forkCharted = partition?.fork.filter(charted).length ?? 0;
    return (
      <div data-world={world.id} className="mx-auto max-w-[720px] px-4 py-6 sm:px-6">
        <p className="font-mono text-[0.75rem] uppercase tracking-[0.04em] text-[var(--accent)]">
          World {world.order} — {world.territoryName ?? world.title} · Boss — Gatekeeper
        </p>
        <h1 className="mt-1 font-display text-[1.6rem] font-bold leading-[1.15]">{boss.title}</h1>
        <p className="mt-2 text-inkmuted">{boss.subtitle}</p>

        <div className="mt-6">
          <PlateFrame
            worldOrder={world.order}
            coordinate={`W${world.order} · ${(world.territoryName ?? world.title).toUpperCase()} · GATEKEEPER GATE`}
            caption="Pass to chart the next territory. XP alone does not open this gate."
          >
            <h2 className="font-display text-lg font-bold">The gate is not yet open</h2>
            <p className="mt-1 text-sm leading-relaxed">
              The Gatekeeper opens on the spine plus any two fork branches. Here is exactly where
              the survey stands:
            </p>
            {partition && (
              <>
                <h3 className="mt-4 font-mono text-[0.75rem] font-bold uppercase tracking-[0.05em]">
                  Spine — every lab charted ({partition.spine.filter(charted).length} of{" "}
                  {partition.spine.length})
                </h3>
                <ul className="mt-1 space-y-1 text-sm">
                  {partition.spine.map((id) => (
                    <li key={id}>
                      {charted(id) ? "✓ Charted" : "○ Not charted"} —{" "}
                      <ViewTransitionLink to={`/world/${world.id}/level/${id}`} className="text-[var(--brand)] underline">
                        {byId.get(id)?.title ?? id}
                      </ViewTransitionLink>
                    </li>
                  ))}
                </ul>
                {partition.forked && (
                  <>
                    <h3 className="mt-4 font-mono text-[0.75rem] font-bold uppercase tracking-[0.05em]">
                      Fork branches — any {partition.forkRequired} of {partition.fork.length}{" "}
                      charted ({forkCharted} of {partition.fork.length})
                    </h3>
                    <ul className="mt-1 space-y-1 text-sm">
                      {partition.fork.map((id) => (
                        <li key={id}>
                          {charted(id) ? "✓ Charted" : "○ Not charted"} —{" "}
                          <ViewTransitionLink to={`/world/${world.id}/level/${id}`} className="text-[var(--brand)] underline">
                            {byId.get(id)?.title ?? id}
                          </ViewTransitionLink>{" "}
                          <span className="text-inkmuted">(side survey)</span>
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </>
            )}
          </PlateFrame>
        </div>
        <p className="mt-4">
          <ViewTransitionLink to={`/world/${world.id}`} className="text-[var(--brand)] underline">
            ← Back to {world.territoryName ?? world.title}
          </ViewTransitionLink>
        </p>
      </div>
    );
  }

  /* ---------------------------- handlers ---------------------------- */

  const handleGraded = (result: GradeResult) => {
    const today = localToday();
    const nowIso = new Date().toISOString();
    let next = recordChallengeAttempt(progressRef.current, boss.id, result);
    next = applyActivityToStreak(next, today, "challenge-attempt");
    if (result.pass) {
      const bossResult = passBoss(next, world.id, {
        bossLevelId: boss.id,
        contentVersion: boss.contentVersion,
        nowIso,
        score01: result.score01,
        extrasBanked: gradeHasExtras(result),
      });
      next = bossResult.progress;
      // A cold pass under the placement challenge is a boss-skip
      // (§7.2): the world is marked skipped so its levels become
      // available-not-completed. markWorldSkipped itself refuses when
      // the learner passed levels honestly, so this cannot mislabel a
      // worked-through world.
      if (placementChallenge) {
        next = markWorldSkipped(next, world.id, nowIso, structure);
      }
      next = seedLeitnerConcepts(next, boss.concepts, today);
      setSessionPass({ xpAwarded: bossResult.xpAwarded });
      playWaypointCharted();
    } else {
      playFaultAnnotated();
    }
    next = evaluateBadges(next, { worlds: structure }, nowIso).progress;
    applyNext(next);
  };

  const submitReport = () => {
    const result = grade(boss.challenge.grader, selected);
    setVerdict(result);
    handleGraded(result);
    requestAnimationFrame(() => verdictRef.current?.focus({ preventScroll: false }));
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
    const result = purchaseHint(progressRef.current, boss.id, { isBoss: true });
    applyNext(result.progress);
  };

  const hook = nextAfterBoss(worlds, world, nextLevels);
  const showBrief = briefShown || passed;

  // Panel R3 B1: the minimum-route finisher (spine + any 2 of the 3
  // fork branches) passes the Gatekeeper BELOW the next rank, with
  // the uncharted side survey(s) as the missing piece. When — and
  // only when — that is exactly where this learner stands, the
  // boss-pass surface says so, from real progress: the pull back
  // into the territory is spoken, not a silent dead end.
  const upcomingRank = nextRank(progress.lifetimeXp);
  const bossEntry = structure.find((w) => w.worldId === world.id);
  const bossPartition = bossEntry ? worldPartition(bossEntry) : null;
  const unchartedFork = bossPartition
    ? bossPartition.fork.filter((id) => !getLevelState(progress, id).challengePassed)
    : [];
  const showRankPull = passed && upcomingRank !== null && unchartedFork.length > 0;

  const faultCount =
    boss.challenge.grader.kind === "set-match" ? boss.challenge.grader.expected.length : 0;

  /* ----------------------------- render ----------------------------- */

  return (
    <div data-world={world.id} className="gq-boss">
      <ViewTransitionLink to={`/world/${world.id}`} className="gq-desk-back">
        <span aria-hidden="true">← </span>
        {world.territoryName ?? world.title}
      </ViewTransitionLink>
      <p className="font-mono text-[0.75rem] uppercase tracking-[0.04em] text-[var(--accent)]">
        World {world.order} — {world.territoryName ?? world.title} · Boss — Gatekeeper
      </p>
      <h1 className="mt-1 font-display text-[1.75rem] font-bold leading-[1.12] sm:text-[2rem]">{boss.title}</h1>
      <p className="mt-2 text-inkmuted">{boss.subtitle}</p>
      {bossGrade && (
        <p className="mt-3 inline-block rounded-full border border-[var(--border)] px-3 py-1 font-mono text-[0.72rem] uppercase">
          Survey grade {bossGrade}
        </p>
      )}

      {/* The cold open: the machine misbehaves before any symptom text. */}
      <section aria-labelledby="boss-machine-title" className="mt-6">
        <h2 id="boss-machine-title" className="sr-only">
          The Gatekeeper's machine
        </h2>
        <PlateFrame
          worldOrder={world.order}
          coordinate={`W${world.order} · ${(world.territoryName ?? world.title).toUpperCase()} · GATEKEEPER SURVEY`}
          caption={showBrief ? boss.lab.title : undefined}
        >
          <BossArtefact
            level={boss}
            reducedMotion={reducedMotion}
            startOpen={passed}
            selected={selected}
            onToggle={(id, checked) => {
              setVerdict(null);
              setSelected((prev) => (checked ? [...prev, id] : prev.filter((x) => x !== id)));
            }}
            revealed={passed}
            interactive={showBrief}
            onColdOpenDone={() => setBriefShown(true)}
            footer={
              <>
            <button
              type="button"
              onClick={submitReport}
              disabled={selected.length === 0}
              className="gq-button-primary mt-4 w-full"
            >
              Submit fault report
            </button>

            {verdict && (
              <div
                ref={verdictRef}
                tabIndex={-1}
                role="status"
                aria-live="polite"
                className="mt-5 rounded-[var(--radius-instrument)] border border-[var(--border)] bg-[var(--surface)] px-4 py-3 outline-none"
              >
                <p className="font-display text-lg font-bold">
                  {verdict.pass ? "The gate opens." : "The Gatekeeper keeps the gate — for now."}
                </p>
                {verdict.feedback.length > 0 ? (
                  <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
                    {verdict.feedback.map((f, i) => (
                      <li key={`${f.key}-${i}`}>{f.message}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-1 font-mono text-[0.8rem] text-inkmuted">
                    {verdict.score01 === 1
                      ? "Recall 100% — the full fault set, cleanly reported."
                      : `${Math.round(verdict.score01 * faultCount)} of ${faultCount} found, the gate opens.`}
                  </p>
                )}
                {!verdict.pass && (
                  <p className="mt-2 text-sm text-inkmuted">
                    Re-inspect the machine and amend the report — retries are free and unlimited.
                  </p>
                )}
              </div>
            )}
              </>
            }
          />
        </PlateFrame>
      </section>

      {showBrief && (
        <>
          <section aria-labelledby="boss-brief-title" className="gq-sec gq-boss-prose">
            <h2 id="boss-brief-title" className="font-display text-[1.3rem] font-bold">
              The brief — what the crew reported
            </h2>
            <div className="mt-3">
              <ConceptBlocks blocks={boss.concept.blocks} />
            </div>
          </section>

          {opener && shouldPresentOpener(progress, opener) && (
            <div className="gq-boss-prose mt-8">
              <OpenerSlot
                key={opener.id}
                opener={opener}
                sourceTitle={getLevel(opener.sourceLevel)?.title}
                onAnswer={handleOpenerAnswer}
              />
            </div>
          )}

          <section aria-labelledby="boss-challenge-title" className="gq-sec gq-boss-prose gq-challenge">
            <h2 id="boss-challenge-title" className="font-display text-[1.3rem] font-bold">
              Challenge — file the fault report
            </h2>
            <p className="mt-2 leading-relaxed">{boss.challenge.prompt}</p>
            <p className="mt-1 font-mono text-[0.75rem] uppercase tracking-[0.04em] text-inkmuted">
              Artefact: {boss.challenge.artefactLabel} · Reward {boss.challenge.passXp} XP · No
              attempt cap
            </p>
            <div className="gq-ledger mt-5">
              <HintSheet
                levelId={boss.id}
                hints={boss.hints}
                isBoss
                progress={progress}
                onBuy={handleBuyHint}
              />
            </div>
          </section>
        </>
      )}

      {passed && (
        <CompletionRitual
          worldId={world.id}
          titleId="boss-passed-title"
          title={`${world.territoryName ?? world.title} — Gatekeeper passed`}
          summary={
            <>
              {/* A fresh award is stated once, beside the rank bar. */}
              {[
                sessionPass === null
                  ? "Passed on an earlier expedition"
                  : sessionPass.xpAwarded > 0
                    ? null
                    : "Replay pass — XP and freeze were already banked; the grade can still rise",
                bossGrade ? `Survey grade ${bossGrade}` : null,
              ]
                .filter(Boolean)
                .join(" · ")}
            </>
          }
        >
          {showRankPull && upcomingRank && (
            <p className="mt-2 text-center font-mono text-[0.8rem]">
              {upcomingRank.name}: {progress.lifetimeXp} / {upcomingRank.minLifetimeXp} —{" "}
              {unchartedFork.length === 1
                ? "one side survey remains"
                : `${unchartedFork.length} side surveys remain`}{" "}
              uncharted in this territory.
            </p>
          )}
          {boss.epilogue && (
            <p className="mx-auto mt-3 max-w-[560px] leading-relaxed">{boss.epilogue}</p>
          )}
          <PressYourSeal
            worldOrder={world.order}
            face={`W${world.order}`}
            territory={world.territoryName ?? world.title}
            alreadySet={sessionPass === null}
            reducedMotion={reducedMotion}
          />
          {/* Panel M1-14: the install/export ask lives HERE — the
              session of the first Gatekeeper fall, framed as a win —
              and nowhere earlier. */}
          {sessionPass !== null && progress.bossesPassed.length === 1 && (
            <FirstBossSavePrompt
              territoryName={world.territoryName ?? world.title}
            />
          )}
          {boss.departureLine && (
            <p className="mx-auto mt-2 max-w-[520px] text-center italic leading-relaxed">
              {boss.departureLine}
            </p>
          )}
          {boss.nextWorldTeaser && (
            <p className="mx-auto mt-3 max-w-[560px] border-t border-[var(--border)] pt-3 text-center leading-relaxed">
              {boss.nextWorldTeaser}
            </p>
          )}
          {sessionPass !== null && (
            <CompletionXp
              xp={sessionPass.xpAwarded}
              note="banked · a streak freeze is banked with it"
              lifetimeXp={progress.lifetimeXp}
            />
          )}
          <div className="gq-completion-actions">
            <ViewTransitionLink to={hook.to} className="gq-button-primary">
              {hook.label} →
            </ViewTransitionLink>
            <ViewTransitionLink to="/" className="gq-plate-back">
              Back to the Atlas
            </ViewTransitionLink>
          </div>
        </CompletionRitual>
      )}
    </div>
  );
}
