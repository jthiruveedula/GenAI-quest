import { Navigate, useParams } from "react-router-dom";
import { getLevel, getWorld } from "../content/loader";

/**
 * Level / boss player scaffold (routes `/world/:worldId/level/:levelId`
 * and `/world/:worldId/boss`) — SHELL STUB toward M1-T8 (player,
 * src/features/level) and M1-T9 (labs, src/labs).
 *
 * The scaffold fixes the survey-step order the player must keep
 * (design-system §8.4): Lab first → Concept → Challenge → Go deeper,
 * and renders honest framing from real content. Interactive lab,
 * concept-block rendering, hint sheet (M-04) and challenge grading are
 * T8/T9 seams — TODO markers below are their entry points.
 */
export default function LevelPage({ boss = false }: { boss?: boolean }) {
  const { worldId, levelId } = useParams();
  const world = worldId ? getWorld(worldId) : undefined;
  const level = boss
    ? world
      ? getLevel(world.bossId)
      : undefined
    : levelId
      ? getLevel(levelId)
      : undefined;

  if (!world) return <Navigate to="/404" replace />;

  return (
    <div
      data-world={world.id}
      className="mx-auto max-w-[720px] px-4 py-6 sm:px-6"
    >
      <p className="font-mono text-[0.75rem] uppercase tracking-[0.04em] text-[var(--accent)]">
        World {world.order} — {world.title}
        {boss ? " · Boss — Gatekeeper" : ` · Waypoint ${level?.order ?? ""}`}
      </p>
      <h1 className="mt-1 font-display text-[1.6rem] font-bold leading-[1.15]">
        {level ? level.title : boss ? world.bossTitle : "Waypoint not found"}
      </h1>
      {level && <p className="mt-2 text-inkmuted">{level.subtitle}</p>}

      <ol
        aria-label="Survey steps"
        className="mt-5 flex flex-wrap gap-2 font-mono text-[0.75rem] uppercase tracking-[0.04em]"
      >
        {["Lab", "Lesson", "Challenge", "Charted"].map((step, i) => (
          <li
            key={step}
            className="rounded-full border border-[var(--border)] px-3 py-1"
          >
            {i + 1}. {step}
          </li>
        ))}
      </ol>

      {!level ? (
        <p className="mt-6 text-sm text-inkmuted">
          This survey has not been charted yet — its content is still being
          prepared. Return to the Atlas and choose another waypoint.
        </p>
      ) : (
        <>
          <section
            aria-labelledby="lab-title"
            className="mt-6 rounded-[var(--radius-instrument)] border border-[var(--border)] bg-[var(--surface)] p-4"
          >
            <h2 id="lab-title" className="font-display text-[1.3rem] font-bold">
              Lab — operate the machine
            </h2>
            <p className="mt-1 text-sm text-inkmuted">
              Lab type: <span className="font-mono">{level.lab.labType}</span>{" "}
              · Simulated data (Tier C) — every lab is completable with no
              API key and no download.
            </p>
            {/* TODO(T9): mount the lab component from src/labs/registry for
                level.lab.labType here — lab-first, operable in the first
                viewport (ux-flows Flow 2). */}
            <p className="mt-3 rounded-[var(--radius-instrument)] border border-dashed border-[var(--border)] p-3 font-mono text-[0.8rem] text-inkmuted">
              Lab surface — the interactive machine arrives with the labs
              wave (M1-T9).
            </p>
          </section>

          <section aria-labelledby="lesson-title" className="mt-8">
            <h2
              id="lesson-title"
              className="font-display text-[1.3rem] font-bold"
            >
              Lesson
            </h2>
            {level.learningObjectives.length > 0 && (
              <>
                <p className="mt-1 text-sm text-inkmuted">
                  By the end of this waypoint you can:
                </p>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
                  {level.learningObjectives.map((o) => (
                    <li key={o}>{o}</li>
                  ))}
                </ul>
              </>
            )}
            {/* TODO(T8): render level.concept blocks (all block kinds) here,
                staged around the same machine the lab operates. */}
            <p className="mt-3 font-mono text-[0.8rem] text-inkmuted">
              Concept lesson — rendered by the level player (M1-T8).
            </p>
          </section>

          <section aria-labelledby="challenge-title" className="mt-8">
            <h2
              id="challenge-title"
              className="font-display text-[1.3rem] font-bold"
            >
              Challenge
            </h2>
            <p className="mt-1 text-sm">{level.challenge.prompt}</p>
            <p className="mt-2 font-mono text-[0.75rem] uppercase text-inkmuted">
              Reward {level.xpReward} XP · Field notes available after your
              second attempt · No attempt cap
            </p>
            {/* TODO(T8): challenge artefact UI + submit → graders →
                engine → storage, and the field-note sheet (M-04). */}
          </section>

          {level.goDeeper.length > 0 && (
            <section aria-labelledby="deeper-title" className="mt-8">
              <h2
                id="deeper-title"
                className="font-display text-[1.3rem] font-bold"
              >
                Go deeper — primary sources
              </h2>
              <ul className="mt-2 space-y-2 text-sm">
                {level.goDeeper.map((s) => (
                  <li key={s.url}>
                    <a
                      href={s.url}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[var(--brand)] underline"
                    >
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
        </>
      )}
    </div>
  );
}
