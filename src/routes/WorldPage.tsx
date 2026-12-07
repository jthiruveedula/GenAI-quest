import { Navigate, useParams } from "react-router-dom";
import { getWorld, levelsForWorld } from "../content/loader";
import { deriveLevelStatus, isWorldUnlocked } from "../engine";
import { useProgress } from "../components/progress-context";
import { ViewTransitionLink } from "../components/ViewTransitionLink";
import { buildStructure } from "./structure";

/**
 * World intro (route `/world/:worldId`) — SHELL STUB toward M1-T8:
 * territory framing, waypoint list, boss card. Per-world lazy chunk.
 */
export default function WorldPage() {
  const { worldId } = useParams();
  const { progress } = useProgress();
  const world = worldId ? getWorld(worldId) : undefined;
  if (!world) return <Navigate to="/404" replace />;

  const structure = buildStructure();
  const unlocked = isWorldUnlocked(progress, structure, world.id);
  const bossPassed = progress.bossesPassed.includes(world.id);
  const levels = levelsForWorld(world.id).filter((l) => l.type === "level");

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

      {levels.length > 0 ? (
        <ol className="mt-6 space-y-2">
          {levels.map((level) => {
            const state = deriveLevelStatus(
              progress,
              structure,
              world.id,
              level.id,
            );
            return (
              <li key={level.id}>
                <ViewTransitionLink
                  to={`/world/${world.id}/level/${level.id}`}
                  className="block rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] px-4 py-3"
                >
                  <span className="font-display font-bold">
                    Waypoint {level.order} — {level.title}
                  </span>
                  <span className="mt-1 block text-sm text-inkmuted">
                    {level.subtitle}
                  </span>
                  <span className="mt-1 block font-mono text-[0.75rem] uppercase text-inkmuted">
                    {state} · {level.estimatedMinutes} min · {level.xpReward}{" "}
                    XP · {level.difficulty}
                  </span>
                </ViewTransitionLink>
              </li>
            );
          })}
        </ol>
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
          {bossPassed ? "Passed ✓" : "Not yet passed"}
        </p>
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
