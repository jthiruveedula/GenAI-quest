import { useEffect, useState } from "react";
import { isPersistenceDurable, requestPersistence } from "../storage/progress";
import { useProgress } from "./progress-context";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

function isIos(): boolean {
  return (
    /iphone|ipad|ipod/i.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  );
}

function isStandalone(): boolean {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as { standalone?: boolean }).standalone === true
  );
}

/**
 * Install / save-file card (architecture §8.3.1 — an iOS-eviction CORE
 * mitigation, not a nice-to-have): Safari can erase a non-installed
 * site's storage after 7 days away, so after the first completed level
 * the shell explains the risk in one sentence and gives platform-specific
 * install steps. Dismissal is session-scoped here; the card also lives
 * permanently on the Profile route (its re-show home, §8.3.1).
 *
 * SEAM: ProgressV1.settings has no persisted "install card dismissed"
 * field, so cross-session "shown once" cannot be honoured without a
 * storage-shape change owned by M1-T2. Reported to the orchestrator.
 */
export function InstallCard({ alwaysShow = false }: { alwaysShow?: boolean }) {
  const { progress } = useProgress();
  const [dismissed, setDismissed] = useState(false);
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(
    null,
  );
  const [durable, setDurable] = useState<boolean | null>(null);

  const anyCompleted = Object.values(progress.levels).some(
    (l) => l.status === "completed",
  );

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    void isPersistenceDurable().then(setDurable).catch(() => setDurable(null));
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  if (isStandalone()) return null;
  if (!alwaysShow && (dismissed || !anyCompleted)) return null;

  return (
    <section
      aria-labelledby="install-card-title"
      className="rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-4"
    >
      <h2 id="install-card-title" className="font-display text-lg font-bold">
        Keep your chart safe
      </h2>
      <p className="mt-1 text-sm">
        Your chart lives in this browser. iPhone browsers can erase saved
        charts after 7 days away — install the app, or export your progress
        file from Profile, to keep it.
      </p>

      {deferred ? (
        <button
          type="button"
          className="mt-3 min-h-11 rounded-[var(--radius-card)] bg-[var(--brand)] px-4 text-sm font-semibold text-[var(--on-brand)]"
          onClick={() => {
            void deferred.prompt();
          }}
        >
          Install GenAI Quest
        </button>
      ) : isIos() ? (
        <p className="mt-3 text-sm text-inkmuted">
          On iPhone/iPad: tap <strong>Share</strong>, then{" "}
          <strong>Add to Home Screen</strong>.
        </p>
      ) : (
        <p className="mt-3 text-sm text-inkmuted">
          In your browser menu, choose <strong>Install app</strong> or{" "}
          <strong>Add to Home screen</strong>.
        </p>
      )}

      <p className="mt-3 font-mono text-[0.75rem] text-inkmuted">
        Durable storage:{" "}
        {durable === null ? "unknown" : durable ? "granted" : "not granted"}
        {durable === false && (
          <>
            {" "}
            ·{" "}
            <button
              type="button"
              className="underline"
              onClick={() => {
                void requestPersistence()
                  .then(setDurable)
                  .catch(() => undefined);
              }}
            >
              Request durable storage
            </button>
          </>
        )}
      </p>
      <p className="mt-1 text-[0.75rem] text-inkmuted">
        The browser may still clear data — export from Profile is the real
        backup.
      </p>

      {!alwaysShow && (
        <button
          type="button"
          className="mt-3 min-h-11 rounded-[var(--radius-card)] border border-[var(--border)] px-4 text-sm"
          onClick={() => setDismissed(true)}
        >
          Not now
        </button>
      )}
    </section>
  );
}
