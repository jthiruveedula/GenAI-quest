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
import { ViewTransitionLink } from "../components/ViewTransitionLink";
import { bossGateState, buildStructure } from "./structure";

/**
 * World view (route `/world/:worldId`) — the territory as a PLACE
 * (rebuild Wave 1). The paper build listed waypoint cards; the
 * rebuild draws the territory: a climbing night route through the
 * spine waypoints, side surveys branching off it, fog lying over
 * everything past the frontier, and the Gatekeeper at the summit.
 * Waypoint nodes are real HTML links overlaid on the drawn terrain
 * in route order (spine, fork, boss) — the scene is presentational,
 * the links are the interface, states are text-labelled in each
 * node's accessible name and visible caption, never colour-only.
 *
 * Content still loads per world: the page awaits
 * `loadWorldLevelsAsync` before reading the sync accessors, and the
 * fork-aware structure (M1-16) still decides what is spine, what is
 * fork, and what the Gatekeeper's gate requires.
 */

const VIEW_W = 360;
const VIEW_H = 760;
const BOSS_POS = { x: 180, y: 58 };

/** Spine node positions: a winding climb from the trailhead to the summit. */
function spinePositions(count: number, worldOrder: number): Array<{ x: number; y: number }> {
  if (count === 0) return [];
  const top = 150;
  const bottom = 692;
  const step = count > 1 ? (bottom - top) / (count - 1) : 0;
  return Array.from({ length: count }, (_, i) => ({
    x: Math.round(180 + 92 * Math.sin(i * 1.15 + worldOrder * 0.9)),
    y: Math.round(bottom - i * step),
  }));
}

/** Smooth path through points (midpoint quadratic technique). */
function smoothPath(points: Array<{ x: number; y: number }>): string {
  if (points.length < 2) return "";
  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 1; i < points.length - 1; i++) {
    const mx = (points[i].x + points[i + 1].x) / 2;
    const my = (points[i].y + points[i + 1].y) / 2;
    d += ` Q ${points[i].x} ${points[i].y} ${mx} ${my}`;
  }
  const last = points[points.length - 1];
  d += ` L ${last.x} ${last.y}`;
  return d;
}

type NodeState = "completed" | "in-progress" | "available" | "locked";

