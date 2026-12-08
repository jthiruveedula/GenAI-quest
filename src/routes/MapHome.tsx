import { Suspense, useEffect, useState } from "react";
import { levelsForWorld, loadLevelsAsync, loadWorlds } from "../content/loader";
import {
  deriveLevelStatus,
  getLevelState,
  isWorldUnlocked,
  worldPartition,
} from "../engine";
import { ContentLoadError } from "../components/ErrorBoundary";
import { lazyWithRecovery } from "../components/lazy-recovery";
import { useProgress } from "../components/progress-context";
import { ViewTransitionLink } from "../components/ViewTransitionLink";
import { bossGateState, buildStructure } from "./structure";

// Level 0 (panel M1-5) is a lazy chunk: the landing playground must
// never weigh down the entry bundle it sits on. lazyWithRecovery
// (v1.2.1): this was the chunk whose stale-build failure dead-ended
// the home route — it now retries and heals by guarded reload.
const LevelZero = lazyWithRecovery(() => import("../features/level0/LevelZero"));

// Cinematic F4 (panel R2) / R3 A2 — the establishing shot fires at most
// once per browser session (a full page load starts a new session;
// SPA route changes do not). Intra-session returns to the map are the
// learner's own scroll story, never re-anchored.
let mapAnchorFired = false;

/* ------------------------------------------------------------------ */
/* The living Atlas — geometry                                        */
/* ------------------------------------------------------------------ */

/**
 * The Atlas scene (rebuild Wave 1): a vertical night chart the
 * expedition climbs, territory by territory. Landmasses are drawn
 * SVG (aria-hidden); the territory links are real HTML overlaid on
 * their landmasses in route order, so the map is a place you travel
 * AND a list a screen reader can walk. Fog drifts over locked
 * territories; charted ones glow in their world accent; the route
 * segment into a territory lights when its gate opens.
 */
const VIEW_W = 600;
const VIEW_H = 1140;

/** Territory centres, bottom (World 1) to top (World 6). */
const CENTERS: ReadonlyArray<{ x: number; y: number }> = [
  { x: 190, y: 985 },
  { x: 415, y: 815 },
  { x: 185, y: 640 },
  { x: 420, y: 465 },
  { x: 190, y: 295 },
  { x: 400, y: 130 },
];

/** The design system's dark accent set, by world order. */
const ACCENTS: readonly string[] = [
  "#ffb35c",
  "#a3b1ff",
  "#4fe0c3",
  "#cda6ff",
  "#84ccf5",
  "#ff8fc7",
];

/** Deterministic blobby landmass path (seeded — no render-time RNG). */
function blobPath(cx: number, cy: number, seed: number): string {
  const points: Array<{ x: number; y: number }> = [];
  const n = 10;
  for (let i = 0; i < n; i++) {
    const angle = (i / n) * Math.PI * 2;
    const wobble = 1 + 0.16 * Math.sin(seed * 3.1 + i * 2.7) + 0.08 * Math.cos(seed + i * 5.3);
    points.push({
      x: cx + Math.cos(angle) * 108 * wobble,
      y: cy + Math.sin(angle) * 76 * wobble,
    });
  }
  let d = "";
  for (let i = 0; i < n; i++) {
    const p = points[i];
    const q = points[(i + 1) % n];
    const mx = (p.x + q.x) / 2;
    const my = (p.y + q.y) / 2;
    if (i === 0) {
      const last = points[n - 1];
      d = `M ${(last.x + p.x) / 2} ${(last.y + p.y) / 2}`;
    }
    d += ` Q ${p.x.toFixed(1)} ${p.y.toFixed(1)} ${mx.toFixed(1)} ${my.toFixed(1)}`;
  }
  return d + " Z";
}

/** A route segment between two territory centres, bowed sideways. */
function segmentPath(
  a: { x: number; y: number },
  b: { x: number; y: number },
  bow: number,
): string {
  const mx = (a.x + b.x) / 2 + bow;
  const my = (a.y + b.y) / 2;
  return `M ${a.x} ${a.y} Q ${mx} ${my} ${b.x} ${b.y}`;
}

