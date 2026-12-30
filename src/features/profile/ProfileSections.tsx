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

import { useRef, useState, type CSSProperties, type ReactNode } from "react";
import { TerritoryEmblem } from "../../components/atlas/emblems";
import { ViewTransitionLink } from "../../components/ViewTransitionLink";
import type { Level, WorldInfo } from "../../content/types";
import {
  bossBadgeId,
  nextRank,
  worldCompleteBadgeId,
  type QuestStructure,
} from "../../engine";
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
  territoryInProgress,
  upcomingRows,
  type BadgeRow,
} from "./profile-lib";

type Update = (fn: (p: ProgressV1) => ProgressV1) => void;

/** A ruled atlas section: heading and existing notes in the margin column. */
export function RecordSection({
  titleId,
  title,
  note,
  children,
}: {
  titleId: string;
  title: string;
  note?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={titleId} className="gq-section">
      <div>
        <h2 id={titleId} className="rec-h2">
          {title}
        </h2>
        {note}
      </div>
      <div className="rec-main">{children}</div>
    </section>
  );
}

/** Territory ink for both themes (see .rec-ink in records.css). */
const inkStyle = (order: number) =>
  ({
    "--mark-paper": `var(--accent-w${order})`,
    "--mark-night": `var(--scene-w${order})`,
  }) as CSSProperties;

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
    <RecordSection
      titleId="rank-title"
      title="Cartographer rank"
      note={
        <p className="rec-note">
          The final seal — Grand Cartographer of the Latent Atlas — is stamped
          only when every territory's Gatekeeper has fallen
          {allBosses ? ": yours has." : " — XP alone never confers it."}{" "}
          Spending XP on field notes never lowers a rank: ranks read lifetime
          XP only.
        </p>
      }
    >
      <ol className="rec-trav">
        {rows.map((row) => (
          <li
            key={row.name}
            data-state={row.state}
            aria-current={row.state === "current" ? "true" : undefined}
          >
            <span aria-hidden="true" className="rec-station">
              {row.state === "earned" ? "✓" : row.name[0]}
            </span>
            <strong>{row.name}</strong>
            <span className="rec-mono rec-state">
              {row.state === "current"
                ? "Your rank"
                : row.state === "earned"
                  ? "Earned"
                  : `${row.xpToGo} XP to go`}
            </span>
            <span className="rec-mono">from {row.minLifetimeXp} lifetime XP</span>
          </li>
        ))}
      </ol>
    </RecordSection>
  );
}

/* ------------------------------------------------------------------ */

export function ExpeditionLog({ progress }: { progress: ProgressV1 }) {
  const { streak } = progress;
  const next = nextRank(progress.lifetimeXp);
  const cells = [
    {
      term: "Lifetime XP",
      figure: String(progress.lifetimeXp),
      note: next
        ? `${next.minLifetimeXp - progress.lifetimeXp} XP to ${next.name}`
        : "top of the ladder",
    },
    { term: "Spendable XP", figure: String(progress.xp), note: "for field notes" },
    { term: "Longest streak", figure: `${streak.longest} d`, note: `current ${streak.current} d` },
    { term: "Weather days", figure: String(streak.freezesBanked), note: "banked, max 2" },
  ];
  return (
    <RecordSection
      titleId="log-title"
      title="Expedition log"
      note={
        <p className="rec-note">
          A weather day covers one missed day, automatically — earned with each
          Gatekeeper pass, banked to a maximum of 2, never sold.
          {streak.freezesUsed.length > 0
            ? ` Weather days so far covered: ${streak.freezesUsed.join(", ")}.`
            : " None spent yet."}{" "}
          A gap in the log costs nothing but the streak count — XP, seals and
          unlocks are never at risk.
        </p>
      }
    >
      <dl className="rec-ledger">
        {cells.map((cell) => (
          <div key={cell.term}>
            <dt className="gq-eyebrow !text-inkmuted">{cell.term}</dt>
            <dd>{cell.figure}</dd>
            <dd>{cell.note}</dd>
          </div>
        ))}
      </dl>
    </RecordSection>
  );
}

/* ------------------------------------------------------------------ */

