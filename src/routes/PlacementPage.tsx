import { useEffect, useState } from "react";
import { loadLevelsAsync, loadPlacement, loadWorlds } from "../content/loader";
import { ContentLoadError } from "../components/ErrorBoundary";
import { useProgress } from "../components/progress-context";
import { ViewTransitionLink } from "../components/ViewTransitionLink";
import { PlacementRunner } from "../features/placement/PlacementRunner";
import { placementAvailable } from "../features/placement/placement-lib";
import { buildStructure } from "./structure";

/**
 * Placement Survey (route `/placement`) — M1-T10 runner mounted.
 *
 * The gate is the panel's (M1-14 / synthesis §2.5): the survey is
 * offered only after Level 1 is complete — never before the learner
 * has touched a machine. The runner (src/features/placement) works
 * the v2 content: 5 Gatekeeper mini-labs + the MC screen, verdicts
 * from the engine alone, placement provisional until the boss falls.
 */
export default function PlacementPage() {
  const { progress, update } = useProgress();
  const worlds = loadWorlds();
  const [levelsLoaded, setLevelsLoaded] = useState(false);
  // Load-failure surface (code-review H-1, the pattern the map and
  // world pages already use): a rejected load shows ContentLoadError;
  // retry re-runs the effect against the loader's cleared pending
  // entry, instead of hanging on the loading line forever.
  const [loadError, setLoadError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [runId, setRunId] = useState(0);
  const [running, setRunning] = useState(false);
  const placed = progress.placement;

  useEffect(() => {
    let live = true;
    void loadLevelsAsync()
      .then(() => {
        if (live) setLevelsLoaded(true);
      })
      .catch(() => {
        if (live) setLoadError(true);
      });
    return () => {
      live = false;
    };
  }, [attempt]);

  const structure = levelsLoaded ? buildStructure() : [];
  const available = levelsLoaded && placementAvailable(progress, structure);

  return (
    <div className="mx-auto max-w-[720px] px-4 py-6 sm:px-6">
      <p className="font-mono text-[0.75rem] uppercase tracking-[0.04em] text-inkmuted">
        Placement Survey
      </p>
      <h1 className="mt-1 font-display text-[2rem] font-bold leading-[1.1]">
        Challenge a Gatekeeper
      </h1>
      <p className="mt-3 max-w-[65ch]">
        Five Gatekeeper trials plus a short screen of questions — about 8
        minutes. Placement is performance, never pure recall: you will work
        the tokenizer, set a decoding station, pick the chunks that answer a
        question, order an agent's trace, and price a feature. You can stop
        anytime; partial results place you at the last boundary you proved.
      </p>
      <p className="mt-3 max-w-[65ch] text-inkmuted">
        The skip is not final until the boss falls: placed worlds show as
        "Placed — Gatekeeper unchallenged" until you pass their boss cold,
        which stamps the territory fully charted. Failing costs nothing —
        the world simply opens for normal play.
      </p>

      {loadError ? (
        <ContentLoadError
          what="The Placement Survey's chart data"
          onRetry={() => {
            setLoadError(false);
            setAttempt((a) => a + 1);
          }}
        />
      ) : !levelsLoaded ? (
        <p role="status" className="mt-6 font-mono text-sm text-inkmuted">
          Unrolling the chart…
        </p>
      ) : !available ? (
        <section
          aria-labelledby="placement-locked-title"
          className="mt-6 rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-4"
        >
          <h2 id="placement-locked-title" className="font-display text-xl font-bold">
            The survey opens after Waypoint 1
          </h2>
          <p className="mt-2 leading-relaxed">
            Placement is a surveyor's shortcut, and it is only offered once
            you have worked a machine yourself — chart the first waypoint of
            the Token Coast and this door opens. Everyone starts at Level 0;
            no one is asked to prove anything before they have touched the
            equipment.
          </p>
          <ViewTransitionLink
            to="/world/world-01"
            className="mt-4 inline-flex min-h-11 items-center rounded-[var(--radius-card)] bg-[var(--brand)] px-4 text-sm font-semibold text-[var(--on-brand)]"
          >
            To the Token Coast
          </ViewTransitionLink>
        </section>
      ) : running ? (
        <PlacementRunner
          key={runId}
          index={loadPlacement()}
          structure={structure}
          worlds={worlds}
          update={update}
          onRestart={() => setRunId((n) => n + 1)}
        />
      ) : placed ? (
        <section
          aria-labelledby="placement-result"
          className="mt-6 rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-4"
        >
          <h2 id="placement-result" className="font-display text-xl font-bold">
            Your placement
          </h2>
          <p className="mt-2 font-mono text-sm">
            Placed:{" "}
            {worlds.find((w) => w.id === placed.recommendedWorld)?.territoryName ??
              worlds.find((w) => w.id === placed.recommendedWorld)?.title ??
              placed.recommendedWorld}{" "}
            — Gatekeeper unchallenged
          </p>
          <p className="mt-1 text-sm text-inkmuted">
            Taken {new Date(placed.takenAt).toLocaleDateString()}. Worlds
            charted by cold boss pass:{" "}
            {placed.skippedViaBoss.length > 0
              ? placed.skippedViaBoss
                  .map(
                    (id) =>
                      worlds.find((w) => w.id === id)?.territoryName ??
                      worlds.find((w) => w.id === id)?.title ??
                      id,
                  )
                  .join(", ")
              : "none yet"}
            .
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <ViewTransitionLink
              to="/"
              className="inline-flex min-h-11 items-center rounded-[var(--radius-card)] bg-[var(--brand)] px-4 text-sm font-semibold text-[var(--on-brand)]"
            >
              Return to the Atlas
            </ViewTransitionLink>
            <button
              type="button"
              onClick={() => {
                setRunId((n) => n + 1);
                setRunning(true);
              }}
              className="min-h-11 rounded-[var(--radius-card)] border border-[var(--border)] px-4 text-sm"
            >
              Retake the survey
            </button>
          </div>
          <p className="mt-2 text-sm text-inkmuted">
            Retaking replaces the recommendation; worlds already charted by a
            cold boss pass stay charted.
          </p>
        </section>
      ) : (
        <div className="mt-6">
          <button
            type="button"
            onClick={() => setRunning(true)}
            className="min-h-11 rounded-[var(--radius-card)] bg-[var(--brand)] px-5 text-sm font-semibold text-[var(--on-brand)]"
          >
            Take the Placement Survey
          </button>
        </div>
      )}
    </div>
  );
}
