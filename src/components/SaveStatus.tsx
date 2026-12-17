import { useEffect, useState } from "react";
import { exportProgress, onSaveFailure } from "../storage/progress";

/**
 * Non-blocking toast shown when a save write fails (quota / private
 * mode). Offers the existing export so the learner can keep a copy.
 * Mount once inside the app shell: <SaveStatus />.
 */
export function SaveStatus() {
  const [reason, setReason] = useState<"quota" | "unavailable" | null>(null);

  useEffect(() => onSaveFailure((r) => setReason(r)), []);

  if (reason === null) return null;

  const exportSave = () => {
    const blob = new Blob([exportProgress()], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "genai-quest-save.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      role="status"
      className="fixed bottom-4 left-1/2 z-50 flex w-[min(92vw,480px)] -translate-x-1/2 flex-wrap items-center gap-3 rounded-[var(--radius-card)] border border-[var(--accent)] bg-[var(--surface,var(--bg))] p-3 text-sm shadow-lg"
    >
      <p className="min-w-0 flex-1">
        {reason === "quota"
          ? "Your browser storage is full, so progress could not be saved."
          : "Progress could not be saved here (private mode or storage blocked)."}{" "}
        Export a copy to keep it safe.
      </p>
      <button
        type="button"
        onClick={exportSave}
        className="inline-flex min-h-11 items-center rounded-[var(--radius-card)] bg-[var(--brand)] px-3 font-semibold text-[var(--on-brand)]"
      >
        Export save
      </button>
      <button
        type="button"
        onClick={() => setReason(null)}
        className="inline-flex min-h-11 items-center px-3 underline"
      >
        Dismiss
      </button>
    </div>
  );
}