const BOSS_RIM =
  "M32 2l8 5 10 1 3 10 7 8-3 9 1 10-9 5-5 9-10-1-8 4-9-5-10-1-3-10-7-8 3-9-1-10 9-5 5-9 10 1z";

/** A 76px stamp: notched rim for a Gatekeeper, round for a completion. */
function SealStamp({
  worldId,
  boss,
  earned,
}: {
  worldId: string;
  boss: boolean;
  earned: boolean;
}) {
  const rim = {
    strokeWidth: 1.4,
    strokeDasharray: earned ? undefined : "3 3",
  };
  return (
    <span aria-hidden="true" className="rec-stamp">
      <svg viewBox="0 0 64 64" width="76" height="76" fill="none" stroke="currentColor">
        {boss ? <path d={BOSS_RIM} {...rim} /> : <circle cx="32" cy="31" r="28" {...rim} />}
        <circle
          cx="32"
          cy="31"
          r="21"
          strokeWidth="1"
          strokeDasharray={earned ? undefined : "2 3"}
          fill={earned ? "currentColor" : "none"}
        />
      </svg>
      <TerritoryEmblem worldId={worldId} size={30} />
    </span>
  );
}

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
  const named = (text: string) => text.replace(/world-\d+/g, (id) => titleFor(id));
  const stateText = ({ earnedAt }: BadgeRow) =>
    earnedAt
      ? `Stamped ${new Date(earnedAt).toLocaleDateString()}`
      : "Not yet surveyed";
  const byId = new Map(rows.map((row) => [row.def.id, row]));
  const territories = structure.map(({ worldId }) => ({
    worldId,
    seals: [
      { row: byId.get(bossBadgeId(worldId)), boss: true, kind: "Boss Down" },
      { row: byId.get(worldCompleteBadgeId(worldId)), boss: false, kind: "Complete" },
    ],
  }));
  const paired = new Set(
    territories.flatMap((t) => t.seals.map((seal) => seal.row?.def.id)),
  );
  return (
    <RecordSection titleId="seals-title" title="Survey seals">
      {rows.length === 0 ? (
        <p className="rec-note">Seals are stamped as territories are charted.</p>
      ) : (
        <>
          <ul className="rec-plots">
            {territories.map(({ worldId, seals }) => (
              <li
                key={worldId}
                className="rec-plot rec-ink"
                style={inkStyle(worlds.find((w) => w.id === worldId)?.order ?? 1)}
              >
                <h3>{titleFor(worldId)}</h3>
                <div className="rec-pair">
                  {seals.map(({ row, boss, kind }) =>
                    row ? (
                      <div
                        key={kind}
                        className="rec-seal"
                        data-earned={row.earnedAt !== null}
                        role="img"
                        aria-label={`${named(row.def.name)}, ${stateText(row)}. ${named(row.def.description)}`}
                      >
                        <SealStamp worldId={worldId} boss={boss} earned={row.earnedAt !== null} />
                        <span className="rec-seal__kind">{kind}</span>
                        <span className="rec-mono">{stateText(row)}</span>
                      </div>
                    ) : null,
                  )}
                </div>
              </li>
            ))}
          </ul>
          <ul className="rec-specials">
            {rows
              .filter((row) => !paired.has(row.def.id))
              .map((row) => (
                <li key={row.def.id} className="rec-special" data-earned={row.earnedAt !== null}>
                  <span aria-hidden="true" className="rec-stamp">
                    <svg viewBox="0 0 32 32" fill="none" stroke="currentColor">
                      <path
                        d="M16 2l14 14-14 14L2 16z"
                        strokeWidth="1.4"
                        strokeDasharray={row.earnedAt ? undefined : "2 3"}
                        fill={row.earnedAt ? "currentColor" : "none"}
                      />
                    </svg>
                    {row.earnedAt ? <span>✓</span> : null}
                  </span>
                  <div>
                    <strong>{named(row.def.name)}</strong>
                    <p>{named(row.def.description)}</p>
                    <p className="rec-mono">{stateText(row)}</p>
                  </div>
                </li>
              ))}
          </ul>
        </>
      )}
    </RecordSection>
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
  const openWorld = territoryInProgress(rows, progress.bossesPassed);
  return (
    <RecordSection
      titleId="grades-title"
      title="Mastery grades"
      note={
        <p className="rec-note">
          Grades read the quality of the artefact you filed — never attempts,
          never time. Replaying a waypoint can raise its grade; it never pays
          XP twice.
        </p>
      }
    >
      <div className="rec-grades">
        {worlds.map((world) => {
          const inWorld = rows.filter((r) => r.worldId === world.id);
          if (inWorld.length === 0) return null;
          const charted = inWorld.filter((r) => r.passed).length;
          return (
            <details
              key={world.id}
              open={world.id === openWorld}
              className="rec-ink"
              style={inkStyle(world.order)}
            >
              <summary>
                <TerritoryEmblem worldId={world.id} size={28} />
                <h3>{world.territoryName ?? world.title}</h3>
                <span aria-hidden="true" className="rec-pips">
                  {inWorld.map((row) => (
                    <i key={row.levelId} data-on={row.passed ? "" : undefined} />
                  ))}
                </span>
                <span className="rec-mono">
                  {charted} of {inWorld.length} charted
                </span>
                <span aria-hidden="true" className="rec-chev" />
              </summary>
              <ul className="rec-wps">
                {inWorld.map((row) => (
                  <li key={row.levelId}>
                    <span
                      role="img"
                      aria-label={
                        row.grade ? `Survey grade ${row.grade}` : "No grade yet"
                      }
                      className="rec-grade"
                      data-graded={row.grade ? "" : undefined}
                    >
                      {row.grade ?? "—"}
                    </span>
                    <span>
                      {row.title}
                      <span className="rec-mono">
                        {row.passed
                          ? `Best survey ${(row.bestScore01 * 100).toFixed(0)}%`
                          : "Not yet charted"}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            </details>
          );
        })}
      </div>
    </RecordSection>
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
    <RecordSection titleId="leitner-title" title="Review queue — Leitner boxes">
      <p className="font-mono text-sm">
        {due.length} due now · {tracked} concepts tracked
      </p>
      {due.length > 0 ? (
        <ul className="rec-due">
          {due.map((row) => (
            <li key={row.tag}>
              <ViewTransitionLink to="/review">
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
        <p className="rec-note rec-prose">
          Nothing due. Due concepts resurface as retrieval openers at the
          start of later waypoints — a correct answer promotes the box and
          pays the 5 XP review bonus, once per concept per day.
        </p>
      )}
      {upcoming.length > 0 && (
        <p className="rec-mono mt-3">
          Next due: {upcoming[0].tag} (box {upcoming[0].box}) on {upcoming[0].dueOn}
          {upcoming.length > 1 ? ` · +${upcoming.length - 1} more scheduled` : ""}
        </p>
      )}
    </RecordSection>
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
    <>
      <div className="rec-row">
        <span className="rec-row__label">Progress file</span>
        <div>
          <div className="rec-btns">
            <button type="button" onClick={doExport} className="rec-btn rec-btn--primary">
              Export progress file
            </button>
            <button type="button" onClick={() => fileRef.current?.click()} className="rec-btn">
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
          </div>
          <p className="rec-mono mt-2">
            Last exported:{" "}
            {progress.lastExportAt
              ? new Date(progress.lastExportAt).toLocaleString()
              : "never"}
          </p>
          <p className="rec-note">
            Import replaces the current chart with the file's — the store backs
            up the current save before replacing it, and a file that fails any
            check changes nothing.
          </p>
        </div>
      </div>
      <div className="rec-row">
        <span className="rec-row__label">Start over</span>
        <div className="rec-btns">
          {confirmingReset ? (
            <>
              <button type="button" onClick={doReset} className="rec-btn rec-btn--confirm">
                Confirm reset — start a fresh chart
              </button>
              <button type="button" onClick={() => setConfirmingReset(false)} className="rec-btn">
                Keep my chart
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmingReset(true)}
              className="rec-btn rec-btn--danger"
            >
              Reset progress…
            </button>
          )}
        </div>
      </div>
      {message && (
        <p role="status" className="mt-3 text-sm">
          {message}
        </p>
      )}
    </>
  );
}
