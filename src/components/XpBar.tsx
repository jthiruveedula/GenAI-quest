import { nextRank, rankForXp, xpToNextRank } from "../engine";
import { useProgress } from "./progress-context";

/**
 * XP bar (design-system §8.3): gold route-segment being inked. The fill is
 * a transform scaleX on a full-width track (motion-design performance law:
 * never animate width). Numbers are mono instrument readouts.
 * M-01's +N float / WAAPI tween fires from the award sites (T8 player);
 * the bar itself always lands on the true value, instantly under reduced
 * motion (the global kill-switch collapses the transition).
 */
export function XpBar() {
  const { progress } = useProgress();
  const rank = rankForXp(progress.lifetimeXp);
  const next = nextRank(progress.lifetimeXp);
  const floor = rank.minLifetimeXp;
  const span = next ? next.minLifetimeXp - floor : 1;
  const frac = next
    ? Math.min(1, Math.max(0, (progress.lifetimeXp - floor) / span))
    : 1;
  const label = next
    ? `${progress.lifetimeXp} / ${next.minLifetimeXp} XP to ${next.name}`
    : `${progress.lifetimeXp} XP — top rank`;

  return (
    <div className="min-w-36 flex-1 sm:max-w-64" style={{ minHeight: "1.75rem" }}>
      <div
        role="progressbar"
        aria-label="Experience progress"
        aria-valuemin={floor}
        aria-valuemax={next ? next.minLifetimeXp : progress.lifetimeXp}
        aria-valuenow={progress.lifetimeXp}
        aria-valuetext={label}
        className="h-3 overflow-hidden rounded-full border border-[var(--border)] bg-[var(--surface)]"
      >
        <div
          className="h-full w-full origin-left rounded-full bg-xp transition-transform duration-[var(--dur-draw)] ease-[var(--ease-ink)]"
          style={{ transform: `scaleX(${frac})` }}
        />
      </div>
      <p className="mt-1 font-mono text-micro h-4 leading-4 text-inkmuted">
        {next
          ? `${progress.lifetimeXp} / ${next.minLifetimeXp} XP · ${xpToNextRank(progress.lifetimeXp)} to ${next.name}`
          : `${progress.lifetimeXp} XP · top rank`}
      </p>
    </div>
  );
}