const STATE_WORD: Record<NodeState, string> = {
  completed: "Charted",
  "in-progress": "In progress",
  available: "Uncharted — ready",
  locked: "Locked",
};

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
        className="mx-auto max-w-[720px] px-4 py-10 font-mono text-sm text-inkmuted"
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

  const stateOf = (level: Level): NodeState =>
    deriveLevelStatus(progress, structure, world.id, level.id);

  /* ------------------------- scene geometry ------------------------- */
  const spinePos = spinePositions(spineLevels.length, world.order);
  const routePoints = [...spinePos, BOSS_POS];
  const routeD = smoothPath(routePoints);
  const inkedSpine = spineLevels.filter((l) => stateOf(l) === "completed").length;
  const totalSegments = Math.max(routePoints.length - 1, 1);
  const litPct = bossPassed
    ? 100
    : Math.round((inkedSpine / totalSegments) * 100);
  // The frontier: the first spine waypoint not yet charted. Fog lies
  // over everything above it; a locked world is fog to the trailhead.
  const frontierIdx = spineLevels.findIndex((l) => stateOf(l) !== "completed");
  const fogBottomY = !unlocked
    ? VIEW_H
    : frontierIdx === -1
      ? 0
      : Math.min(spinePos[frontierIdx].y + 52, VIEW_H);
  const currentLevelId =
    spineLevels.find((l) => {
      const s = stateOf(l);
      return s === "available" || s === "in-progress";
    })?.id ??
    forkLevels.find((l) => {
      const s = stateOf(l);
      return s === "available" || s === "in-progress";
    })?.id;

  const nodeChip = (
    level: Level,
    pos: { x: number; y: number },
    fork: boolean,
  ) => {
    const state = stateOf(level);
    const isCurrent = level.id === currentLevelId;
    const shift = pos.x < 120 ? "-18%" : pos.x > 240 ? "-82%" : "-50%";
    return (
      <ViewTransitionLink
        key={level.id}
        to={`/world/${world.id}/level/${level.id}`}
        aria-label={`${fork ? "Side survey waypoint" : "Waypoint"} ${level.order}: ${level.title} — ${STATE_WORD[state]}`}
        className="absolute flex min-h-11 w-[11.5rem] items-center gap-2 rounded-[var(--radius-card)] border bg-[var(--surface)] px-2 py-1.5 shadow-[var(--shadow-sheet)]"
        style={{
          left: `${(pos.x / VIEW_W) * 100}%`,
          top: `${(pos.y / VIEW_H) * 100}%`,
          transform: `translate(${shift}, -50%)`,
          borderColor:
            state === "completed" || isCurrent ? "var(--accent)" : "var(--border)",
          opacity: state === "locked" ? 0.72 : 1,
        }}
      >
        <span
          aria-hidden="true"
          className={`grid size-8 shrink-0 place-items-center rounded-full border-2 font-display text-sm font-bold ${
            isCurrent ? "gq-beacon " : ""
          }${
            state === "completed"
              ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--bg)]"
              : state === "locked"
                ? "border-dashed border-[var(--border)] text-inkmuted"
                : "border-[var(--accent)] text-[var(--accent)]"
          }`}
        >
          {state === "completed" ? "✓" : level.order}
        </span>
        <span className="min-w-0">
          <span className="block truncate font-display text-[0.82rem] font-bold leading-tight">
            {level.title}
          </span>
          <span className="block font-mono text-[0.6rem] uppercase leading-snug tracking-[0.03em] text-inkmuted">
            {STATE_WORD[state]}
            {fork ? " · Side survey" : ""} · {level.estimatedMinutes} min ·{" "}
            {level.xpReward} XP
          </span>
        </span>
      </ViewTransitionLink>
    );
  };

  // Fork nodes branch off the spine node nearest their route order.
  const forkPos = forkLevels.map((_level, j) => {
    const anchor =
      spinePos[Math.min(j + 1, Math.max(spinePos.length - 1, 0))] ??
      ({ x: 180, y: 400 } as const);
    const side = j % 2 === 0 ? -1 : 1;
    return {
      x: Math.min(316, Math.max(44, anchor.x + side * 118)),
      y: Math.max(120, anchor.y - 34),
    };
  });

  return (
    <div
      data-world={world.id}
      className="gq-scene mx-auto my-4 max-w-[720px] px-4 py-6 sm:px-6"
    >
      {/* Narrative F2: territory name is the header; the syllabus title
          is the secondary line. F1: the survey question is the question
          this whole territory answers. */}
      <p className="font-mono text-[0.75rem] uppercase tracking-[0.04em] text-[var(--accent)]">
        World {world.order} · {world.title}
      </p>
      <h1 className="mt-1 font-display text-[2rem] font-bold leading-[1.1]">
        {world.territoryName ?? world.title}
      </h1>
      {world.surveyQuestion && (
        <p className="mt-2 font-display text-[1.15rem] leading-snug">
          {world.surveyQuestion}
        </p>
      )}
      <p className="mt-2 text-inkmuted">{world.subtitle}</p>
      <p className="mt-3 font-mono text-[0.75rem] text-inkmuted">
        {unlocked
          ? bossPassed
            ? "Territory charted."
            : "Territory open."
          : `Locked — pass World ${world.order - 1} boss to open this territory. XP alone does not open this gate.`}
      </p>

      {spineLevels.length > 0 || forkLevels.length > 0 ? (
        <div className="relative mx-auto mt-4 max-w-[460px]">
          <svg
            viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
            className="block h-auto w-full"
            aria-hidden="true"
            focusable="false"
          >
            <defs>
              <linearGradient id="gq-world-fog" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#0d0e15" stopOpacity="0.94" />
                <stop offset="78%" stopColor="#0d0e15" stopOpacity="0.82" />
                <stop offset="100%" stopColor="#0d0e15" stopOpacity="0" />
              </linearGradient>
              <filter id="gq-world-fog-blur" x="-40%" y="-40%" width="180%" height="180%">
                <feGaussianBlur stdDeviation="10" />
              </filter>
            </defs>

            {/* The route: faint whole, inked to the frontier. */}
            <path
              d={routeD}
              fill="none"
              stroke="#f4f2ea"
              strokeWidth="2"
              opacity="0.16"
              strokeDasharray="2 7"
              strokeLinecap="round"
            />
            {litPct > 0 && (
              <path
                d={routeD}
                fill="none"
                stroke="var(--accent)"
                strokeWidth="3"
                strokeLinecap="round"
                pathLength={100}
                strokeDasharray={`${litPct} 100`}
                className="gq-route-live"
                style={{ filter: "drop-shadow(0 0 5px var(--accent))" }}
              />
            )}

            {/* Waypoint stones on the route. */}
            {routePoints.map((p, i) => (
              <circle
                key={i}
                cx={p.x}
                cy={p.y}
                r={i === routePoints.length - 1 ? 7 : 4.5}
                fill={
                  i < inkedSpine || bossPassed
                    ? "var(--accent)"
                    : i === routePoints.length - 1
                      ? "none"
                      : "#3a3d4f"
                }
                stroke={i === routePoints.length - 1 ? "var(--accent)" : "none"}
                strokeWidth={i === routePoints.length - 1 ? 2 : 0}
              />
            ))}

            {/* Fog over the uncharted climb. */}
            {fogBottomY > 0 && (
              <g>
                <rect
                  x="0"
                  y="0"
                  width={VIEW_W}
                  height={fogBottomY}
                  fill="url(#gq-world-fog)"
                />
                <g className="gq-fog" filter="url(#gq-world-fog-blur)" opacity="0.5">
                  <ellipse cx="110" cy={Math.max(fogBottomY - 26, 20)} rx="130" ry="26" fill="#0d0e15" />
                  <ellipse cx="270" cy={Math.max(fogBottomY - 8, 30)} rx="120" ry="22" fill="#0d0e15" />
                </g>
              </g>
            )}
          </svg>

          {/* The Gatekeeper's beacon at the summit. */}
          <ViewTransitionLink
            to={`/world/${world.id}/boss`}
            aria-label={`Boss — Gatekeeper of ${world.territoryName ?? world.title}: ${world.bossTitle} — ${
              gate?.passed ? "Passed" : gate?.attemptable ? "Gate open" : "Not yet passed"
            }`}
            className="absolute flex min-h-11 w-[11.5rem] flex-col items-center rounded-[var(--radius-card)] border-2 border-double bg-[var(--surface)] px-2 py-1.5 text-center shadow-[var(--shadow-sheet)]"
            style={{
              left: `${(BOSS_POS.x / VIEW_W) * 100}%`,
              top: `${(BOSS_POS.y / VIEW_H) * 100}%`,
              transform: "translate(-50%, -130%)",
              borderColor: "var(--accent)",
              opacity: unlocked ? 1 : 0.72,
            }}
          >
            <span className="font-display text-[0.82rem] font-bold leading-tight">
              ⚑ Gatekeeper
            </span>
            <span className="font-mono text-[0.6rem] uppercase leading-snug tracking-[0.03em] text-inkmuted">
              {gate?.passed ? "Passed ✓" : gate?.attemptable ? "Gate open" : "Not yet passed"}
            </span>
          </ViewTransitionLink>

          {spineLevels.map((level, i) => nodeChip(level, spinePos[i], false))}
          {forkLevels.map((level, j) => nodeChip(level, forkPos[j], true))}
        </div>
      ) : (
        <p className="mt-6 text-sm text-inkmuted">
          Waypoints for this territory are being surveyed.
        </p>
      )}

      {partition?.forked === true && forkLevels.length > 0 && (
        <div className="mt-6">
          <h2 className="font-mono text-[0.75rem] font-bold uppercase tracking-[0.05em]">
            Side surveys — fork branches
          </h2>
          <p className="mt-1 text-sm text-inkmuted">
            Chart any {partition.forkRequired} of {partition.fork.length}{" "}
            branches for the Gatekeeper; the rest stay open afterwards.
          </p>
        </div>
      )}

      <section
        aria-labelledby="boss-card-title"
        className="gq-scene-panel mt-8 p-4"
      >
        <h2 id="boss-card-title" className="font-display text-xl font-bold">
          Boss — Gatekeeper of {world.territoryName ?? world.title}:{" "}
          {world.bossTitle}
        </h2>
        <p className="mt-1 text-sm text-inkmuted">
          The final survey of this territory: one realistic scenario that
          combines its waypoints. Pass to chart the next territory.
        </p>
        <p className="mt-2 font-mono text-[0.75rem] uppercase text-inkmuted">
          {gate?.passed
            ? "Passed ✓"
            : gate?.attemptable
              ? "Gate open — the survey may be attempted"
              : "Not yet passed"}
        </p>
        {gate?.forked === true && !gate.passed && (
          <p className="mt-1 font-mono text-[0.75rem] text-inkmuted">
            Gatekeeper gate: spine labs charted {gate.spineCharted} of{" "}
            {gate.spineTotal} · side surveys charted {gate.forkCharted} of{" "}
            {gate.forkTotal} (any {gate.forkRequired} needed)
          </p>
        )}
        <ViewTransitionLink
          to={`/world/${world.id}/boss`}
          className="mt-3 inline-flex min-h-11 items-center rounded-[var(--radius-card)] bg-[var(--brand)] px-4 text-sm font-semibold text-[var(--on-brand)]"
        >
          Enter the Gatekeeper survey
        </ViewTransitionLink>
      </section>
    </div>
  );
}
