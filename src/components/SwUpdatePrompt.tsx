import { useEffect, useState } from "react";
import { useRegisterSW } from "virtual:pwa-register/react";
import { useOnlineStatus } from "./hooks";
import { OFFLINE_NOTICE, swToastKind } from "./sw-toast";

/**
 * Service-worker update PROMPT (architecture §8.1): registerType is
 * "prompt", never autoUpdate — an auto-reload mid-lab would lose learner
 * state. The learner finishes their level, then taps to restart.
 *
 * Connectivity (v1.0.1 defect 5): the offline notice appears ONLY
 * when the browser is actually offline, and the "downloaded"
 * announcement is suppressed while offline — on first load while
 * online it read as a false "you're offline" claim. The decision
 * lives in sw-toast.ts (pure, unit-tested).
 */
export function SwUpdatePrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    offlineReady: [offlineReady, setOfflineReady],
    updateServiceWorker,
  } = useRegisterSW();
  const online = useOnlineStatus();
  const [offlineDismissed, setOfflineDismissed] = useState(false);

  // A dismissal lasts one offline episode: when connectivity
  // returns, re-arm the notice for the next real transition.
  useEffect(() => {
    if (online) setOfflineDismissed(false);
  }, [online]);

  const kind = swToastKind({ needRefresh, offlineReady, online, offlineDismissed });

  if (kind === "offline") {
    return (
      <div
        role="status"
        className="fixed inset-x-4 bottom-4 z-50 mx-auto max-w-md rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[var(--shadow-sheet)] animate-rise"
      >
        <p className="text-sm">{OFFLINE_NOTICE}</p>
        <button
          type="button"
          className="mt-3 min-h-11 rounded-[var(--radius-card)] border border-[var(--border)] px-4 text-sm"
          onClick={() => setOfflineDismissed(true)}
        >
          Understood
        </button>
      </div>
    );
  }

  if (kind === "refresh") {
    return (
      <div
        role="status"
        className="fixed inset-x-4 bottom-4 z-50 mx-auto max-w-md rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[var(--shadow-sheet)] animate-rise"
      >
        <p className="text-sm">
          A new version of the Atlas is ready. Restart when you finish this
          level — your chart is saved.
        </p>
        <div className="mt-3 flex gap-2">
          <button
            type="button"
            className="min-h-11 rounded-[var(--radius-card)] bg-[var(--brand)] px-4 text-sm font-semibold text-[var(--on-brand)]"
            onClick={() => void updateServiceWorker(true)}
          >
            Restart now
          </button>
          <button
            type="button"
            className="min-h-11 rounded-[var(--radius-card)] border border-[var(--border)] px-4 text-sm"
            onClick={() => setNeedRefresh(false)}
          >
            Later
          </button>
        </div>
      </div>
    );
  }

  if (kind === "ready") {
    return (
      <div
        role="status"
        className="fixed inset-x-4 bottom-4 z-50 mx-auto max-w-md rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[var(--shadow-sheet)] animate-rise"
      >
        <p className="text-sm">
          The Atlas is downloaded — visited territory now works offline.
        </p>
        <button
          type="button"
          className="mt-3 min-h-11 rounded-[var(--radius-card)] border border-[var(--border)] px-4 text-sm"
          onClick={() => setOfflineReady(false)}
        >
          Understood
        </button>
      </div>
    );
  }

  return null;
}
