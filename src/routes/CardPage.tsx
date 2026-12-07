import { loadWorlds } from "../content/loader";
import { rankForProgress } from "../engine";
import { useProgress } from "../components/progress-context";

/**
 * The Chart (route `/card`) — SHELL STUB toward M1-T10
 * (src/features/card): a live summary of the learner's actual atlas.
 * TODO(T10): the designed 1080×1350 card, SVG → PNG download and Web
 * Share fallback (design-system §8.7) replace this summary; the animated
 * version is Remotion's, never runtime code (M-20).
 */
export default function CardPage() {
  const { progress } = useProgress();
  const worlds = loadWorlds();
  const rank = rankForProgress(
    progress,
    worlds.map((w) => w.id),
  );
  const completed = Object.values(progress.levels).filter(
    (l) => l.status === "completed",
  ).length;

  return (
    <div className="mx-auto max-w-[720px] px-4 py-6 sm:px-6">
      <h1 className="font-display text-[2rem] font-bold leading-[1.1]">
        Your Chart of Latent Space
      </h1>
      <section
        aria-label="Chart summary"
        className="contour mt-6 overflow-hidden rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-5"
      >
        <div className="relative">
          <p className="font-display text-xl font-bold">{rank.name}</p>
          <p className="mt-2 font-mono text-sm text-inkmuted">
            {progress.lifetimeXp} lifetime XP · {completed} waypoints charted
            · {progress.streak.longest} longest expedition (days)
          </p>
          <ul className="mt-4 space-y-2">
            {worlds.map((w) => {
              const passed = progress.bossesPassed.includes(w.id);
              return (
                <li
                  key={w.id}
                  data-world={w.id}
                  className="flex items-center gap-3 font-mono text-sm"
                >
                  <span
                    aria-hidden="true"
                    className={`grid size-8 place-items-center rounded-full border-2 ${
                      passed
                        ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--bg)]"
                        : "border-dashed border-[var(--border)] text-inkmuted"
                    }`}
                  >
                    {passed ? "✓" : w.order}
                  </span>
                  <span>
                    World {w.order} — {w.title}:{" "}
                    {passed ? "Gatekeeper passed, seal earned" : "not charted"}
                  </span>
                </li>
              );
            })}
          </ul>
          <p className="mt-5 font-mono text-[0.8rem] text-inkmuted">
            Downloadable Chart (PNG) — arrives with the profile wave
            (M1-T10).
          </p>
        </div>
      </section>
    </div>
  );
}
