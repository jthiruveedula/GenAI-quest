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
import { bossGateState, buildStructure, nextObjective } from "./structure";
import {
  LEG_CAP,
  chartedShare,
  type StopState,
} from "../components/map/chart-model";
import { AtlasPlate } from "../components/map/AtlasPlate";
import { RouteStops } from "../components/map/RouteStops";
import {
  STATUS_LABEL,
  type DiscModel,
  type StopModel,
} from "../components/map/types";
import "../components/map/map.css";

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

  // Fresh-chart test needs only progress, so it is known on the first
  // frame. Everything the hero shows before content loads is final for
  // a first-time visitor; a returning visitor's status + CTA get a
  // reserved block (.gq-atlas__act[data-returning]) so their arrival shifts nothing.
  // A fully charted save has no CTA to wait for, so it reserves no block.
  const fresh =
    progress.lifetimeXp === 0 &&
    progress.bossesPassed.length === 0 &&
    !Object.values(progress.levels).some((l) => l.status !== "locked");

  // Level 0's slot sits above the route list. It is in the tree from the
  // first frame with its height reserved (.gq-level0-slot), so neither the
  // content load nor the lazy chunk pushes the route down under a reader.
  const levelZeroFallback = (
    <p role="status" className="mt-6 font-mono text-sm text-inkmuted">
      Winding up the Sorting Machine…
    </p>
  );

  const worlds = loadWorlds();
  const structure = buildStructure();
  // Where the expedition stands: the next waypoint, or a waiting
  // Gatekeeper. A current waypoint's disc carries the anchor id +
  // scroll-margin class the establishing shot (F4) targets.
  // Before content loads the same page is drawn from worlds.json and the
  // save alone: waypoints are blanks, the rest is already final.
  const objective = loaded
    ? nextObjective(progress, structure)
    : (() => {
        const next = worlds.find((w) => !progress.bossesPassed.includes(w.id));
        return next
          ? ({ kind: "gate", worldId: next.id } as const)
          : ({ kind: "complete" } as const);
      })();
  const currentLevelId = objective.kind === "level" ? objective.levelId : null;
  const currentWorldId = objective.kind === "complete" ? null : objective.worldId;
  const placed = progress.placement !== null;
  // Level 0 (M1-5) is for first-time visitors only: a fresh chart —
  // no XP, nothing charted, no boss faced. Once the expedition has
  // begun, the map is the landing.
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

  // One model per territory: the plate and the gazetteer below read
  // the same facts, so they can never disagree.
  const models: StopModel[] = worlds.map((world, index) => {
    const unlocked = loaded
      ? isWorldUnlocked(progress, structure, world.id)
      : index === 0 || progress.bossesPassed.includes(worlds[index - 1].id);
    const bossPassed = progress.bossesPassed.includes(world.id);
    const levels = levelsForWorld(world.id).filter((l) => l.type === "level");
    const entry = structure.find((w) => w.worldId === world.id);
    const partition = entry ? worldPartition(entry) : null;
    const byId = new Map(levels.map((l) => [l.id, l]));
    const inOrder = (ids: readonly string[]): Level[] =>
      ids.map((id) => byId.get(id)).filter((l): l is Level => l !== undefined);
    const spineLevels = partition ? inOrder(partition.spine) : levels;
    const forkLevels = partition?.forked === true ? inOrder(partition.fork) : [];
    const gate = entry ? bossGateState(progress, structure, world.id) : null;
    const name = world.territoryName ?? world.title;

    const disc = (level: Level, fork: boolean): DiscModel => ({
      id: level.id,
      order: level.order,
      title: level.title,
      status: deriveLevelStatus(progress, structure, world.id, level.id),
      fork,
      current: level.id === currentLevelId,
      href: `/world/${world.id}/level/${level.id}`,
    });
    const blanks = (count: number, fork: boolean): DiscModel[] =>
      Array.from({ length: count }, (_, i) => ({
        id: `${world.id}-blank-${fork ? "f" : "s"}${i}`,
        order: (fork ? (world.route?.spineCount ?? 0) : 0) + i + 1,
        title: "",
        status: "locked",
        fork,
        current: false,
        href: `/world/${world.id}`,
      }));
    const spine = loaded
      ? spineLevels.map((l) => disc(l, false))
      : blanks(world.route?.spineCount ?? 0, false);
    const fork = loaded
      ? forkLevels.map((l) => disc(l, true))
      : blanks(world.route?.forkGroupSize ?? 0, true);
    const charted = [...spine, ...fork].filter((d) => d.status === "completed").length;
    const share = chartedShare(charted, spine.length + fork.length);
    const state: StopState = bossPassed
      ? "charted"
      : world.id === currentWorldId
        ? "current"
        : unlocked
          ? "open"
          : "locked";
    const currentLevel = [...spineLevels, ...forkLevels].find((l) => l.id === currentLevelId);

    return {
      id: world.id,
      order: world.order,
      syllabusTitle: world.title,
      name,
      question: world.surveyQuestion ?? null,
      subtitle: world.subtitle,
      href: `/world/${world.id}`,
      state,
      stateText: unlocked
        ? bossPassed
          ? "Territory charted — Gatekeeper passed"
          : "Territory open"
        : `Locked — pass World ${world.order - 1} boss to chart this territory`,
      fill: index < worlds.length - 1 ? (bossPassed ? 1 : state === "current" ? share * LEG_CAP : 0) : 0,
      spine,
      fork,
      forkNote: world.route
        ? `Chart any ${world.route.forkQuota} of ${world.route.forkGroupSize} branches for the Gatekeeper; the rest stay open afterwards.`
        : null,
      next: !loaded && world.id === currentWorldId
        ? { title: "\u00a0", meta: "\u00a0" }
        : currentLevel
        ? {
            title: `Waypoint ${currentLevel.order}: ${currentLevel.title}`,
            meta: `${STATUS_LABEL[deriveLevelStatus(progress, structure, world.id, currentLevel.id)]} · ${currentLevel.estimatedMinutes} min · ${currentLevel.xpReward} XP`,
          }
        : null,
      gate: {
        href: `/world/${world.id}/boss`,
        title: world.bossTitle,
        stateText: gate?.passed ? "Passed ✓" : gate?.attemptable ? "Gate open" : "Not yet passed",
        line: (loaded ? gate?.forked && !gate.passed : !bossPassed && world.route?.forkGroupSize)
          ? `Gatekeeper gate: spine labs charted ${gate?.spineCharted ?? 0} of ${gate?.spineTotal ?? world.route?.spineCount} · side surveys charted ${gate?.forkCharted ?? 0} of ${gate?.forkTotal ?? world.route?.forkGroupSize} (any ${gate?.forkRequired ?? world.route?.forkQuota} needed)`
          : null,
      },
    };
  });

  const chartedWorlds = models.filter((m) => m.state === "charted").length;
  const currentLevelModel = models
    .flatMap((m) => [...m.spine, ...m.fork])
    .find((d) => d.current);
  const hereName = models.find((m) => m.id === currentWorldId)?.name;
  const status = fresh ? (
    <p className="gq-hero__status">
      Six territories, one route. It lights as you chart each machine.
    </p>
  ) : loaded ? (
    <p className="gq-hero__status">
      {objective.kind === "gate"
        ? `${chartedWorlds} of ${models.length} territories charted. The Gatekeeper is waiting.`
        : objective.kind === "level"
          ? `The lamp is at ${hereName}. ${chartedWorlds} of ${models.length} territories charted.`
          : `All ${models.length} territories charted.`}
    </p>
  ) : null;
  const cta = fresh ? (
    <ViewTransitionLink to="/world/world-01" className="gq-cta">
      Enter {models[0]?.name ?? "the first territory"} <span aria-hidden="true">→</span>
    </ViewTransitionLink>
  ) : currentLevelModel ? (
    <ViewTransitionLink to={currentLevelModel.href} className="gq-cta">
      Resume at Waypoint {currentLevelModel.order} — {currentLevelModel.title}{" "}
      <span aria-hidden="true">→</span>
    </ViewTransitionLink>
  ) : loaded && objective.kind === "gate" ? (
    <ViewTransitionLink to={`/world/${objective.worldId}/boss`} className="gq-cta">
      Face the Gatekeeper <span aria-hidden="true">→</span>
    </ViewTransitionLink>
  ) : null;

  const route = (
    <>
      {brief ? (
        <div className="gq-brief">
          {brief.split("\n").map((line) => (
            <p key={line}>{line}</p>
          ))}
        </div>
      ) : (
        <div className="gq-brief">
          <p>
            You are charting the hidden geography inside a language model. Each
            territory is surveyed waypoint by waypoint; a territory's
            Gatekeeper boss — not XP alone — opens the next.
          </p>
        </div>
      )}
      {!placed &&
        (loaded && levelOneDone ? (
          <p data-pending={!loaded || undefined} className="gq-atlas-placement">
            <ViewTransitionLink to="/placement" className="gq-link-quiet">
              Experienced? Challenge a Gatekeeper
            </ViewTransitionLink>{" "}
            <span className="text-inkmuted">
              — take the Placement Survey and prove your way forward.
            </span>
          </p>
        ) : (
          <p data-pending={!loaded || undefined} aria-disabled="true" className="gq-atlas-placement text-inkmuted">
            Placement Survey — unlocks after Waypoint 1. It is only offered
            once you have worked a machine yourself.
          </p>
        ))}
      <RouteStops stops={models} forkHeading="Side surveys — fork branches" pending={!loaded} />
    </>
  );
  const routeProps = { "aria-label": "The route", className: "gq-route-section mt-6" };

  return (
    <div className="gq-page px-4 py-6 sm:px-6">
      {/* The hero's text is the LCP element and never waits on content. */}
      <section data-scene="" aria-labelledby="atlas-title" className="gq-chart gq-atlas-frame">
        <AtlasPlate stops={models}>
          <p className="gq-eyebrow">The expedition chart</p>
          <h1 id="atlas-title" className="gq-hero__title">
            The Latent Atlas
          </h1>
          <p className="gq-hero__lede">
            Chart the <span className="gq-hero__accent">hidden</span> geography of a language model.
          </p>
          <div className="gq-atlas__act" data-returning={(!fresh && objective.kind !== "complete") || undefined}>
            {status}
            {loaded || fresh ? cta : null}
          </div>
        </AtlasPlate>
      </section>

      {/* Field station: the Level 0 playground, for a fresh chart only. It
          follows the hero, so the hero text stays the LCP. */}
      {fresh && (
        <div className="gq-level0-slot">
          {loaded ? (
            <Suspense fallback={levelZeroFallback}>
              <LevelZero firstLevelPath={firstLevelPath} />
            </Suspense>
          ) : (
            levelZeroFallback
          )}
        </div>
      )}

      {loaded ? (
        <section {...routeProps}>{route}</section>
      ) : (
        <section {...routeProps} aria-busy="true">
          {route}
        </section>
      )}
    </div>
  );
}
