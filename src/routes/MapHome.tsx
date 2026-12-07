import { Suspense, useEffect, useState } from "react";
import { levelsForWorld, loadLevelsAsync, loadWorlds } from "../content/loader";
import type { Level } from "../content/types";
import {
  deriveLevelStatus,
  getLevelState,
  isWorldUnlocked,
  worldPartition,
} from "../engine";
import { ContentLoadError } from "../components/ErrorBoundary";
import { lazyWithRecovery } from "../components/lazy-recovery";
import { useProgress } from "../components/progress-context";
import { ViewTransitionLink } from "../components/ViewTransitionLink";
import { bossGateState, buildStructure } from "./structure";

const STATE_LABEL = {
  completed: "Charted",
  "in-progress": "In progress",
  available: "Uncharted — ready",
  locked: "Locked",
} as const;

// Level 0 (panel M1-5) is a lazy chunk: the landing playground must
// never weigh down the entry bundle it sits on. lazyWithRecovery
// (v1.2.1): this was the chunk whose stale-build failure dead-ended
// the home route — it now retries and heals by guarded reload.
const LevelZero = lazyWithRecovery(() => import("../features/level0/LevelZero"));

// Cinematic F4 (panel R2) / R3 A2 — the establishing shot fires at most
// once per browser session (a full page load starts a new session;
// SPA route changes do not). Intra-session returns to the map are the
// learner's own scroll story, never re-anchored.
let mapAnchorFired = false;

/**
 * The Atlas (route `/`) — home = syllabus = save file (design-system §8.1).
 * Territories and waypoints are a real list of links in DOM order (the
 * drawn route is a presentational SVG layer, aria-hidden); states are
 * text-labelled, never colour-only.
 *
 * Content loads per world: the page awaits `loadLevelsAsync()` before
 * reading the sync accessors (the loader's contract — reading first
 * can render an empty cache on first paint). Waypoints render from
 * the shared fork-aware structure (M1-16): the spine as the route,
 * the fork group as side surveys, and the boss card carries the same
 * gate state the boss player itemises.
 */
