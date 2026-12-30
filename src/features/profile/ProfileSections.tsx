/**
 * Profile sections — GenAI Quest M1-T10.
 *
 * Props-driven renderings of profile-lib derivations, mounted by the
 * Profile route under the shell's settings sections: the Atlas rank
 * ladder with its seal, the expedition log (streak + weather days),
 * survey seals (badges), per-level Mastery Grades, the Leitner
 * review queue, and the save-file controls (export / import / reset —
 * the iOS-eviction recovery path, §6.5/§8.3).
 *
 * Voice: field-journal, survey data in mono, state never by colour
 * alone. Import failures are reported honestly and change nothing.
 */

import { useRef, useState } from "react";
import { ViewTransitionLink } from "../../components/ViewTransitionLink";
import type { Level, WorldInfo } from "../../content/types";
import type { QuestStructure } from "../../engine";
import {
  exportProgress,
  importProgress,
  loadProgress,
  resetProgress,
  type ProgressV1,
} from "../../storage/progress";
import {
  badgeRows,
  downloadTextFile,
  dueRows,
  EXPORT_FILENAME,
  gradeRows,
  importReasonMessage,
  ladderRows,
  upcomingRows,
} from "./profile-lib";

type Update = (fn: (p: ProgressV1) => ProgressV1) => void;

const sectionClass =
  "mt-6 rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)] p-4";
const h2Class = "font-display text-xl font-bold";

/* ------------------------------------------------------------------ */

export function RankLadder({
  progress,
  worlds,
}: {
  progress: ProgressV1;
  worlds: readonly WorldInfo[];
}) {
  const rows = ladderRows(
    progress,
    worlds.map((w) => w.id),
  );
  const allBosses = worlds.every((w) => progress.bossesPassed.includes(w.id));
  return (
    <section aria-labelledby="rank-title" className={sectionClass}>
      <h2 id="rank-title" className={h2Class}>
        Cartographer rank
      </h2>
      <ol className="mt-4 space-y-2">
        {rows.map((row) => (
          <li
            key={row.name}
            aria-current={row.state === "current" ? "true" : undefined}
            className={`flex items-center gap-3 rounded-[var(--radius-instrument)] border px-3 py-2 ${
              row.state === "current"
                ? "border-2 border-[var(--brand)]"
                : "border-[var(--border)]"
            }`}
          >
            <span
              aria-hidden="true"
              className={`grid size-9 shrink-0 place-items-center rounded-full border-2 font-display text-sm font-bold ${
                row.state === "ahead"
                  ? "border-dashed border-[var(--border)] text-inkmuted"
                  : "border-[var(--brand)] bg-[var(--brand)] text-[var(--on-brand)]"
              }`}
            >
              {row.state === "earned" ? "✓" : row.name[0]}
            </span>
            <span className="flex-1">
              <span className="block font-medium">{row.name}</span>
              <span className="block font-mono text-[0.75rem] uppercase tracking-[0.04em] text-inkmuted">
                {row.state === "current"
                  ? "Your rank"
                  : row.state === "earned"
                    ? "Earned"
                    : `${row.xpToGo} XP to go`}{" "}
                · from {row.minLifetimeXp} lifetime XP
              </span>
            </span>
          </li>
        ))}
      </ol>
      <p className="mt-3 text-sm text-inkmuted">
        The final seal — Grand Cartographer of the Latent Atlas — is stamped
        only when every territory's Gatekeeper has fallen
        {allBosses ? ": yours has." : " — XP alone never confers it."}{" "}
        Spending XP on field notes never lowers a rank: ranks read lifetime
        XP only.
      </p>
    </section>
  );
}

/* ------------------------------------------------------------------ */

export function ExpeditionLog({ progress }: { progress: ProgressV1 }) {
  const { streak } = progress;
  return (
    <section aria-labelledby="log-title" className={sectionClass}>
      <h2 id="log-title" className={h2Class}>
        Expedition log
      </h2>
      <dl className="mt-3 grid grid-cols-3 gap-3 font-mono text-sm">
        <div>
          <dt className="text-inkmuted">Current streak</dt>
          <dd className="mt-1 font-display text-2xl font-bold">{streak.current} d</dd>
        </div>
        <div>
          <dt className="text-inkmuted">Longest</dt>
          <dd className="mt-1 font-display text-2xl font-bold">{streak.longest} d</dd>
        </div>
        <div>
          <dt className="text-inkmuted">Weather days</dt>
          <dd className="mt-1 font-display text-2xl font-bold">
            {streak.freezesBanked} banked
          </dd>
        </div>
      </dl>
      <p className="mt-3 text-sm text-inkmuted">
        A weather day covers one missed day, automatically — earned with each
        Gatekeeper pass, banked to a maximum of 2, never sold.
        {streak.freezesUsed.length > 0
          ? ` Weather days so far covered: ${streak.freezesUsed.join(", ")}.`
          : " None spent yet."}{" "}
        A gap in the log costs nothing but the streak count — XP, seals and
        unlocks are never at risk.
      </p>
    </section>
  );
}

