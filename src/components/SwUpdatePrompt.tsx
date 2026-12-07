import { useRegisterSW } from "virtual:pwa-register/react";

/**
 * Service-worker update PROMPT (architecture §8.1): registerType is
 * "prompt", never autoUpdate — an auto-reload mid-lab would lose learner
 * state. The learner finishes their level, then taps to restart.
 */
export function SwUpdatePrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    offlineReady: [offlineReady, setOfflineReady],
    updateServiceWorker,
  } = useRegisterSW();

  if (needRefresh) {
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

  if (offlineReady) {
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
