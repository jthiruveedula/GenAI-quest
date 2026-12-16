import { useEffect, useState } from "react";
import { Navigate, useParams } from "react-router-dom";
import {
  getWorld,
  levelsForWorld,
  loadWorldLevelsAsync,
} from "../content/loader";
import type { Level } from "../content/types";
import { deriveLevelStatus, isWorldUnlocked, worldPartition } from "../engine";
import { ContentLoadError } from "../components/ErrorBoundary";
import { useProgress } from "../components/progress-context";
import { bossGateState, buildStructure } from "./structure";
import { WORLD_CONTOURS, WORLD_H, WORLD_W, worldPts } from "../components/map/chart-model";
import { RouteChart } from "../components/map/RouteChart";
import { WorldRoute } from "../components/map/WorldRoute";
import { STATUS_LABEL, type LevelStopModel } from "../components/map/types";
import type { StopState } from "../components/map/chart-model";
import "../components/map/map.css";

/**
 * World intro (route `/world/:worldId`): territory framing, waypoint
 * list, boss card. Per-world lazy chunk — the page awaits
 * `loadWorldLevelsAsync` for its world before reading the sync
 * accessors (the loader's contract). Waypoints render from the shared
 * fork-aware structure (M1-16): spine route first, the fork group as
 * side surveys, and the boss card carries the gate state the boss
 * player itemises.
 */
export default function WorldPage() {
  const { worldId } = useParams();
  const { progress } = useProgress();
  const [loaded, setLoaded] = useState(false);
  // Load-failure surface (code-review H-1): a rejected load shows
  // ContentLoadError; retry re-runs the effect against the loader's
  // cleared pending entry. The failure is keyed by worldId so an
  // error from one territory can never stick to another.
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

  const world = worldId ? getWorld(worldId) : undefined;
  if (!world) return <Navigate to="/404" replace />;

  if (worldId && failedWorld === worldId) {
    return (
      <ContentLoadError
        what="This territory's chart"
        onRetry={() => {
          setFailedWorld(null);
          setAttempt((a) => a + 1);
        }}
      />
    );
  }

  if (!loaded) {
    return (
      <p
        role="status"
        className="mx-auto max-w-[960px] px-4 py-10 font-mono text-sm text-inkmuted"
      >
        Unrolling the chart…
      </p>
    );
  }

  const structure = buildStructure();
  const unlocked = isWorldUnlocked(progress, structure, world.id);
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

  const stateOf = (status: ReturnType<typeof deriveLevelStatus>): StopState =>
    status === "completed" ? "charted" : status === "locked" ? "locked" : "open";
  const firstOpenId = [...spineLevels, ...forkLevels].find((l) => {
    const st = deriveLevelStatus(progress, structure, world.id, l.id);
    return st === "available" || st === "in-progress";
  })?.id;

  const toStop = (level: Level, fork: boolean, nextFill: number): LevelStopModel => {
    const status = deriveLevelStatus(progress, structure, world.id, level.id);
    const current = level.id === firstOpenId;
    const meta = `${STATUS_LABEL[status]} · ${level.estimatedMinutes} min · ${level.xpReward} XP · ${level.difficulty}`;
    return {
      key: level.id,
      marker: String(level.order),
      state: current ? "current" : stateOf(status),
      href: `/world/${world.id}/level/${level.id}`,
      title: `Waypoint ${level.order} — ${level.title}${fork ? " · Side survey" : ""}`,
      subtitle: level.subtitle,
      meta,
      ariaLabel: `Waypoint ${level.order}: ${level.title}${fork ? ", side survey" : ""} — ${STATUS_LABEL[status]}`,
      fill: nextFill,
      current,
    };
  };
  const spineStops = spineLevels.map((l, i) => {
    const st = deriveLevelStatus(progress, structure, world.id, l.id);
    return toStop(l, false, st === "completed" && i < spineLevels.length ? 1 : 0);
  });
  const forkStops = forkLevels.map((l) => toStop(l, true, 0));
  const bossStop: LevelStopModel = {
    key: "boss",
    marker: "G",
    state: bossPassed ? "charted" : gate?.attemptable ? "current" : "locked",
    href: `/world/${world.id}/boss`,
    title: `Boss — Gatekeeper of ${world.territoryName ?? world.title}: ${world.bossTitle}`,
    subtitle: null,
    meta: gate?.passed ? "Passed ✓" : gate?.attemptable ? "Gate open — the survey may be attempted" : "Not yet passed",
    ariaLabel: `Gatekeeper survey: ${world.bossTitle}`,
    fill: 0,
    current: false,
  };
  const allSpine: LevelStopModel[] = [...spineStops, bossStop];
  const arrivedIdx = allSpine.findIndex((s) => s.state !== "charted");
  const arrived = arrivedIdx >= 0 ? arrivedIdx : allSpine.length - 1;
  const heroPts = worldPts(allSpine.length);
  const chartedCount = spineStops.filter((s) => s.state === "charted").length;

  return (
    <div data-world={world.id} className="gq-page px-4 py-6 sm:px-6">
      <section data-scene="" aria-labelledby="world-title" className="gq-chart">
        <div className="gq-hero">
          <div>
            {/* Narrative F2: territory name is the header; the syllabus
                title is the secondary line. F1: the survey question is
                the question this whole territory answers. */}
            <p className="gq-eyebrow">
              World {world.order} · {world.title}
            </p>
            <h1 id="world-title" className="gq-hero__title">
              {world.territoryName ?? world.title}
            </h1>
            {world.surveyQuestion && (
              <p className="gq-hero__lede">{world.surveyQuestion}</p>
            )}
            <p className="gq-hero__status">{world.subtitle}</p>
            <p className="gq-hero__status">
              {unlocked
                ? bossPassed
                  ? "Territory charted."
                  : "Territory open."
                : `Locked — pass World ${world.order - 1} boss to open this territory. XP alone does not open this gate.`}
            </p>
          </div>
          <RouteChart
            uid="world"
            w={WORLD_W}
            h={WORLD_H}
            pts={heroPts}
            contours={WORLD_CONTOURS}
            arrived={arrived}
            share={0}
            ariaLabel={`Route through ${spineStops.length} waypoints and the Gatekeeper, ${chartedCount} charted.`}
            stops={allSpine.map((s) => ({ state: s.state, mark: s.state === "charted" ? "✓" : s.marker }))}
          />
        </div>
      </section>

      <section data-scene="" aria-label="Waypoints" className="gq-chart mt-6">
        {spineLevels.length > 0 || forkLevels.length > 0 ? (
          <>
            <WorldRoute stops={allSpine} label={`${world.territoryName ?? world.title} route`} />
            {partition?.forked === true && forkLevels.length > 0 && (
              <div className="mt-8">
                <WorldRoute
                  stops={forkStops}
                  label="Side surveys"
                  heading="Side surveys — fork branches"
                  note={`Chart any ${partition.forkRequired} of ${partition.fork.length} branches for the Gatekeeper; the rest stay open afterwards.`}
                />
              </div>
            )}
          </>
        ) : (
          <p className="text-sm text-inkmuted">
            Waypoints for this territory are being surveyed.
          </p>
        )}
        {gate?.forked === true && !gate.passed && (
          <p className="gq-gate__line mt-4">
            Gatekeeper gate: spine labs charted {gate.spineCharted} of {gate.spineTotal} · side surveys charted {gate.forkCharted} of {gate.forkTotal} (any {gate.forkRequired} needed)
          </p>
        )}
      </section>
    </div>
  );
}
