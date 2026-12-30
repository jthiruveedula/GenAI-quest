import { useEffect, useState } from "react";
import { loadLevelsAsync, loadPublishedLevels, loadWorlds } from "../content/loader";
import { rankForProgress } from "../engine";
import {
  isPersistenceDurable,
  requestPersistence,
} from "../storage/progress";
import { ContentLoadError } from "../components/ErrorBoundary";
import { PageHead } from "../components/atlas/PageHead";
import { InstallCard } from "../components/InstallCard";
import { localToday } from "../components/player/player-lib";
import { useProgress } from "../components/progress-context";
import {
  BadgeSeals,
  ExpeditionLog,
  LeitnerQueue,
  MasteryGrades,
  RecordSection,
  RankLadder,
  SaveFileControls,
} from "../features/profile/ProfileSections";
import { buildStructure } from "./structure";
import { unlockAudio } from "../sound/sound";
import "../styles/records.css";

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
  // storage sections below do not depend on the load and still
  // render when it fails.
  const [loadError, setLoadError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const worlds = loadWorlds();
  const rank = rankForProgress(
    progress,
    worlds.map((w) => w.id),
  );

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
  // Settings and the save file wait for the records above them to settle, so
  // nothing gets pushed down on load. A failed load or a retry keeps them.
  const settled = levelsLoaded || loadError || attempt > 0;

  return (
    <div className="gq-page rec-page px-4 sm:px-6">
      <PageHead eyebrow="The Latent Atlas" title="Profile">
        <p>Rank: {rank.name}</p>
      </PageHead>

      {loadError ? (
        <ContentLoadError
          what="Your survey records"
          onRetry={() => {
            setLoadError(false);
            setAttempt((a) => a + 1);
          }}
        />
      ) : levelsLoaded ? (
        <div>
          <ExpeditionLog progress={progress} />
          <RankLadder progress={progress} worlds={worlds} />
          <BadgeSeals progress={progress} structure={structure} worlds={worlds} />
          <MasteryGrades
            progress={progress}
            levels={publishedLevels}
            worlds={worlds}
          />
          <LeitnerQueue progress={progress} today={localToday()} />
        </div>
      ) : (
        <p role="status" className="rec-mono rec-status">
          Unrolling the chart…
        </p>
      )}

      {settled && (
        <>
        <div className="border-t border-[var(--border)]">
          <RecordSection titleId="settings-title" title="Chart settings">
            <div className="rec-rows">
            <div className="rec-row">
              <span id="theme-label" className="rec-row__label">
                Theme
              </span>
              <div>
                <div role="group" aria-labelledby="theme-label" className="rec-seg">
                  {(["system", "light", "dark"] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      className={t === "system" ? undefined : "capitalize"}
                      aria-pressed={progress.settings.theme === t}
                      onClick={() => setTheme(t)}
                    >
                      {t === "system" ? "Follow device" : t}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <div className="rec-row">
              <span id="motion-label" className="rec-row__label">
                Motion
              </span>
              <div>
                <div role="group" aria-labelledby="motion-label" className="rec-seg">
                  <button type="button" aria-pressed={progress.settings.reducedMotion === null} onClick={() => setReducedMotion(null)}>
                    Follow device
                  </button>
                  <button type="button" aria-pressed={progress.settings.reducedMotion === true} onClick={() => setReducedMotion(true)}>
                    Reduced
                  </button>
                  <button type="button" aria-pressed={progress.settings.reducedMotion === false} onClick={() => setReducedMotion(false)}>
                    Full
                  </button>
                </div>
                <p className="rec-note">
                  Currently: {reducedMotion ? "reduced" : "full"} motion. Reduced
                  motion makes every animation an instant state change with a text
                  confirmation — never a missing message.
                </p>
              </div>
            </div>
            <div className="rec-row">
              <span id="sound-label" className="rec-row__label">
                Sound
              </span>
              <div>
                <div role="group" aria-labelledby="sound-label" className="rec-seg">
                  <button type="button" aria-pressed={progress.settings.sound === "off"} onClick={() => setSound("off")}>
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
                  >
                    On
                  </button>
                </div>
                <p className="rec-note">
                  Off by default. On enables exactly three paper-and-wood sounds —
                  the seal setting, a waypoint charted, a margin note on a miss —
                  synthesised in your browser, never ambient, never on a route
                  change. Sound and motion are separate choices; neither implies
                  the other.
                </p>
              </div>
            </div>
            </div>
          </RecordSection>

          <RecordSection
            titleId="storage-title"
            title="Your save file"
            note={
              <>
                <p className="rec-note">
                  Browsers may still clear site data — an exported progress file is
                  the real backup, and importing one is the recovery path if a
                  browser ever eats your chart.
                </p>
                <p className="rec-mono mt-3">
                  Durable storage:{" "}
                  {durable === null ? "unknown" : durable ? "granted" : "not granted"}
                </p>
              </>
            }
          >
            <div className="rec-rows">
              <SaveFileControls progress={progress} update={update} />
            </div>
            {durable === false && (
              <button
                type="button"
                className="rec-btn mt-4"
                onClick={() => {
                  void requestPersistence().then(setDurable).catch(() => undefined);
                }}
              >
                Request durable storage
              </button>
            )}
          </RecordSection>
        </div>

        <div className="rec-install border-t border-[var(--border)] pt-8">
          <InstallCard />
        </div>
        </>
      )}
    </div>
  );
}
