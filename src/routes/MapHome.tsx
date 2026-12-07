import { loadWorlds, levelsForWorld } from "../content/loader";
import { deriveLevelStatus, isWorldUnlocked } from "../engine";
import { InstallCard } from "../components/InstallCard";
import { useProgress } from "../components/progress-context";
import { ViewTransitionLink } from "../components/ViewTransitionLink";
import { buildStructure } from "./structure";

const STATE_LABEL = {
  completed: "Charted",
  "in-progress": "In progress",
  available: "Uncharted — ready",
  locked: "Locked",
} as const;

/**
 * The Atlas (route `/`) — home = syllabus = save file (design-system §8.1).
 * SHELL STUB toward M1-T8 (src/features/map): territories and waypoints are
 * a real list of links in DOM order (the drawn route is T8's presentational
 * SVG layer, aria-hidden); states are text-labelled, never colour-only.
 * TODO(T8): contour terrain per world, drawn route with M-02 inking,
 * fog layers, node discs with pulse on the current waypoint.
 */
export default function MapHome() {
  const { progress } = useProgress();
  const worlds = loadWorlds();
  const structure = buildStructure();
  const placed = progress.placement !== null;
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
        </div>
      )}

      <div className="mt-6">
        <InstallCard />
      </div>

      {worlds.map((world) => {
        const unlocked = isWorldUnlocked(progress, structure, world.id);
        const bossPassed = progress.bossesPassed.includes(world.id);
        const levels = levelsForWorld(world.id).filter(
          (l) => l.type === "level",
        );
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

              {levels.length > 0 ? (
                <ol className="mt-4 space-y-2">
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
                          className="flex min-h-11 items-center gap-3 rounded-[var(--radius-card)] border border-[var(--border)] px-3 py-2"
                          aria-label={`Waypoint ${level.order}: ${level.title} — ${STATE_LABEL[state]}`}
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
                            <span className="block font-medium">
                              {level.title}
                            </span>
                            <span className="block text-[0.75rem] uppercase tracking-[0.04em] text-inkmuted">
                              {STATE_LABEL[state]} · {level.estimatedMinutes}{" "}
                              min · {level.xpReward} XP
                            </span>
                          </span>
                        </ViewTransitionLink>
                      </li>
                    );
                  })}
                </ol>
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
                  {bossPassed ? "Passed ✓" : "Not yet passed"}
                </span>
              </ViewTransitionLink>
            </div>
          </section>
        );
      })}
    </div>
  );
}
