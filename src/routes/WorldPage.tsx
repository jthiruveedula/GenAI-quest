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

  const waypointRow = (level: Level, fork: boolean) => {
    const state = deriveLevelStatus(progress, structure, world.id, level.id);
    return (
      <li key={level.id}>
        <ViewTransitionLink
          to={`/world/${world.id}/level/${level.id}`}
          className="block rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] px-4 py-3"
        >
          <span className="font-display font-bold">
            Waypoint {level.order} — {level.title}
            {fork ? " · Side survey" : ""}
          </span>
          <span className="mt-1 block text-sm text-inkmuted">
            {level.subtitle}
          </span>
          <span className="mt-1 block font-mono text-[0.75rem] uppercase text-inkmuted">
            {state} · {level.estimatedMinutes} min · {level.xpReward} XP ·{" "}
            {level.difficulty}
          </span>
        </ViewTransitionLink>
      </li>
    );
  };

  return (
    <div
      data-world={world.id}
      className="mx-auto max-w-[720px] px-4 py-6 sm:px-6"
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
        <>
          <ol className="mt-6 space-y-2">
            {spineLevels.map((level) => waypointRow(level, false))}
          </ol>
          {partition?.forked === true && forkLevels.length > 0 && (
            <div className="mt-6">
              <h2 className="font-mono text-[0.75rem] font-bold uppercase tracking-[0.05em]">
                Side surveys — fork branches
              </h2>
              <p className="mt-1 text-sm text-inkmuted">
                Chart any {partition.forkRequired} of {partition.fork.length}{" "}
                branches for the Gatekeeper; the rest stay open afterwards.
              </p>
              <ol className="mt-2 space-y-2">
                {forkLevels.map((level) => waypointRow(level, true))}
              </ol>
            </div>
          )}
        </>
      ) : (
        <p className="mt-6 text-sm text-inkmuted">
          Waypoints for this territory are being surveyed.
        </p>
      )}

      <section
        aria-labelledby="boss-card-title"
        className="mt-8 rounded-[var(--radius-card)] border-2 border-double border-[var(--accent)] bg-[var(--surface)] p-4"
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