/** Scattered latent-space sparks (static, deterministic). */
const SPARKS: ReadonlyArray<{ x: number; y: number; r: number; o: number }> = [
  { x: 70, y: 120, r: 2.2, o: 0.5 }, { x: 520, y: 90, r: 1.6, o: 0.35 },
  { x: 330, y: 210, r: 1.8, o: 0.4 }, { x: 90, y: 330, r: 1.5, o: 0.3 },
  { x: 545, y: 300, r: 2.1, o: 0.45 }, { x: 300, y: 380, r: 1.4, o: 0.3 },
  { x: 60, y: 520, r: 1.9, o: 0.4 }, { x: 520, y: 560, r: 1.5, o: 0.32 },
  { x: 330, y: 590, r: 2.0, o: 0.42 }, { x: 110, y: 730, r: 1.6, o: 0.34 },
  { x: 545, y: 720, r: 1.8, o: 0.38 }, { x: 300, y: 770, r: 1.4, o: 0.3 },
  { x: 75, y: 905, r: 2.0, o: 0.44 }, { x: 520, y: 950, r: 1.7, o: 0.36 },
  { x: 320, y: 1010, r: 1.5, o: 0.3 }, { x: 150, y: 1090, r: 1.8, o: 0.4 },
];

/**
 * The Atlas (route `/`) — home = the map itself (rebuild Wave 1).
 *
 * What changed from the paper build: the home no longer lists every
 * waypoint of every world as rows of cards. It shows the Atlas as a
 * place — six landmasses on one night chart, fog on the unopened,
 * light on the charted, the route drawn between them — and the
 * per-waypoint detail lives in each territory's own scene (the world
 * route). The expedition brief, the Level 0 doorway for a fresh
 * chart, and the placement door keep their exact behaviour.
 */