/* ------------------------------------------------------------------ */

export function BadgeSeals({
  progress,
  structure,
  worlds,
}: {
  progress: ProgressV1;
  structure: QuestStructure;
  worlds: readonly WorldInfo[];
}) {
  const rows = badgeRows(progress, structure);
  const titleFor = (worldId: string) =>
    worlds.find((w) => w.id === worldId)?.territoryName ?? worldId;
  return (
    <section aria-labelledby="seals-title" className={sectionClass}>
      <h2 id="seals-title" className={h2Class}>
        Survey seals
      </h2>
      {rows.length === 0 ? (
        <p className="mt-2 text-sm text-inkmuted">
          Seals are stamped as territories are charted.
        </p>
      ) : (
        <ul className="mt-4 grid gap-2 sm:grid-cols-2">
          {rows.map(({ def, earnedAt }) => (
            <li
              key={def.id}
              className="flex items-start gap-3 rounded-[var(--radius-instrument)] border border-[var(--border)] px-3 py-2"
            >
              <span
                aria-hidden="true"
                className={`grid size-10 shrink-0 place-items-center rounded-full border-2 font-display text-sm font-bold ${
                  earnedAt
                    ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--bg)]"
                    : "border-dashed border-[var(--border)] text-inkmuted"
                }`}
              >
                {earnedAt ? "✓" : "·"}
              </span>
              <span>
                <span className="block font-medium">
                  {def.name.replace(/world-\d+/g, (id) => titleFor(id))}
                </span>
                <span className="block text-sm text-inkmuted">
                  {def.description.replace(/world-\d+/g, (id) => titleFor(id))}
                </span>
                <span className="block font-mono text-[0.75rem] uppercase tracking-[0.04em] text-inkmuted">
                  {earnedAt
                    ? `Stamped ${new Date(earnedAt).toLocaleDateString()}`
                    : "Not yet surveyed"}
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/* ------------------------------------------------------------------ */

export function MasteryGrades({
  progress,
  levels,
  worlds,
}: {
  progress: ProgressV1;
  levels: readonly Level[];
  worlds: readonly WorldInfo[];
}) {
  const rows = gradeRows(progress, levels);
  return (
    <section aria-labelledby="grades-title" className={sectionClass}>
      <h2 id="grades-title" className={h2Class}>
        Mastery grades
      </h2>
      <p className="mt-2 text-sm text-inkmuted">
        Grades read the quality of the artefact you filed — never attempts,
        never time. Replaying a waypoint can raise its grade; it never pays
        XP twice.
      </p>
      {worlds.map((world) => {
        const inWorld = rows.filter((r) => r.worldId === world.id);
        if (inWorld.length === 0) return null;
        return (
          <div key={world.id} className="mt-4">
            <h3 className="font-mono text-[0.75rem] font-bold uppercase tracking-[0.05em]">
              {world.territoryName ?? world.title}
            </h3>
            <ul className="mt-2 space-y-1.5">
              {inWorld.map((row) => (
                <li
                  key={row.levelId}
                  className="flex items-center gap-3 font-mono text-sm"
                >
                  <span
                    aria-label={
                      row.grade ? `Survey grade ${row.grade}` : "No grade yet"
                    }
                    className={`grid size-8 shrink-0 place-items-center rounded-full border-2 font-display text-sm font-bold ${
                      row.grade
                        ? "border-[var(--accent)] text-[var(--accent)]"
                        : "border-dashed border-[var(--border)] text-inkmuted"
                    }`}
                  >
                    {row.grade ?? "—"}
                  </span>
                  <span className="flex-1">
                    {row.title}
                    <span className="block text-[0.75rem] text-inkmuted">
                      {row.passed
                        ? `Best survey ${(row.bestScore01 * 100).toFixed(0)}%`
                        : "Not yet charted"}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </section>
  );
}

/* ------------------------------------------------------------------ */

export function LeitnerQueue({
  progress,
  today,
}: {
  progress: ProgressV1;
  today: string;
}) {
  const due = dueRows(progress, today);
  const upcoming = upcomingRows(progress, today);
  const tracked = Object.keys(progress.leitner).length;
  return (
    <section aria-labelledby="leitner-title" className={sectionClass}>
      <h2 id="leitner-title" className={h2Class}>
        Review queue — Leitner boxes
      </h2>
      <p className="mt-2 font-mono text-sm">
        {due.length} due now · {tracked} concepts tracked
      </p>
      {due.length > 0 ? (
        <ul className="mt-3 space-y-1.5">
          {due.map((row) => (
            <li key={row.tag}>
              <ViewTransitionLink
                to="/review"
                className="flex min-h-11 flex-wrap items-center gap-x-3 gap-y-1 rounded-[var(--radius-instrument)] border border-[var(--border)] px-3 py-2 font-mono text-sm"
              >
                <span className="flex-auto text-[var(--brand)] underline">{row.tag}</span>
                <span className="text-inkmuted">
                  Box {row.box} · due {row.dueOn}
                  {row.overdueBy > 0 ? ` · ${row.overdueBy} d overdue` : " · due today"}
                </span>
              </ViewTransitionLink>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-sm text-inkmuted">
          Nothing due. Due concepts resurface as retrieval openers at the
          start of later waypoints — a correct answer promotes the box and
          pays the 5 XP review bonus, once per concept per day.
        </p>
      )}
      {upcoming.length > 0 && (
        <p className="mt-3 font-mono text-[0.8rem] text-inkmuted">
          Next due: {upcoming[0].tag} (box {upcoming[0].box}) on {upcoming[0].dueOn}
          {upcoming.length > 1 ? ` · +${upcoming.length - 1} more scheduled` : ""}
        </p>
      )}
    </section>
  );
}

/* ------------------------------------------------------------------ */

export function SaveFileControls({
  progress,
  update,
}: {
  progress: ProgressV1;
  update: Update;
}) {
  const [message, setMessage] = useState<string | null>(null);
  const [confirmingReset, setConfirmingReset] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const doExport = () => {
    const text = exportProgress();
    downloadTextFile(EXPORT_FILENAME, text);
    // Stamp the save through the provider so "last exported" is durable
    // (the store's own stamp lives only in its in-memory copy).
    const nowIso = new Date().toISOString();
    update((p) => ({ ...p, lastExportAt: nowIso }));
    setMessage(
      "Progress file exported. Keep it somewhere safe — it is your save file, and importing it restores this exact chart.",
    );
  };

  const doImportFile = (file: File) => {
    void file
      .text()
      .then((text) => {
        const result = importProgress(text);
        setMessage(importReasonMessage(result));
        if (result.ok) update(() => result.progress);
      })
      .catch(() => {
        setMessage("That file could not be read at all. Nothing was changed.");
      });
  };

  const doReset = () => {
    resetProgress();
    update(() => loadProgress());
    setConfirmingReset(false);
    setMessage(
      "Progress reset. The previous save was written to the backup slot first — importing a progress file restores a chart at any time.",
    );
  };

  return (
    <div className="mt-4">
      <p className="font-mono text-sm text-inkmuted">
        Last exported:{" "}
        {progress.lastExportAt
          ? new Date(progress.lastExportAt).toLocaleString()
          : "never"}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={doExport}
          className="min-h-11 rounded-[var(--radius-card)] bg-[var(--brand)] px-4 text-sm font-semibold text-[var(--on-brand)]"
        >
          Export progress file
        </button>
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="min-h-11 rounded-[var(--radius-card)] border border-[var(--border)] px-4 text-sm"
        >
          Import progress file…
        </button>
        <input
          ref={fileRef}
          type="file"
          accept=".json,application/json"
          className="sr-only"
          aria-label="Choose a progress file to import"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) doImportFile(file);
          }}
        />
        {confirmingReset ? (
          <>
            <button
              type="button"
              onClick={doReset}
              className="min-h-11 rounded-[var(--radius-card)] border border-[var(--danger)] px-4 text-sm font-semibold text-[var(--danger)]"
            >
              Confirm reset — start a fresh chart
            </button>
            <button
              type="button"
              onClick={() => setConfirmingReset(false)}
              className="min-h-11 rounded-[var(--radius-card)] border border-[var(--border)] px-4 text-sm"
            >
              Keep my chart
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmingReset(true)}
            className="min-h-11 rounded-[var(--radius-card)] border border-[var(--border)] px-4 text-sm"
          >
            Reset progress…
          </button>
        )}
      </div>
      {message && (
        <p role="status" className="mt-3 text-sm">
          {message}
        </p>
      )}
      <p className="mt-2 text-sm text-inkmuted">
        Import replaces the current chart with the file's — the store backs
        up the current save before replacing it, and a file that fails any
        check changes nothing.
      </p>
    </div>
  );
}
