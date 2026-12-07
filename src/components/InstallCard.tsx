import { useEffect, useState } from "react";
import { isPersistenceDurable, requestPersistence } from "../storage/progress";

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
 * Install / save-file card — the PERMANENT Profile resident
 * (architecture §8.3.1's re-show home), and nothing else.
 *
 * Panel ruling M1-14 owns the one prompt moment: the install/export
 * ask appears ONLY at the first boss pass, framed as a win, and that
 * moment is delivered by FirstBossSavePrompt in the boss flow. This
 * card therefore never auto-fires: an earlier shell version mounted
 * it on the map after ANY level completion, which put a storage
 * prompt in front of learners with nothing yet worth losing and
 * duplicated the boss-pass prompt. Removed — the map shows no
 * install card at any progress state; a learner who wants the steps
 * finds them here, on Profile, where they came on purpose.
 */
export function InstallCard() {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(
    null,
  );
  const [durable, setDurable] = useState<boolean | null>(null);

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
    </section>
  );
}
