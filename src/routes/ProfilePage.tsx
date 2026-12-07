import { useEffect, useState } from "react";
import { loadWorlds } from "../content/loader";
import { nextRank, rankForProgress } from "../engine";
import {
  isPersistenceDurable,
  requestPersistence,
} from "../storage/progress";
import { InstallCard } from "../components/InstallCard";
import { useProgress } from "../components/progress-context";
import { unlockAudio } from "../sound/sound";

/**
 * Profile (route `/profile`) — SHELL scope: settings that belong to the
 * shell (theme, reduced motion), storage persistence status, and the
 * install card's permanent home (§8.3.1).
 * TODO(T10): rank/badges detail, skill tree (Atlas Index), export/import
 * UI and reset live in src/features/profile — this page is their mount
 * point; do not duplicate them here.
 */
export default function ProfilePage() {
  const { progress, setTheme, setReducedMotion, reducedMotion, setSound } =
    useProgress();
  const [durable, setDurable] = useState<boolean | null>(null);
  const rank = rankForProgress(
    progress,
    loadWorlds().map((w) => w.id),
  );
  const next = nextRank(progress.lifetimeXp);

  useEffect(() => {
    void isPersistenceDurable().then(setDurable).catch(() => setDurable(null));
  }, []);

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
          the real backup. Export, import and reset controls arrive with the
          profile wave (M1-T10).
        </p>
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
        <InstallCard alwaysShow />
      </div>
    </div>
  );
}
