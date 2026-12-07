import { loadWorlds } from "../content/loader";
import { useProgress } from "../components/progress-context";
import { ViewTransitionLink } from "../components/ViewTransitionLink";

/**
 * Placement Survey (route `/placement`) — SHELL STUB toward M1-T10
 * (src/features/placement). The intro and the honest result framing are
 * the shell's; the diagnostic items + mini-labs + scoring are T10's,
 * driven by content/placement.json and engine/placement.ts.
 * TODO(T10): mount the survey runner here.
 */
export default function PlacementPage() {
  const { progress } = useProgress();
  const worlds = loadWorlds();
  const placed = progress.placement;

  return (
    <div className="mx-auto max-w-[720px] px-4 py-6 sm:px-6">
      <p className="font-mono text-[0.75rem] uppercase tracking-[0.04em] text-inkmuted">
        Placement Survey
      </p>
      <h1 className="mt-1 font-display text-[2rem] font-bold leading-[1.1]">
        Challenge a Gatekeeper
      </h1>
      <p className="mt-3 max-w-[65ch]">
        12–15 questions plus 2 mini-labs — about 8 minutes. Placement is
        partly performance, never pure recall: you will read a distribution,
        pick the broken chunking, spot the injection. You can stop anytime;
        partial results place you at the highest world whose foundations you
        proved.
      </p>
      <p className="mt-3 max-w-[65ch] text-inkmuted">
        The skip is not final until the boss falls: placed worlds show as
        "Placed — Gatekeeper unchallenged" until you pass their boss cold,
        which stamps the territory fully charted. Failing costs nothing —
        the world simply opens for normal play.
      </p>

      {placed ? (
        <section
          aria-labelledby="placement-result"
          className="mt-6 rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-4"
        >
          <h2 id="placement-result" className="font-display text-xl font-bold">
            Your placement
          </h2>
          <p className="mt-2 font-mono text-sm">
            Placed:{" "}
            {worlds.find((w) => w.id === placed.recommendedWorld)?.title ??
              placed.recommendedWorld}
          </p>
          <p className="mt-1 text-sm text-inkmuted">
            Taken {new Date(placed.takenAt).toLocaleDateString()}. Worlds
            charted by cold boss pass:{" "}
            {placed.skippedViaBoss.length > 0
              ? placed.skippedViaBoss
                  .map(
                    (id) => worlds.find((w) => w.id === id)?.title ?? id,
                  )
                  .join(", ")
              : "none yet"}
            .
          </p>
          <ViewTransitionLink
            to="/"
            className="mt-4 inline-flex min-h-11 items-center rounded-[var(--radius-card)] bg-[var(--brand)] px-4 text-sm font-semibold text-[var(--on-brand)]"
          >
            Return to the Atlas
          </ViewTransitionLink>
        </section>
      ) : (
        <p className="mt-6 rounded-[var(--radius-instrument)] border border-dashed border-[var(--border)] p-3 font-mono text-[0.8rem] text-inkmuted">
          Survey runner — the diagnostic arrives with the profile wave
          (M1-T10).
        </p>
      )}
    </div>
  );
}