export default function MapHome() {
  const { progress } = useProgress();
  const [loaded, setLoaded] = useState(false);
  // Load-failure surface (code-review H-1): a rejected content load
  // shows ContentLoadError with a retry that re-runs this effect
  // (the loader clears its pending entry on failure, so the retry is
  // a fresh fetch, not a replayed rejection).
  const [loadError, setLoadError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    void loadLevelsAsync()
      .then(() => {
        if (live) setLoaded(true);
      })
      .catch(() => {
        if (live) setLoadError(true);
      });
    return () => {
      live = false;
    };
  }, [attempt]);

  // F4 establishing shot (R3 A2): on the session's first map mount, a
  // RETURNING learner whose current waypoint sits off-screen is
  // anchored to it — one instant jump, positioned by the waypoint's
  // CSS scroll-margin (.gq-map-anchor parks it in the upper third).
  // Conditions, all required: the expedition has begun (a fresh chart
  // opens on the brief + Level 0, which ARE the establishing shot),
  // restored scroll is at the top, and the waypoint is below the fold.
  // No scroll listeners, no easing, no hijacking — a single declarative
  // anchor under narrow conditions, then never again this session.
  useEffect(() => {
    if (!loaded || mapAnchorFired) return;
    mapAnchorFired = true;
    const begun =
      progress.lifetimeXp > 0 ||
      progress.bossesPassed.length > 0 ||
      Object.values(progress.levels).some((l) => l.status !== "locked");
    if (!begun || window.scrollY > 0) return;
    const el = document.getElementById("current-waypoint");
    if (!el) return;
    if (el.getBoundingClientRect().top < window.innerHeight) return;
    el.scrollIntoView({ behavior: "instant", block: "start" });
  }, [loaded, progress]);

  if (loadError) {
    return (
      <ContentLoadError
        what="The Atlas chart data"
        onRetry={() => {
          setLoadError(false);
          setAttempt((a) => a + 1);
        }}
      />
    );
  }

  if (!loaded) {
    return (
      <p
        role="status"
        className="mx-auto max-w-[1120px] px-4 py-10 font-mono text-sm text-inkmuted"
      >
        Unrolling the chart…
      </p>
    );
  }

  const worlds = loadWorlds();
  const structure = buildStructure();
  // The current waypoint (F4): the first reachable, unfinished level in
  // route order across unlocked territories — where the expedition
  // actually stands. Its row carries the anchor id + scroll-margin
  // class the establishing shot targets.
  const currentLevelId = ((): string | null => {
    for (const entry of structure) {
      if (!isWorldUnlocked(progress, structure, entry.worldId)) continue;
      const partition = worldPartition(entry);
      for (const id of [...partition.spine, ...partition.fork]) {
        const status = deriveLevelStatus(
          progress,
          structure,
          entry.worldId,
          id,
        );
        if (status === "available" || status === "in-progress") return id;
      }
    }
    return null;
  })();
  const placed = progress.placement !== null;
  // Level 0 (M1-5) is for first-time visitors only: a fresh chart —
  // no XP, nothing charted, no boss faced. Once the expedition has
  // begun, the map is the landing.
  const fresh =
    progress.lifetimeXp === 0 &&
    progress.bossesPassed.length === 0 &&
    !Object.values(progress.levels).some((l) => l.status !== "locked");
  const firstLevelId = structure[0]?.levelIds[0];
  const firstLevelPath = firstLevelId
    ? `/world/${structure[0].worldId}/level/${firstLevelId}`
    : "/world/world-01";
  // Placement entry point (M1-14): the door exists only after Level 1
  // is complete — never as an equal-weight door on screen two.
  const levelOneDone = firstLevelId
    ? getLevelState(progress, firstLevelId).challengePassed
    : false;
  // Panel R2 (Narrative F1): the Expedition Brief states the through-line
  // once and then lives here as the map header's standing text. It is
  // content (worlds.json, World 1), not shell copy.
  const brief = worlds.find((w) => w.expeditionBrief)?.expeditionBrief;

  return (
    <div className="mx-auto max-w-[1120px] px-4 py-6 sm:px-6">
      <h1 className="font-display text-[2rem] font-bold leading-[1.1]">
        The Latent Atlas
      </h1>
      {brief ? (
        <div className="mt-2 max-w-[65ch] text-inkmuted">
          {brief.split("\n").map((line) => (
            <p key={line} className="mt-1 first:mt-0">
              {line}
            </p>
          ))}
        </div>
      ) : (
        <p className="mt-2 max-w-[65ch] text-inkmuted">
          You are charting the hidden geography inside a language model. Each
          territory is surveyed waypoint by waypoint; a territory's Gatekeeper
          boss — not XP alone — opens the next.
        </p>
      )}

      {fresh && (
        <Suspense
          fallback={
            <p role="status" className="mt-6 font-mono text-sm text-inkmuted">
              Winding up the Sorting Machine…
            </p>
          }
        >
          <LevelZero firstLevelPath={firstLevelPath} />
        </Suspense>
      )}

      {!placed && (
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <ViewTransitionLink
            to="/world/world-01"
            className="rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-4"
          >
            <strong className="font-display">Begin at the Coast</strong>
            <span className="mt-1 block text-sm text-inkmuted">
              Start with World 1 — Foundations, from the first token.
            </span>
          </ViewTransitionLink>
          {levelOneDone ? (
            <ViewTransitionLink
              to="/placement"
              className="rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-4"
            >
              <strong className="font-display">
                Experienced? Challenge a Gatekeeper
              </strong>
              <span className="mt-1 block text-sm text-inkmuted">
                Take the Placement Survey and prove your way forward.
              </span>
            </ViewTransitionLink>
          ) : (
            <div
              aria-disabled="true"
              className="rounded-[var(--radius-card)] border border-dashed border-[var(--border)] bg-[var(--surface)] p-4 opacity-80"
            >
              <strong className="font-display">Placement Survey</strong>
              <span className="mt-1 block text-sm text-inkmuted">
                Unlocks after Waypoint 1 — the survey is only offered once
                you have worked a machine yourself.
              </span>
            </div>
          )}
        </div>
      )}

      {worlds.map((world) => {
        const unlocked = isWorldUnlocked(progress, structure, world.id);
        const bossPassed = progress.bossesPassed.includes(world.id);
        const levels = levelsForWorld(world.id).filter(
          (l) => l.type === "level",
        );
        const entry = structure.find((w) => w.worldId === world.id);
        const partition = entry ? worldPartition(entry) : null;
        const byId = new Map(levels.map((l) => [l.id, l]));
        const inOrder = (ids: readonly string[]): Level[] =>
          ids
            .map((id) => byId.get(id))
            .filter((l): l is Level => l !== undefined);
        const spineLevels = partition ? inOrder(partition.spine) : levels;
        const forkLevels =
          partition?.forked === true ? inOrder(partition.fork) : [];
        const gate = entry ? bossGateState(progress, structure, world.id) : null;

        const waypointRow = (level: Level, fork: boolean) => {
          const state = deriveLevelStatus(
            progress,
            structure,
            world.id,
            level.id,
          );
          const isCurrent = level.id === currentLevelId;
          return (
            <li
              key={level.id}
              id={isCurrent ? "current-waypoint" : undefined}
              className={isCurrent ? "gq-map-anchor" : undefined}
            >
              <ViewTransitionLink
                to={`/world/${world.id}/level/${level.id}`}
                className="flex min-h-11 items-center gap-3 rounded-[var(--radius-card)] border border-[var(--border)] px-3 py-2"
                aria-label={`${fork ? "Side survey waypoint" : "Waypoint"} ${level.order}: ${level.title} — ${STATE_LABEL[state]}`}
              >
                <span
                  aria-hidden="true"
                  className={`grid size-8 shrink-0 place-items-center rounded-full border-2 font-display text-sm font-bold ${
                    state === "completed"
                      ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--bg)]"
                      : state === "locked"
                        ? "border-dashed border-[var(--border)] text-inkmuted"
                        : "border-[var(--accent)] text-[var(--accent)]"
                  }`}
                >
                  {state === "completed" ? "✓" : level.order}
                </span>
                <span className="flex-1">
                  <span className="block font-medium">{level.title}</span>
                  <span className="block text-[0.75rem] uppercase tracking-[0.04em] text-inkmuted">
                    {STATE_LABEL[state]}
                    {fork ? " · Side survey" : ""} · {level.estimatedMinutes}{" "}
                    min · {level.xpReward} XP
                  </span>
                </span>
              </ViewTransitionLink>
            </li>
          );
        };

        return (
          <section
            key={world.id}
            data-world={world.id}
            aria-labelledby={`map-${world.id}`}
            className="contour mt-8 overflow-hidden rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-6"
          >
            <div className="relative">
              {/* Narrative F2: the map renders PLACES, not syllabus labels —
                  territoryName is the header, the syllabus title is the
                  secondary line, and the world's survey question (F1) is
                  the question this territory answers. */}
              <p className="font-mono text-[0.75rem] uppercase tracking-[0.04em] text-[var(--accent)]">
                World {world.order} · {world.title}
              </p>
              <h2
                id={`map-${world.id}`}
                className="mt-1 font-display text-[1.6rem] font-bold leading-[1.15]"
              >
                <ViewTransitionLink
                  to={`/world/${world.id}`}
                  className="hover:underline"
                >
                  {world.territoryName ?? world.title}
                </ViewTransitionLink>
              </h2>
              {world.surveyQuestion && (
                <p className="mt-1 font-display text-[1.05rem] leading-snug">
                  {world.surveyQuestion}
                </p>
              )}
              <p className="mt-1 text-sm text-inkmuted">{world.subtitle}</p>
              <p className="mt-2 font-mono text-[0.75rem] text-inkmuted">
                {unlocked
                  ? bossPassed
                    ? "Territory charted — Gatekeeper passed"
                    : "Territory open"
                  : `Locked — pass World ${world.order - 1} boss to chart this territory`}
              </p>

              {spineLevels.length > 0 || forkLevels.length > 0 ? (
                <>
                  <ol className="mt-4 space-y-2">
                    {spineLevels.map((level) => waypointRow(level, false))}
                  </ol>
                  {partition?.forked === true && forkLevels.length > 0 && (
                    <div className="mt-5">
                      <h3 className="font-mono text-[0.75rem] font-bold uppercase tracking-[0.05em]">
                        Side surveys — fork branches
                      </h3>
                      <p className="mt-1 text-sm text-inkmuted">
                        Chart any {partition.forkRequired} of{" "}
                        {partition.fork.length} branches for the Gatekeeper;
                        the rest stay open afterwards.
                      </p>
                      <ol className="mt-2 space-y-2">
                        {forkLevels.map((level) => waypointRow(level, true))}
                      </ol>
                    </div>
                  )}
                </>
              ) : (
                <p className="mt-4 text-sm text-inkmuted">
                  Waypoints for this territory are being surveyed.
                </p>
              )}

              <ViewTransitionLink
                to={`/world/${world.id}/boss`}
                className="mt-3 flex min-h-11 items-center gap-3 rounded-[var(--radius-card)] border-2 border-double border-[var(--accent)] px-3 py-2"
              >
                <span className="font-display font-bold">
                  Boss — Gatekeeper of {world.territoryName ?? world.title}:{" "}
                  {world.bossTitle}
                </span>
                <span className="ml-auto font-mono text-[0.75rem] uppercase text-inkmuted">
                  {gate?.passed
                    ? "Passed ✓"
                    : gate?.attemptable
                      ? "Gate open"
                      : "Not yet passed"}
                </span>
              </ViewTransitionLink>
              {gate?.forked === true && !gate.passed && (
                <p className="mt-2 font-mono text-[0.75rem] text-inkmuted">
                  Gatekeeper gate: spine labs charted {gate.spineCharted} of{" "}
                  {gate.spineTotal} · side surveys charted {gate.forkCharted}{" "}
                  of {gate.forkTotal} (any {gate.forkRequired} needed)
                </p>
              )}
            </div>
          </section>
        );
      })}
    </div>
  );
}
