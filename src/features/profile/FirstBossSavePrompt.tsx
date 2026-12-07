/**
 * First-boss-pass save prompt — GenAI Quest M1-T10 (panel M1-14).
 *
 * The ruled moment for the install/export ask: it appears ONLY when
 * the learner's first Gatekeeper falls, framed as a win — "You
 * charted a world — save your chart so Safari can't eat it" — never
 * as a first-session storage warning (the first-run warning was
 * deleted by the same ruling). One tap exports the progress file;
 * platform install steps sit beside it with equal dignity.
 *
 * Mounted by the boss player in the session of the first pass only.
 * It also makes the architecture §6.3 call: durable storage is
 * requested at this moment.
 */

import { useEffect, useState } from "react";
import {
  isPersistenceDurable,
  requestPersistence,
} from "../../storage/progress";
import { exportProgress } from "../../storage/progress";
import { downloadTextFile, EXPORT_FILENAME } from "./profile-lib";

function isIos(): boolean {
  if (typeof navigator === "undefined") return false;
  return (
    /iphone|ipad|ipod/i.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  );
}

function isStandalone(): boolean {
  if (typeof window === "undefined" || typeof navigator === "undefined") {
    return false;
  }
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as { standalone?: boolean }).standalone === true
  );
}

export function FirstBossSavePrompt({ territoryName }: { territoryName: string }) {
  const [dismissed, setDismissed] = useState(false);
  const [durable, setDurable] = useState<boolean | null>(null);
  const [exported, setExported] = useState(false);

  // §6.3: persistence is requested on first boss pass.
  useEffect(() => {
    void requestPersistence()
      .then(setDurable)
      .catch(() => {
        void isPersistenceDurable().then(setDurable).catch(() => setDurable(null));
      });
  }, []);

  if (dismissed) return null;
  const standalone = isStandalone();

  return (
    <section
      aria-labelledby="first-boss-save-title"
      className="mx-auto mt-6 max-w-[560px] rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-4 text-left"
    >
      <h3 id="first-boss-save-title" className="font-display text-lg font-bold">
        You charted a world.
      </h3>
      <p className="mt-1 text-sm leading-relaxed">
        {territoryName} is inked into your atlas — save your chart so Safari
        can't eat it.
        {standalone
          ? " The app is installed, which already protects it; the progress file is the belt-and-braces copy."
          : isIos()
            ? " On iPhone/iPad: tap Share, then Add to Home Screen — an installed chart is safe from the 7-day clear-out."
            : " Install the app from your browser menu, or keep the progress file — either keeps this chart yours."}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          className="min-h-11 rounded-[var(--radius-card)] bg-[var(--brand)] px-4 text-sm font-semibold text-[var(--on-brand)]"
          onClick={() => {
            downloadTextFile(EXPORT_FILENAME, exportProgress());
            setExported(true);
          }}
        >
          {exported ? "Exported ✓ — export again" : "Export your progress file"}
        </button>
        <button
          type="button"
          className="min-h-11 rounded-[var(--radius-card)] border border-[var(--border)] px-4 text-sm"
          onClick={() => setDismissed(true)}
        >
          Later
        </button>
      </div>
      <p className="mt-2 font-mono text-[0.75rem] text-inkmuted">
        Durable storage:{" "}
        {durable === null ? "unknown" : durable ? "granted" : "not granted"} —
        the browser may still clear data; the exported file is the real backup.
      </p>
    </section>
  );
}
