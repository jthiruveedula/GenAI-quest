import { useEffect, useState, type CSSProperties } from "react";
import { loadLevelsAsync, loadPlacement, loadWorlds } from "../content/loader";
import { ContentLoadError } from "../components/ErrorBoundary";
import { useProgress } from "../components/progress-context";
import { PageHead } from "../components/atlas/PageHead";
import { ViewTransitionLink } from "../components/ViewTransitionLink";
import { PlacementRunner } from "../features/placement/PlacementRunner";
import {
  boundaryWorldIds,
  placementAvailable,
} from "../features/placement/placement-lib";
import { buildStructure } from "./structure";
import "../styles/records.css";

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

  const trials = levelsLoaded ? boundaryWorldIds(loadPlacement()) : [];
  const nameOf = (id: string | null) =>
    worlds.find((w) => w.id === id)?.territoryName ??
    worlds.find((w) => w.id === id)?.title ??
    id;

  return (
    <div className="gq-page rec-page px-4 sm:px-6">
      <PageHead eyebrow="Placement Survey" title="Challenge a Gatekeeper">
        <p>
          Five Gatekeeper trials plus a short screen of questions — about 8
          minutes. Placement is performance, never pure recall: you will work
          the tokenizer, set a decoding station, pick the chunks that answer a
          question, order an agent's trace, and price a feature. You can stop anytime;
          partial results place you at the last boundary you proved.
        </p>
      </PageHead>

      {loadError ? (
        <ContentLoadError
          what="The Placement Survey's chart data"
          onRetry={() => {
            setLoadError(false);
            setAttempt((a) => a + 1);
          }}
        />
      ) : !levelsLoaded ? (
        <p role="status" className="rec-mono rec-status">
          Unrolling the chart…
        </p>
      ) : available && running ? (
        <div className="rec-run">
          <PlacementRunner
            key={runId}
            index={loadPlacement()}
            structure={structure}
            worlds={worlds}
            update={update}
            onRestart={() => setRunId((n) => n + 1)}
          />
        </div>
      ) : available && placed ? (
        <section aria-labelledby="placement-result" className="gq-section">
          <div>
            <h2 id="placement-result" className="rec-h2">
              Your placement
            </h2>
          </div>
          <div className="rec-main">
            <p className="font-display text-lg font-bold">
              Placed: {nameOf(placed.recommendedWorld)} — Gatekeeper
              unchallenged
            </p>
            <p className="rec-note">
              Taken {new Date(placed.takenAt).toLocaleDateString()}. Worlds
              charted by cold boss pass:{" "}
              {placed.skippedViaBoss.length > 0
                ? placed.skippedViaBoss.map(nameOf).join(", ")
                : "none yet"}
              .
            </p>
            <div className="rec-btns mt-4">
              <ViewTransitionLink to="/" className="rec-btn rec-btn--primary">
                Return to the Atlas
              </ViewTransitionLink>
              <button
                type="button"
                onClick={() => {
                  setRunId((n) => n + 1);
                  setRunning(true);
                }}
                className="rec-btn"
              >
                Retake the survey
              </button>
            </div>
            <p className="rec-note">
              Retaking replaces the recommendation; worlds already charted by a
              cold boss pass stay charted.
            </p>
          </div>
        </section>
      ) : (
        <section
          aria-labelledby={available ? "placement-itinerary" : "placement-locked-title"}
          className="gq-section"
        >
          <div>
            <h2 id="placement-itinerary" className="rec-h2">
              The itinerary
            </h2>
          </div>
          <div className="rec-main">
            {available ? (
              <button
                type="button"
                onClick={() => setRunning(true)}
                className="rec-btn rec-btn--primary mb-8"
              >
                Take the Placement Survey
              </button>
            ) : (
              <div className="gq-sheet rec-gate">
                <Archway />
                <div>
                  <h2 id="placement-locked-title" className="rec-h2 rec-h2--plate">
                    The survey opens after Waypoint 1
                  </h2>
                  <p className="rec-prose mt-2">
                    Placement is a surveyor's shortcut, and it is only offered
                    once you have worked a machine yourself — chart the first
                    waypoint of the Token Coast and this door opens. Everyone
                    starts at Level 0; no one is asked to prove anything before
                    they have touched the equipment.
                  </p>
                  <ViewTransitionLink
                    to="/world/world-01"
                    className="rec-btn rec-btn--primary mt-4"
                  >
                    To the Token Coast
                  </ViewTransitionLink>
                </div>
              </div>
            )}
            <ol className="rec-itin">
              {trials.map((worldId, i) => {
                const world = worlds.find((w) => w.id === worldId);
                return (
                  <li
                    key={worldId}
                    className="rec-ink"
                    style={
                      {
                        "--mark-paper": `var(--accent-w${world?.order ?? 1})`,
                        "--mark-night": `var(--scene-w${world?.order ?? 1})`,
                      } as CSSProperties
                    }
                  >
                    <span aria-hidden="true" className="rec-itin__n">
                      {i + 1}
                    </span>
                    <span>
                      <strong>{nameOf(worldId)}</strong>
                      <span className="rec-mono">
                        Gatekeeper trial {i + 1} of {trials.length}
                      </span>
                    </span>
                    <span className="rec-mono rec-itin__world">{world?.title}</span>
                  </li>
                );
              })}
            </ol>
          </div>
        </section>
      )}

      {/* Only once the chart is in: rendered above a loading line it would be
          pushed down by whatever loads (layout shift). */}
      {levelsLoaded && (
        <div className="gq-section border-t border-[var(--border)]">
          <div />
          <div className="rec-main">
            <p className="rec-prose text-inkmuted">
              The skip is not final until the boss falls: placed worlds show as
              "Placed — Gatekeeper unchallenged" until you pass their boss cold,
              which stamps the territory fully charted. Failing costs nothing —
              the world simply opens for normal play.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

/** The closed door of the survey: an arch, a lamp and the ground line. */
function Archway() {
  return (
    <svg width="96" height="96" viewBox="0 0 96 96" fill="none" stroke="currentColor" aria-hidden="true">
      <circle cx="48" cy="48" r="45" strokeDasharray="3 5" />
      <path d="M26 74V40c0-28 44-28 44 0v34" />
      <path d="M34 74V42c0-18 28-18 28 0v32M48 29v45M34 52h28" />
      <path d="M14 74h68" stroke="var(--ink)" />
      <circle cx="54" cy="58" r="2.5" fill="var(--brand)" stroke="none" />
    </svg>
  );
}
