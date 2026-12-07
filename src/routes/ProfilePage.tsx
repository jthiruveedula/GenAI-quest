import { useEffect, useState } from "react";
import { loadLevelsAsync, loadPublishedLevels, loadWorlds } from "../content/loader";
import { nextRank, rankForProgress } from "../engine";
import {
  isPersistenceDurable,
  requestPersistence,
} from "../storage/progress";
import { ContentLoadError } from "../components/ErrorBoundary";
import { InstallCard } from "../components/InstallCard";
import { localToday } from "../components/player/player-lib";
import { useProgress } from "../components/progress-context";
import {
  BadgeSeals,
  ExpeditionLog,
  LeitnerQueue,
  MasteryGrades,
  RankLadder,
  SaveFileControls,
} from "../features/profile/ProfileSections";
import { buildStructure } from "./structure";
import { unlockAudio } from "../sound/sound";

/**
 * Profile (route `/profile`) — the shell's settings (theme, motion,
 * sound) and storage status, plus the M1-T10 profile wave mounted from
 * src/features/profile: rank ladder + seal, expedition log, survey
 * seals, Mastery Grades, the Leitner queue, and the save-file
 * controls (export / import / reset — §6.5).
 */
export default function ProfilePage() {
  const { progress, update, setTheme, setReducedMotion, reducedMotion, setSound } =
    useProgress();
  const [durable, setDurable] = useState<boolean | null>(null);
  const [levelsLoaded, setLevelsLoaded] = useState(false);
  // Load-failure surface (code-review H-1, the pattern the map and
  // world pages already use): a rejected load shows ContentLoadError
  // in place of the T10 sections; retry re-runs the load effect
  // against the loader's cleared pending entry. The settings and
  // storage sections below do not depend on the load and keep
  // rendering either way.
  const [loadError, setLoadError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const worlds = loadWorlds();
  const rank = rankForProgress(
    progress,
    worlds.map((w) => w.id),
  );
  const next = nextRank(progress.lifetimeXp);

  useEffect(() => {
    void isPersistenceDurable().then(setDurable).catch(() => setDurable(null));
  }, []);

  // Content loads per world (loader contract): await before reading
  // the sync accessors the T10 sections derive from.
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

  const publishedLevels = levelsLoaded ? loadPublishedLevels() : [];
  const structure = levelsLoaded ? buildStructure() : [];

  return (
    <div className="mx-auto max-w-[720px] px-4 py-6 sm:px-6">
      <h1 className="font-display text-[2rem] font-bold leading-[1.1]">
        Profile
      </h1>
      <p className="mt-2 font-mono text-sm text-inkmuted">
        Rank: {rank.name} · {progress.lifetimeXp} lifetime XP ·{" "}
        {progress.xp} XP spendable
        {next ? ` · ${next.minLifetimeXp - progress.lifetimeXp} XP to ${next.name}` : ""}
      </p>
      <p className="mt-1 font-mono text-sm text-inkmuted">
        Expedition log: {progress.streak.current} day streak · longest{" "}
        {progress.streak.longest} · {progress.streak.freezesBanked} weather
        days banked
      </p>

      {loadError ? (
        <ContentLoadError
          what="Your survey records"
          onRetry={() => {
            setLoadError(false);
            setAttempt((a) => a + 1);
          }}
        />
      ) : levelsLoaded ? (
        <>
          <RankLadder progress={progress} worlds={worlds} />
          <ExpeditionLog progress={progress} />
          <BadgeSeals progress={progress} structure={structure} worlds={worlds} />
          <MasteryGrades
            progress={progress}
            levels={publishedLevels}
            worlds={worlds}
          />
          <LeitnerQueue progress={progress} today={localToday()} />
        </>
      ) : (
        <p role="status" className="mt-6 font-mono text-sm text-inkmuted">
          Unrolling the chart…
        </p>
      )}

      <section
        aria-labelledby="settings-title"
        className="mt-8 rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-4"
      >
        <h2 id="settings-title" className="font-display text-xl font-bold">
          Chart settings
        </h2>

        <div className="mt-4">
          <span id="theme-label" className="text-sm font-medium">
            Theme
          </span>
          <div role="group" aria-labelledby="theme-label" className="mt-2 flex gap-2">
            {(["system", "light", "dark"] as const).map((t) => (
              <button
                key={t}
                type="button"
                aria-pressed={progress.settings.theme === t}
                onClick={() => setTheme(t)}
                className={`min-h-11 rounded-full px-4 text-sm capitalize ${
                  progress.settings.theme === t
                    ? "bg-[var(--brand)] text-[var(--on-brand)]"
                    : "border border-[var(--border)]"
                }`}
              >
                {t === "system" ? "Follow device" : t}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-5">
          <span id="motion-label" className="text-sm font-medium">
            Motion
          </span>
          <div role="group" aria-labelledby="motion-label" className="mt-2 flex gap-2">
            <button
              type="button"
              aria-pressed={progress.settings.reducedMotion === null}
              onClick={() => setReducedMotion(null)}
              className={`min-h-11 rounded-full px-4 text-sm ${
                progress.settings.reducedMotion === null
                  ? "bg-[var(--brand)] text-[var(--on-brand)]"
                  : "border border-[var(--border)]"
              }`}
            >
              Follow device
            </button>
            <button
              type="button"
              aria-pressed={progress.settings.reducedMotion === true}
              onClick={() => setReducedMotion(true)}
              className={`min-h-11 rounded-full px-4 text-sm ${
                progress.settings.reducedMotion === true
                  ? "bg-[var(--brand)] text-[var(--on-brand)]"
                  : "border border-[var(--border)]"
              }`}
            >
              Reduced
            </button>
            <button
              type="button"
              aria-pressed={progress.settings.reducedMotion === false}
              onClick={() => setReducedMotion(false)}
              className={`min-h-11 rounded-full px-4 text-sm ${
                progress.settings.reducedMotion === false
                  ? "bg-[var(--brand)] text-[var(--on-brand)]"
                  : "border border-[var(--border)]"
              }`}
            >
              Full
            </button>
          </div>
          <p className="mt-2 text-sm text-inkmuted">
            Currently: {reducedMotion ? "reduced" : "full"} motion. Reduced
            motion makes every animation an instant state change with a text
            confirmation — never a missing message.
          </p>
        </div>

        <div className="mt-5">
          <span id="sound-label" className="text-sm font-medium">
            Sound
          </span>
          <div role="group" aria-labelledby="sound-label" className="mt-2 flex gap-2">
            <button
              type="button"
              aria-pressed={progress.settings.sound === "off"}
              onClick={() => setSound("off")}
              className={`min-h-11 rounded-full px-4 text-sm ${
                progress.settings.sound === "off"
                  ? "bg-[var(--brand)] text-[var(--on-brand)]"
                  : "border border-[var(--border)]"
              }`}
            >
              Off
            </button>
            <button
              type="button"
              aria-pressed={progress.settings.sound === "on"}
              onClick={() => {
                setSound("on");
                // This click IS the unlocking gesture (Finding 5): the
                // context may only be created/resumed inside a handler.
                unlockAudio();
              }}
              className={`min-h-11 rounded-full px-4 text-sm ${
                progress.settings.sound === "on"
                  ? "bg-[var(--brand)] text-[var(--on-brand)]"
                  : "border border-[var(--border)]"
              }`}
            >
              On
            </button>
          </div>
          <p className="mt-2 text-sm text-inkmuted">
            Off by default. On enables exactly three paper-and-wood sounds —
            the seal setting, a waypoint charted, a margin note on a miss —
            synthesised in your browser, never ambient, never on a route
            change. Sound and motion are separate choices; neither implies
            the other.
          </p>
        </div>
      </section>

      <section
        aria-labelledby="storage-title"
        className="mt-6 rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-4"
      >
        <h2 id="storage-title" className="font-display text-xl font-bold">
          Your save file
        </h2>
        <p className="mt-2 font-mono text-sm text-inkmuted">
          Durable storage:{" "}
          {durable === null ? "unknown" : durable ? "granted" : "not granted"}
        </p>
        <p className="mt-1 text-sm text-inkmuted">
          Browsers may still clear site data — an exported progress file is
          the real backup, and importing one is the recovery path if a
          browser ever eats your chart.
        </p>
        <SaveFileControls progress={progress} update={update} />
        {durable === false && (
          <button
            type="button"
            className="mt-3 min-h-11 rounded-[var(--radius-card)] border border-[var(--border)] px-4 text-sm"
            onClick={() => {
              void requestPersistence().then(setDurable).catch(() => undefined);
            }}
          >
            Request durable storage
          </button>
        )}
      </section>

      <div className="mt-6">
        <InstallCard />
      </div>
    </div>
  );
}