export default function MapHome() {
  const { progress } = useProgress();
  const [loaded, setLoaded] = useState(false);
  // Load-failure surface (code-review H-1): a rejected content load
  // shows ContentLoadError with a retry that re-runs this effect
  // (the loader clears its pending entry on failure, so the retry is
  // a fresh fetch, not a replayed rejection).
  const [loadError, setLoadError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    void loadLevelsAsync()
      .then(() => {
        if (live) setLoaded(true);
      })
      .catch(() => {
        if (live) setLoadError(true);
      });
    return () => {
      live = false;
    };
  }, [attempt]);

  // F4 establishing shot (R3 A2): on the session's first map mount, a
  // RETURNING learner whose current territory sits off-screen is
  // anchored to it — one instant jump, positioned by the territory
  // link's CSS scroll-margin (.gq-map-anchor parks it in the upper
  // third). Conditions, all required: the expedition has begun (a
  // fresh chart opens on the brief + Level 0, which ARE the
  // establishing shot), restored scroll is at the top, and the
  // territory is below the fold. No scroll listeners, no easing, no
  // hijacking — a single declarative anchor, then never again.
  useEffect(() => {
    if (!loaded || mapAnchorFired) return;
    mapAnchorFired = true;
    const begun =
      progress.lifetimeXp > 0 ||
      progress.bossesPassed.length > 0 ||
      Object.values(progress.levels).some((l) => l.status !== "locked");
    if (!begun || window.scrollY > 0) return;
    const el = document.getElementById("current-waypoint");
    if (!el) return;
    if (el.getBoundingClientRect().top < window.innerHeight) return;
    el.scrollIntoView({ behavior: "instant", block: "start" });
  }, [loaded, progress]);

  if (loadError) {
    return (
      <ContentLoadError
        what="The Atlas chart data"
        onRetry={() => {
          setLoadError(false);
          setAttempt((a) => a + 1);
        }}
      />
    );
  }

  if (!loaded) {
    return (
      <p
        role="status"
        className="mx-auto max-w-[1120px] px-4 py-10 font-mono text-sm text-inkmuted"
      >
        Unrolling the chart…
      </p>
    );
  }

  const worlds = loadWorlds();
  const structure = buildStructure();
  const placed = progress.placement !== null;
  // Level 0 (M1-5) is for first-time visitors only: a fresh chart —
  // no XP, nothing charted, no boss faced. Once the expedition has
  // begun, the map is the landing.
  const fresh =
    progress.lifetimeXp === 0 &&
    progress.bossesPassed.length === 0 &&
    !Object.values(progress.levels).some((l) => l.status !== "locked");
  const firstLevelId = structure[0]?.levelIds[0];
  const firstLevelPath = firstLevelId
    ? `/world/${structure[0].worldId}/level/${firstLevelId}`
    : "/world/world-01";
  // Placement entry point (M1-14): the door exists only after Level 1
  // is complete — never as an equal-weight door on screen two.
  const levelOneDone = firstLevelId
    ? getLevelState(progress, firstLevelId).challengePassed
    : false;
  // Panel R2 (Narrative F1): the Expedition Brief states the through-line
  // once and then lives here as the map header's standing text. It is
  // content (worlds.json, World 1), not shell copy.
  const brief = worlds.find((w) => w.expeditionBrief)?.expeditionBrief;

  // Per-territory chart state for the scene.
  const territories = worlds.map((world, i) => {
    const unlocked = isWorldUnlocked(progress, structure, world.id);
    const bossPassed = progress.bossesPassed.includes(world.id);
    const levels = levelsForWorld(world.id).filter((l) => l.type === "level");
    const inked = levels.filter(
      (l) => deriveLevelStatus(progress, structure, world.id, l.id) === "completed",
    ).length;
    return { world, unlocked, bossPassed, total: levels.length, inked, center: CENTERS[i], accent: ACCENTS[i] };
  });
  // The current territory: the first open one whose Gatekeeper stands.
  const currentWorldId =
    territories.find((t) => t.unlocked && !t.bossPassed)?.world.id ?? null;
  // The quest log for the current territory (M1-16: the map renders
  // the fork structure + gate state from the shared builder, as the
  // world page does — here as one status strip, not a waypoint menu).
  const world = territories.find((t) => t.world.id === currentWorldId)?.world;
  const currentEntry = currentWorldId
    ? structure.find((w) => w.worldId === currentWorldId)
    : undefined;
  const currentPartition = currentEntry ? worldPartition(currentEntry) : null;
  const currentGate = currentWorldId
    ? bossGateState(progress, structure, currentWorldId)
    : null;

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

      {fresh && (
        <Suspense
          fallback={
            <p role="status" className="mt-6 font-mono text-sm text-inkmuted">
              Winding up the Sorting Machine…
            </p>
          }
        >
          <LevelZero firstLevelPath={firstLevelPath} />
        </Suspense>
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
          {levelOneDone ? (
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
          ) : (
            <div
              aria-disabled="true"
              className="rounded-[var(--radius-card)] border-dashed border-[var(--border)] bg-[var(--surface)] p-4 opacity-80"
            >
              <strong className="font-display">Placement Survey</strong>
              <span className="mt-1 block text-sm text-inkmuted">
                Unlocks after Waypoint 1 — the survey is only offered once
                you have worked a machine yourself.
              </span>
            </div>
          )}
        </div>
      )}

      {/* ------------------------- the Atlas scene ------------------------- */}
      <section aria-labelledby="atlas-scene-title" className="gq-scene mt-8 px-3 py-5 sm:px-5">
        <h2 id="atlas-scene-title" className="font-display text-[1.3rem] font-bold">
          The voyage — six territories, one route
        </h2>
        <p className="mt-1 font-mono text-[0.75rem] uppercase tracking-[0.04em] text-inkmuted">
          Fog lifts as Gatekeepers fall · the route lights behind you
        </p>

        <div className="relative mx-auto mt-2 max-w-[560px]">
          <svg
            viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
            className="block h-auto w-full"
            aria-hidden="true"
            focusable="false"
          >
            <defs>
              <filter id="gq-fog-blur" x="-40%" y="-40%" width="180%" height="180%">
                <feGaussianBlur stdDeviation="16" />
              </filter>
              <filter id="gq-glow" x="-60%" y="-60%" width="220%" height="220%">
                <feGaussianBlur stdDeviation="10" result="b" />
                <feMerge>
                  <feMergeNode in="b" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            {SPARKS.map((s, i) => (
              <circle key={i} cx={s.x} cy={s.y} r={s.r} fill="#f4f2ea" opacity={s.o} />
            ))}

            {/* The route: faint everywhere, lit where the gate behind it has opened. */}
            {territories.slice(0, -1).map((t, i) => {
              const next = territories[i + 1];
              const d = segmentPath(t.center, next.center, i % 2 === 0 ? 34 : -34);
              return (
                <g key={`route-${t.world.id}`}>
                  <path d={d} fill="none" stroke="#f4f2ea" strokeWidth="2" opacity="0.18" strokeDasharray="2 7" strokeLinecap="round" />
                  {next.unlocked && (
                    <path
                      d={d}
                      fill="none"
                      stroke={t.accent}
                      strokeWidth="3"
                      strokeLinecap="round"
                      className="gq-route-live"
                      style={{ filter: `drop-shadow(0 0 6px ${t.accent})` }}
                    />
                  )}
                </g>
              );
            })}

            {/* Landmasses + fog. */}
            {territories.map((t, i) => (
              <g key={t.world.id}>
                <path
                  d={blobPath(t.center.x, t.center.y, i + 1)}
                  fill={
                    t.bossPassed
                      ? `color-mix(in srgb, ${t.accent} 34%, #12131d)`
                      : t.unlocked
                        ? `color-mix(in srgb, ${t.accent} 17%, #12131d)`
                        : "#14151f"
                  }
                  stroke={t.unlocked ? t.accent : "#3a3d4f"}
                  strokeWidth={t.bossPassed ? 2.5 : 1.5}
                  opacity={t.unlocked ? 1 : 0.85}
                  style={
                    t.bossPassed
                      ? { filter: `drop-shadow(0 0 16px ${t.accent})` }
                      : undefined
                  }
                />
                <circle
                  cx={t.center.x}
                  cy={t.center.y}
                  r={t.bossPassed ? 7 : 5}
                  fill={t.unlocked ? t.accent : "#3a3d4f"}
                />
                {!t.unlocked && (
                  <>
                    <g className="gq-fog" filter="url(#gq-fog-blur)" opacity="0.55">
                      <ellipse cx={t.center.x - 30} cy={t.center.y - 8} rx="105" ry="46" fill="#0d0e15" />
                      <ellipse cx={t.center.x + 42} cy={t.center.y + 16} rx="88" ry="38" fill="#0d0e15" />
                    </g>
                    <g className="gq-fog-slow" filter="url(#gq-fog-blur)" opacity="0.4">
                      <ellipse cx={t.center.x + 8} cy={t.center.y - 26} rx="92" ry="34" fill="#232636" />
                    </g>
                  </>
                )}
              </g>
            ))}
          </svg>

          {/* Territory links — real HTML over the landmasses, in route order. */}
          {territories.map((t) => {
            const isCurrent = t.world.id === currentWorldId;
            const status = t.bossPassed
              ? "Territory charted ✓"
              : t.unlocked
                ? `Open — ${t.inked} of ${t.total} waypoints inked`
                : `Under fog — fell World ${t.world.order - 1}'s Gatekeeper`;
            return (
              <ViewTransitionLink
                key={t.world.id}
                id={isCurrent ? "current-waypoint" : undefined}
                to={`/world/${t.world.id}`}
                aria-label={`${t.world.territoryName ?? t.world.title} — ${status}`}
                className={`${isCurrent ? "gq-map-anchor " : ""}absolute flex min-h-11 w-[9.5rem] -translate-x-1/2 flex-col items-center rounded-[var(--radius-card)] border bg-[var(--surface)] px-2 py-2 text-center shadow-[var(--shadow-sheet)]`}
                style={{
                  left: `${(t.center.x / VIEW_W) * 100}%`,
                  top: `${((t.center.y + 88) / VIEW_H) * 100}%`,
                  borderColor: t.unlocked ? t.accent : "var(--border)",
                }}
              >
                <span className="flex items-center gap-1.5 font-display text-[0.92rem] font-bold leading-tight">
                  {isCurrent && (
                    <span
                      aria-hidden="true"
                      className="gq-beacon inline-block size-2 shrink-0 rounded-full"
                      style={{ background: t.accent }}
                    />
                  )}
                  {t.world.territoryName ?? t.world.title}
                </span>
                <span className="mt-0.5 block font-mono text-[0.62rem] uppercase leading-snug tracking-[0.03em] text-inkmuted">
                  World {t.world.order} · {status}
                </span>
              </ViewTransitionLink>
            );
          })}
        </div>
      </section>

      {/* ---------------------- expedition status ---------------------- */}
      {world && currentGate && (
        <section
          aria-labelledby="expedition-status-title"
          className="mt-6 rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-4"
        >
          <h2
            id="expedition-status-title"
            className="font-display text-[1.05rem] font-bold"
          >
            Expedition status — {world.territoryName ?? world.title}
          </h2>
          {world.surveyQuestion && (
            <p className="mt-1 font-display leading-snug">
              Current survey — {world.surveyQuestion}
            </p>
          )}
          <p className="mt-2 font-mono text-[0.75rem] text-inkmuted">
            Gatekeeper gate: spine labs charted {currentGate.spineCharted} of{" "}
            {currentGate.spineTotal}
            {currentGate.forked && (
              <>
                {" "}
                · side surveys charted {currentGate.forkCharted} of{" "}
                {currentGate.forkTotal} (any {currentGate.forkRequired} needed)
              </>
            )}{" "}
            · Gatekeeper{" "}
            {currentGate.passed
              ? "passed ✓"
              : currentGate.attemptable
                ? "gate open"
                : "not yet passed"}
          </p>
          {currentPartition?.forked === true && (
            <>
              <h3 className="mt-3 font-mono text-[0.75rem] font-bold uppercase tracking-[0.05em]">
                Side surveys — fork branches
              </h3>
              <p className="mt-1 text-sm text-inkmuted">
                Chart any {currentPartition.forkRequired} of{" "}
                {currentPartition.fork.length} branches for the Gatekeeper;
                the rest stay open afterwards.
              </p>
            </>
          )}
        </section>
      )}
    </div>
  );
}
