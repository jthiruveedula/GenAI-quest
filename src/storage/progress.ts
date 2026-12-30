/**
 * Storage module — GenAI Quest M1-T2.
 *
 * Source of truth: docs/architecture.md §6. This is the ONLY file in the
 * codebase allowed to touch `localStorage` (enforced by ESLint
 * `no-restricted-globals` in eslint.config.* and a CI grep check).
 * Everything else — engine, features, labs — goes through this typed API.
 *
 * Failure posture (§6.3): storage unavailable (private mode, quota,
 * eviction mid-session) never throws and never blocks a level. The store
 * keeps an in-memory copy and reports failures as `SaveResult` values.
 *
 * Testability: `createProgressStore(deps)` accepts an injected
 * Storage-like backend, clock, scheduler and persistence facade, so unit
 * tests are fully deterministic. The module-level functions at the
 * bottom delegate to a default store backed by the real `localStorage`.
 *
 * §6.3 debounce note: the architecture describes `saveProgress` as
 * "debounced 250 ms" AND as returning a truthful `SaveResult`. Those two
 * cannot both hold for one synchronous call, so this module splits them:
 * `saveProgress` writes immediately and reports the real outcome, while
 * `scheduleSaveProgress` provides the 250 ms trailing debounce for
 * high-frequency callers. (Flagged in the M1-T2 report.)
 */

import { applyActivityToStreak } from "../engine/streak";
import type { ActivityKind } from "../engine/streak";

/* ------------------------------------------------------------------ */
/* Types (§6.2)                                                        */
/* ------------------------------------------------------------------ */

export type LevelId = string;
export type WorldId = string;
export type BadgeId = string;
export type ConceptTag = string;

/**
 * The learner's committed Predict-Then-Play call for a level (v1.0.1):
 * the answer they locked in at the lab's prediction gate and whether
 * it landed. Recorded so a charted level can present its completed
 * state on a return visit instead of a silent reset (live-validation
 * defect 4). Predictions pay no XP and never gate anything — this is
 * purely the calibration record the gate's own copy promises.
 */
export interface PredictionRecord {
  /** Multiple-choice index, or the numeric value for numeric gates. */
  answer: number;
  passed: boolean;
}

export interface LevelState {
  status: "locked" | "available" | "in-progress" | "completed";
  labCompleted: boolean;
  challengePassed: boolean;
  bestScore01: number;
  /**
   * The committed prediction, once the learner makes one (v1.0.1,
   * added within v1 like extrasBanked: older saves are filled with
   * `null` by `normalizeProgress` per §6.4 — filled, not migrated,
   * so no version bump).
   */
  prediction?: PredictionRecord | null;
  /**
   * True once ANY graded attempt on this level banked false selections
   * (set-match extras — panel R2 Finding 1). Sticky: once banked it is
   * never cleared, because the boss mastery note defines S as "all
   * faults found with no false selections banked ACROSS ATTEMPTS".
   * Added within v1 by the R2 fix wave: older saves are filled with
   * `false` by `normalizeProgress` (§6.4 — added fields are filled,
   * not migrated), so no version bump.
   */
  extrasBanked: boolean;
  attempts: number;
  completedAt: string | null;
  contentVersion: number;
}

export interface StreakState {
  /** Local calendar date YYYY-MM-DD (learner's timezone, not UTC). */
  lastActivityDate: string;
  current: number;
  longest: number;
  /** Earned freezes banked, max 2 (§7.3). Never sold. */
  freezesBanked: number;
  /** Local dates a freeze auto-covered. */
  freezesUsed: string[];
}

export interface PlacementState {
  takenAt: string;
  recommendedWorld: WorldId;
  skippedViaBoss: WorldId[];
}

/**
 * One concept's Leitner state (§7.8, pulled forward into M1 by panel
 * item M1-6). `lastReviewedOn` / `lastBonusOn` are local YYYY-MM-DD
 * dates (or null): the review bonus is once per concept per day, so
 * the engine needs to know when it last paid out. Saves written before
 * these fields existed are filled with nulls by `normalizeProgress`
 * (§6.4 — added fields are filled, not migrated).
 */
export interface LeitnerEntry {
  box: 1 | 2 | 3 | 4 | 5;
  /** Local date YYYY-MM-DD the concept becomes due. */
  dueOn: string;
  lastReviewedOn: string | null;
  lastBonusOn: string | null;
}

/**
 * Survey Kit state — RESERVED for FULL-4 (panel synthesis §4): the
 * pre-boss instrument loadout lands in M2, but the field ships in the
 * v1 shape NOW so M2 needs no migration. Unused in M1: nothing reads
 * or writes it beyond normalisation. Instruments are bought with
 * spendable XP in M2 (pick 2 of 5 per boss); `equippedByWorld` maps a
 * world to the instrument ids chosen for its boss.
 */
export interface SurveyKitState {
  ownedInstrumentIds: string[];
  equippedByWorld: Record<WorldId, string[]>;
}

export function createEmptySurveyKit(): SurveyKitState {
  return { ownedInstrumentIds: [], equippedByWorld: {} };
}

export interface ProgressV1 {
  version: 1;
  createdAt: string;
  updatedAt: string;
  /** Spendable XP — hints deduct from this. */
  xp: number;
  /** Never decreases; rank derives from this only (§7.1). */
  lifetimeXp: number;
  levels: Record<LevelId, LevelState>;
  /** Unlock source of truth (§7.2). */
  bossesPassed: WorldId[];
  placement: PlacementState | null;
  streak: StreakState;
  /** badgeId → earnedAt ISO. */
  badges: Record<BadgeId, string>;
  /** levelId → hint tiers purchased, in order (persisted: never re-charge). */
  hintsUsed: Record<LevelId, number[]>;
  leitner: Record<ConceptTag, LeitnerEntry>;
  /** Reserved for FULL-4 Survey Kit (M2) — see SurveyKitState. */
  surveyKit: SurveyKitState;
  settings: {
    theme: "light" | "dark" | "system";
    reducedMotion: boolean | null;
    realModelOptIn: boolean;
    /**
     * Sound opt-in (panel R2, Sound & Motion Finding 5): "off" by
     * default, forever — the three synthesised material sounds fire
     * only for learners who turn this on. Added within v1 by the R2
     * shell wave: older saves are filled with "off" by
     * `normalizeProgress` (§6.4 — added fields are filled, not
     * migrated), so no version bump.
     */
    sound: "off" | "on";
  };
  modelCache: {
    embedding: "none" | "cached";
    sizeBytes: number | null;
    cachedAt: string | null;
  };
  lastExportAt: string | null;
}

export type SaveResult =
  | { ok: true }
  | { ok: false; reason: "quota" | "unavailable" };

export type ImportResult =
  | { ok: true; progress: ProgressV1 }
  | {
      ok: false;
      reason:
        | "invalid-json"
        | "wrong-app"
        | "wrong-kind"
        | "invalid-data"
        | "unsupported-version"
        | "quota"
        | "unavailable";
    };

export type { ActivityKind };

// ---- Save-failure events + cross-tab sync (module-level, UI-agnostic) ----

type SaveFailureListener = (reason: "quota" | "unavailable") => void;
const saveFailureListeners = new Set<SaveFailureListener>();

/** Subscribe to failed writes (quota / private mode). Returns unsubscribe. */
export function onSaveFailure(listener: SaveFailureListener): () => void {
  saveFailureListeners.add(listener);
  return () => {
    saveFailureListeners.delete(listener);
  };
}

function emitSaveFailure(reason: "quota" | "unavailable"): void {
  for (const l of [...saveFailureListeners]) l(reason);
}

interface StorageEventTargetLike {
  addEventListener(type: "storage", fn: (e: { key: string | null }) => void): void;
  removeEventListener(type: "storage", fn: (e: { key: string | null }) => void): void;
}

/**
 * Cross-tab sync: another tab wrote the main save (or cleared storage,
 * key === null). `onExternalChange` should reload progress.
 */
export function subscribeToExternalChanges(
  target: StorageEventTargetLike,
  onExternalChange: () => void,
): () => void {
  const handler = (e: { key: string | null }) => {
    if (e.key === null || e.key === MAIN_KEY) onExternalChange();
  };
  target.addEventListener("storage", handler);
  return () => target.removeEventListener("storage", handler);
}

/* ------------------------------------------------------------------ */
/* Keys (§6.1)                                                         */
/* ------------------------------------------------------------------ */

export const CURRENT_VERSION = 1;
export const MAIN_KEY = "genai-quest.progress.v1";
export const BACKUP_KEY = "genai-quest.progress.backup";
export const KEY_PREFIX = "genai-quest.progress.";
const VERSION_KEY_RE = /^genai-quest\.progress\.v(\d+)$/;

export function corruptKey(atIso: string): string {
  return `${KEY_PREFIX}corrupt.${atIso}`;
}

/* ------------------------------------------------------------------ */
/* Injectable dependencies                                             */
/* ------------------------------------------------------------------ */

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
  key(index: number): string | null;
  readonly length: number;
}

export interface PersistenceLike {
  persisted(): Promise<boolean>;
  persist(): Promise<boolean>;
}

export interface ProgressStoreDeps {
  /** Pass `null` to force the unavailable/in-memory path. */
  storage?: StorageLike | null;
  now?: () => Date;
  scheduleTimeout?: (fn: () => void, ms: number) => unknown;
  cancelTimeout?: (handle: unknown) => void;
  persistence?: PersistenceLike | null;
}

function defaultStorage(): StorageLike | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null; // accessing localStorage itself can throw (privacy modes)
  }
}

function defaultPersistence(): PersistenceLike | null {
  try {
    const s = globalThis.navigator?.storage;
    if (s && typeof s.persisted === "function" && typeof s.persist === "function") {
      return {
        persisted: () => s.persisted(),
        persist: () => s.persist(),
      };
    }
  } catch {
    /* fall through */
  }
  return null;
}

/* ------------------------------------------------------------------ */
/* Fresh save + defaults (§6.4: added fields are filled, not migrated) */
/* ------------------------------------------------------------------ */

export function createFreshProgress(now: Date): ProgressV1 {
  const iso = now.toISOString();
  return {
    version: 1,
    createdAt: iso,
    updatedAt: iso,
    xp: 0,
    lifetimeXp: 0,
    levels: {},
    bossesPassed: [],
    placement: null,
    streak: { lastActivityDate: "", current: 0, longest: 0, freezesBanked: 0, freezesUsed: [] },
    badges: {},
    hintsUsed: {},
    leitner: {},
    surveyKit: createEmptySurveyKit(),
    settings: { theme: "system", reducedMotion: null, realModelOptIn: false, sound: "off" },
    modelCache: { embedding: "none", sizeBytes: null, cachedAt: null },
    lastExportAt: null,
  };
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function isFiniteNonNegative(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v) && v >= 0;
}

/* ------------------------------------------------------------------ */
/* Domain bounds — import-boundary hardening                           */
/*                                                                     */
/* Security review L-01/L-02/L-03 + code review M-4. A save file is    */
/* untrusted input (a learner can be handed one to import), so the     */
/* normaliser — the one choke point load, import and migration all     */
/* pass through — enforces the game's real domain:                     */
/*  - collections are capped at counts the game can actually produce   */
/*    (checked on the RAW entry count, before any per-entry walk, so   */
/*    a million-entry file is rejected in O(1)-ish time);              */
/*  - record keys are allowlisted per record, so attacker keys can     */
/*    never become own properties — and records are accumulated in     */
/*    null-prototype objects and converted once at the end, so even    */
/*    a key that slipped the allowlist could not invoke the            */
/*    `__proto__` setter (L-02: plain assignment into `{}` replaced    */
/*    the record's prototype / silently dropped the entry);            */
/*  - numbers are clamped/floored to their domain (bestScore01 to      */
/*    [0, 1]; XP and counters to safe integer maxima), so an extreme   */
/*    import can no longer overflow into Infinity on the next award    */
/*    and corrupt the save via JSON.stringify(Infinity) → null (L-03); */
/*  - date/timestamp strings must match their shapes, and every        */
/*    string field in ProgressV1 is one of those or an allowlisted     */
/*    id, so all strings are bounded by construction.                  */
/* Entries whose keys fail a record's allowlist are dropped (they can  */
/* never be legitimate game data); that drop IS the repair, and the    */
/* legitimate sibling entries are preserved — see the L-02 regression  */
/* tests. Values with wrong types keep each block's existing           */
/* repair/reject semantics.                                            */
/* ------------------------------------------------------------------ */

/** Import rejects payloads longer than this before parsing (L-01). */
export const MAX_IMPORT_CHARS = 1_048_576; // 1 MiB of text
/** XP ceiling: generous vs the game's real supply (~5k), far below 2^53. */
export const MAX_XP = 10_000_000;

const MAX_LEVEL_STATES = 54; // 6 worlds × (8 levels + 1 boss) — every unit that exists
const MAX_BOSSES_PASSED = 6;
const MAX_BADGES = 64; // the catalogue is 15 today; headroom, still bounded
const MAX_HINT_LEVELS = MAX_LEVEL_STATES;
const MAX_HINT_TIERS = 8; // real hint tables: 3 tiers (levels) / 4 (boss)
const MAX_LEITNER_ENTRIES = 512; // ~150 concept tags exist across all content
const MAX_FREEZES_USED = 1024;
const MAX_STREAK_DAYS = 100_000;
const MAX_ATTEMPTS = 1_000_000;
const MAX_CONTENT_VERSION = 100_000;
const MAX_INSTRUMENTS = 32; // the Survey Kit has 5 instruments (FULL-4)
const MAX_EQUIPPED_PER_WORLD = 8;
const MAX_MODEL_CACHE_BYTES = 1_099_511_627_776; // 1 TiB — a bound, not a target

const LEVEL_ID_RE = /^w[1-6]-(?:l[1-8]|boss)$/;
const WORLD_ID_RE = /^world-0[1-6]$/;
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const LOCAL_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const ISO_TIMESTAMP_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})$/;

/** Keys that must never be written into a record built from parsed JSON. */
function isDangerousKey(key: string): boolean {
  return key === "__proto__" || key === "constructor" || key === "prototype";
}

function isLevelIdKey(key: string): boolean {
  return !isDangerousKey(key) && LEVEL_ID_RE.test(key);
}

function isWorldIdKey(key: string): boolean {
  return !isDangerousKey(key) && WORLD_ID_RE.test(key);
}

/** Badge ids, concept tags, instrument ids: bounded kebab-case slugs. */
export function isSlugKey(key: string): boolean {
  return !isDangerousKey(key) && key.length <= 64 && SLUG_RE.test(key);
}

function isLocalDateString(v: unknown): v is string {
  return typeof v === "string" && LOCAL_DATE_RE.test(v);
}

function isIsoTimestampString(v: unknown): v is string {
  return typeof v === "string" && ISO_TIMESTAMP_RE.test(v);
}

/** Floor + clamp a finite non-negative count to its domain maximum. */
function clampCount(v: number, max: number): number {
  return Math.min(max, Math.floor(v));
}

function defaultLevelState(): LevelState {
  return {
    status: "locked",
    labCompleted: false,
    challengePassed: false,
    bestScore01: 0,
    extrasBanked: false,
    attempts: 0,
    completedAt: null,
    contentVersion: 0,
    prediction: null,
  };
}

/** Repair-or-null for the v1.0.1 prediction record (see LevelState). */
function normalizePredictionRecord(raw: unknown): PredictionRecord | null {
  if (!isRecord(raw)) return null;
  if (typeof raw.passed !== "boolean") return null;
  if (typeof raw.answer !== "number" || !Number.isFinite(raw.answer)) return null;
  // Answers are an option index or a learner-typed number: bound the
  // magnitude so a crafted save cannot carry an absurd display value.
  const answer = Math.max(-1_000_000_000, Math.min(1_000_000_000, raw.answer as number));
  return { answer, passed: raw.passed };
}

function normalizeLevelState(raw: unknown): LevelState | null {
  if (!isRecord(raw)) return null;
  const base = defaultLevelState();
  const status = raw.status;
  if (
    status !== undefined &&
    status !== "locked" &&
    status !== "available" &&
    status !== "in-progress" &&
    status !== "completed"
  ) {
    return null;
  }
  return {
    status: status ?? base.status,
    labCompleted: typeof raw.labCompleted === "boolean" ? raw.labCompleted : base.labCompleted,
    challengePassed:
      typeof raw.challengePassed === "boolean" ? raw.challengePassed : base.challengePassed,
    // bestScore01 is a [0, 1] score by contract (code review M-4 /
    // security L-03): a finite value above 1 is clamped, not carried —
    // the completion Chart renders it directly as boss recall.
    bestScore01: isFiniteNonNegative(raw.bestScore01)
      ? Math.min(1, raw.bestScore01)
      : base.bestScore01,
    // extrasBanked was added within v1 (R2 fix wave): a missing or
    // non-boolean value means "none banked" — filled, not migrated (§6.4).
    extrasBanked: typeof raw.extrasBanked === "boolean" ? raw.extrasBanked : base.extrasBanked,
    // prediction was added within v1 (v1.0.1): a missing or malformed
    // value means "no call committed" — filled with null, not
    // migrated (§6.4). A present record is kept only when it is
    // exactly {finite-number answer, boolean passed}; anything else
    // is repaired to null (the record is a display artefact, never
    // worth rejecting a whole save over).
    prediction: normalizePredictionRecord(raw.prediction),
    attempts:
      isFiniteNonNegative(raw.attempts) && Number.isInteger(raw.attempts)
        ? Math.min(MAX_ATTEMPTS, raw.attempts)
        : base.attempts,
    completedAt: isIsoTimestampString(raw.completedAt) ? raw.completedAt : null,
    contentVersion:
      isFiniteNonNegative(raw.contentVersion) && Number.isInteger(raw.contentVersion)
        ? Math.min(MAX_CONTENT_VERSION, raw.contentVersion)
        : base.contentVersion,
  };
}

/**
 * Validate + repair a candidate save. Missing fields are filled with
 * defaults (§6.4 — that is not a migration); structurally wrong core
 * fields (non-numeric XP, non-object collections) make the save invalid
 * and return null so the caller can fall back to the backup / fresh.
 */
export function normalizeProgress(raw: unknown, now: Date): ProgressV1 | null {
  if (!isRecord(raw) || raw.version !== CURRENT_VERSION) return null;
  if (!isFiniteNonNegative(raw.xp) || !isFiniteNonNegative(raw.lifetimeXp)) return null;

  const fresh = createFreshProgress(now);
  // XP is a count: floored, and clamped to MAX_XP so an imported value
  // near Number.MAX_VALUE cannot overflow to Infinity on the next
  // award and corrupt the save on serialise (security L-03).
  const out: ProgressV1 = {
    ...fresh,
    xp: clampCount(raw.xp, MAX_XP),
    lifetimeXp: clampCount(raw.lifetimeXp, MAX_XP),
  };
  if (isIsoTimestampString(raw.createdAt)) out.createdAt = raw.createdAt;
  if (isIsoTimestampString(raw.updatedAt)) out.updatedAt = raw.updatedAt;

  if (raw.levels !== undefined) {
    if (!isRecord(raw.levels)) return null;
    const entries = Object.entries(raw.levels);
    if (entries.length > MAX_LEVEL_STATES) return null;
    // Null-prototype accumulation + key allowlist (L-02): an attacker
    // key can neither mutate this record's prototype nor be carried
    // into the save; non-level keys are dropped as the repair.
    const levels: Record<LevelId, LevelState> = Object.create(null) as Record<
      LevelId,
      LevelState
    >;
    for (const [id, st] of entries) {
      if (!isLevelIdKey(id)) continue;
      const norm = normalizeLevelState(st);
      if (norm === null) return null;
      levels[id] = norm;
    }
    out.levels = { ...levels };
  }

  if (raw.bossesPassed !== undefined) {
    if (!Array.isArray(raw.bossesPassed) || !raw.bossesPassed.every((w) => typeof w === "string")) {
      return null;
    }
    if (raw.bossesPassed.length > MAX_BOSSES_PASSED) return null;
    // Only real world ids are carried; junk strings are dropped.
    out.bossesPassed = [...new Set((raw.bossesPassed as string[]).filter(isWorldIdKey))];
  }

  if (raw.placement !== undefined && raw.placement !== null) {
    const p = raw.placement;
    if (
      !isRecord(p) ||
      !isIsoTimestampString(p.takenAt) ||
      !(typeof p.recommendedWorld === "string" && isWorldIdKey(p.recommendedWorld)) ||
      !Array.isArray(p.skippedViaBoss) ||
      !p.skippedViaBoss.every((w) => typeof w === "string") ||
      p.skippedViaBoss.length > MAX_BOSSES_PASSED
    ) {
      return null;
    }
    out.placement = {
      takenAt: p.takenAt,
      recommendedWorld: p.recommendedWorld as WorldId,
      skippedViaBoss: [...new Set((p.skippedViaBoss as string[]).filter(isWorldIdKey))],
    };
  }

  if (raw.streak !== undefined) {
    const s = raw.streak;
    if (!isRecord(s)) return null;
    if (
      !isFiniteNonNegative(s.current) ||
      !isFiniteNonNegative(s.longest) ||
      !isFiniteNonNegative(s.freezesBanked)
    ) {
      return null;
    }
    if (Array.isArray(s.freezesUsed) && s.freezesUsed.length > MAX_FREEZES_USED) return null;
    out.streak = {
      // Dates are local YYYY-MM-DD strings; anything else is repaired
      // to "no activity" / dropped (security L-03).
      lastActivityDate: isLocalDateString(s.lastActivityDate) ? s.lastActivityDate : "",
      // Streak counters are whole days (code review M-4): floored + capped.
      current: clampCount(s.current, MAX_STREAK_DAYS),
      longest: clampCount(s.longest, MAX_STREAK_DAYS),
      freezesBanked: Math.min(2, Math.floor(s.freezesBanked)),
      freezesUsed: Array.isArray(s.freezesUsed)
        ? s.freezesUsed.filter((d): d is string => isLocalDateString(d))
        : [],
    };
  }

  if (raw.badges !== undefined) {
    if (!isRecord(raw.badges)) return null;
    const entries = Object.entries(raw.badges);
    if (entries.length > MAX_BADGES) return null;
    // Null-prototype accumulation + slug allowlist (L-02), as for levels.
    const badges: Record<BadgeId, string> = Object.create(null) as Record<BadgeId, string>;
    for (const [id, at] of entries) {
      if (!isSlugKey(id)) continue;
      if (!isIsoTimestampString(at)) return null;
      badges[id] = at;
    }
    out.badges = { ...badges };
  }

  if (raw.hintsUsed !== undefined) {
    if (!isRecord(raw.hintsUsed)) return null;
    const entries = Object.entries(raw.hintsUsed);
    if (entries.length > MAX_HINT_LEVELS) return null;
    const hints: Record<LevelId, number[]> = Object.create(null) as Record<LevelId, number[]>;
    for (const [id, tiers] of entries) {
      if (!isLevelIdKey(id)) continue;
      if (
        !Array.isArray(tiers) ||
        tiers.length > MAX_HINT_TIERS ||
        !tiers.every((t) => Number.isInteger(t) && (t as number) > 0 && (t as number) <= MAX_HINT_TIERS)
      ) {
        return null;
      }
      hints[id] = [...(tiers as number[])];
    }
    out.hintsUsed = { ...hints };
  }

  if (raw.leitner !== undefined) {
    if (!isRecord(raw.leitner)) return null;
    const entries = Object.entries(raw.leitner);
    if (entries.length > MAX_LEITNER_ENTRIES) return null;
    // Null-prototype accumulation + slug allowlist (L-02), as for levels.
    const leitner: ProgressV1["leitner"] = Object.create(null) as ProgressV1["leitner"];
    for (const [tag, entry] of entries) {
      if (!isSlugKey(tag)) continue;
      if (
        !isRecord(entry) ||
        ![1, 2, 3, 4, 5].includes(entry.box as number) ||
        !isLocalDateString(entry.dueOn)
      ) {
        return null;
      }
      // lastReviewedOn / lastBonusOn were added within v1 (M1-6):
      // missing means "never" — filled, not migrated (§6.4). A present
      // value must be null or a local-date string; anything else is
      // structurally wrong.
      if (
        (entry.lastReviewedOn !== undefined &&
          entry.lastReviewedOn !== null &&
          !isLocalDateString(entry.lastReviewedOn)) ||
        (entry.lastBonusOn !== undefined &&
          entry.lastBonusOn !== null &&
          !isLocalDateString(entry.lastBonusOn))
      ) {
        return null;
      }
      leitner[tag] = {
        box: entry.box as 1 | 2 | 3 | 4 | 5,
        dueOn: entry.dueOn,
        lastReviewedOn: typeof entry.lastReviewedOn === "string" ? entry.lastReviewedOn : null,
        lastBonusOn: typeof entry.lastBonusOn === "string" ? entry.lastBonusOn : null,
      };
    }
    out.leitner = { ...leitner };
  }

  if (raw.surveyKit !== undefined) {
    if (!isRecord(raw.surveyKit)) return null;
    const kit = raw.surveyKit;
    if (
      !Array.isArray(kit.ownedInstrumentIds) ||
      !kit.ownedInstrumentIds.every((id) => typeof id === "string") ||
      !isRecord(kit.equippedByWorld) ||
      !Object.values(kit.equippedByWorld).every(
        (ids) => Array.isArray(ids) && ids.every((id) => typeof id === "string"),
      )
    ) {
      return null;
    }
    if (
      kit.ownedInstrumentIds.length > MAX_INSTRUMENTS ||
      !(kit.ownedInstrumentIds as unknown[]).every((id) => isSlugKey(id as string)) ||
      Object.keys(kit.equippedByWorld).length > MAX_BOSSES_PASSED
    ) {
      return null;
    }
    // Null-prototype accumulation + world-id allowlist (L-02), as for levels.
    const equippedByWorld: Record<WorldId, string[]> = Object.create(null) as Record<
      WorldId,
      string[]
    >;
    for (const [worldId, ids] of Object.entries(kit.equippedByWorld)) {
      if (!isWorldIdKey(worldId)) continue;
      const list = ids as string[];
      if (list.length > MAX_EQUIPPED_PER_WORLD || !list.every((id) => isSlugKey(id))) {
        return null;
      }
      equippedByWorld[worldId] = [...list];
    }
    out.surveyKit = {
      ownedInstrumentIds: [...new Set(kit.ownedInstrumentIds as string[])],
      equippedByWorld: { ...equippedByWorld },
    };
  }

  if (raw.settings !== undefined) {
    if (!isRecord(raw.settings)) return null;
    const st = raw.settings;
    out.settings = {
      theme: st.theme === "light" || st.theme === "dark" || st.theme === "system" ? st.theme : "system",
      reducedMotion: typeof st.reducedMotion === "boolean" ? st.reducedMotion : null,
      realModelOptIn: typeof st.realModelOptIn === "boolean" ? st.realModelOptIn : false,
      // sound was added within v1 (R2 shell wave): anything but the
      // explicit opt-in "on" means "off" — filled, not migrated (§6.4).
      sound: st.sound === "on" ? "on" : "off",
    };
  }

  if (raw.modelCache !== undefined) {
    if (!isRecord(raw.modelCache)) return null;
    const mc = raw.modelCache;
    out.modelCache = {
      embedding: mc.embedding === "cached" ? "cached" : "none",
      sizeBytes: isFiniteNonNegative(mc.sizeBytes)
        ? clampCount(mc.sizeBytes, MAX_MODEL_CACHE_BYTES)
        : null,
      cachedAt: isIsoTimestampString(mc.cachedAt) ? mc.cachedAt : null,
    };
  }

  out.lastExportAt = isIsoTimestampString(raw.lastExportAt) ? raw.lastExportAt : null;
  return out;
}

/* ------------------------------------------------------------------ */
/* Migrations (§6.4)                                                   */
/* ------------------------------------------------------------------ */

/** Placeholder for timestamps a legacy save never recorded. */
export const UNKNOWN_TIME = "1970-01-01T00:00:00.000Z";

/**
 * Migration registry, keyed by FROM-version. Each migration is a pure
 * function (old) => new. v0 never shipped publicly — it is the
 * pre-release dev shape kept so the chain, fixtures and fallback path
 * are real and tested before v2 ever exists:
 *   v0 = { version:0, xp, completedLevels: LevelId[], bossesPassed,
 *          lastActivityDate, streak, badges: BadgeId[] }
 */
export const migrations: Record<number, (old: unknown) => unknown> = {
  0: (old) => {
    const o = isRecord(old) ? old : {};
    const xp = isFiniteNonNegative(o.xp) ? o.xp : 0;
    // Migration output is rebuilt by normalizeProgress afterwards, but
    // the same key allowlists apply here (L-02): a legacy id that is
    // not a real level/badge id — "__proto__" included — never becomes
    // a record key. Null-prototype accumulation, converted at return.
    const levels: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
    if (Array.isArray(o.completedLevels)) {
      for (const id of o.completedLevels) {
        if (typeof id === "string" && isLevelIdKey(id)) {
          levels[id] = {
            status: "completed",
            labCompleted: true,
            challengePassed: true,
            bestScore01: 1,
            extrasBanked: false,
            attempts: 1,
            completedAt: null,
            contentVersion: 0,
          };
        }
      }
    }
    const badges: Record<string, string> = Object.create(null) as Record<string, string>;
    if (Array.isArray(o.badges)) {
      for (const id of o.badges) {
        if (typeof id === "string" && isSlugKey(id)) badges[id] = UNKNOWN_TIME;
      }
    }
    const streakCount = isFiniteNonNegative(o.streak) ? o.streak : 0;
    return {
      version: 1,
      createdAt: typeof o.createdAt === "string" ? o.createdAt : UNKNOWN_TIME,
      updatedAt: UNKNOWN_TIME,
      xp,
      lifetimeXp: xp, // best known lower bound from a v0 save
      levels: { ...levels },
      bossesPassed: Array.isArray(o.bossesPassed)
        ? o.bossesPassed.filter((w): w is string => typeof w === "string" && isWorldIdKey(w))
        : [],
      placement: null,
      streak: {
        lastActivityDate: typeof o.lastActivityDate === "string" ? o.lastActivityDate : "",
        current: streakCount,
        longest: streakCount,
        freezesBanked: 0,
        freezesUsed: [],
      },
      badges: { ...badges },
      hintsUsed: {},
      leitner: {},
      surveyKit: createEmptySurveyKit(), // FULL-4 reservation (M1 panel wave)
      settings: { theme: "system", reducedMotion: null, realModelOptIn: false, sound: "off" },
      modelCache: { embedding: "none", sizeBytes: null, cachedAt: null },
      lastExportAt: null,
    };
  },
};

/** Run the migration chain from `raw.version` up to CURRENT, then normalize. */
export function migrateToCurrent(raw: unknown, now: Date): ProgressV1 | null {
  if (!isRecord(raw) || typeof raw.version !== "number") return null;
  let version = raw.version;
  if (version > CURRENT_VERSION) return null;
  let current: unknown = raw;
  while (version < CURRENT_VERSION) {
    const step = migrations[version];
    if (!step) return null;
    current = step(current);
    version += 1;
  }
  return normalizeProgress(current, now);
}

/* ------------------------------------------------------------------ */
/* Export envelope (§6.5)                                              */
/* ------------------------------------------------------------------ */

export interface ProgressExportEnvelope {
  app: "genai-quest";
  kind: "progress-export";
  exportedAt: string;
  storageVersion: number;
  contentVersionMax: number;
  data: ProgressV1;
}

export function buildExportEnvelope(progress: ProgressV1, now: Date): ProgressExportEnvelope {
  const contentVersionMax = Object.values(progress.levels).reduce(
    (max, l) => Math.max(max, l.contentVersion),
    0,
  );
  return {
    app: "genai-quest",
    kind: "progress-export",
    exportedAt: now.toISOString(),
    storageVersion: CURRENT_VERSION,
    contentVersionMax,
    data: progress,
  };
}

/* ------------------------------------------------------------------ */
/* The store                                                           */
/* ------------------------------------------------------------------ */

export interface ProgressStore {
  loadProgress(): ProgressV1;
  saveProgress(p: ProgressV1): SaveResult;
  scheduleSaveProgress(p: ProgressV1): void;
  flushScheduledSave(): SaveResult | null;
  recordActivity(p: ProgressV1, kind: ActivityKind, today?: string): ProgressV1;
  exportProgress(): string;
  importProgress(json: string): ImportResult;
  resetProgress(): void;
  isPersistenceDurable(): Promise<boolean>;
  requestPersistence(): Promise<boolean>;
  /** Diagnostic: did the last load fall back (backup/fresh) or quarantine? */
  lastLoadNote(): string | null;
}

const SAVE_DEBOUNCE_MS = 250;

export function createProgressStore(deps: ProgressStoreDeps = {}): ProgressStore {
  const storage: StorageLike | null =
    deps.storage !== undefined ? deps.storage : defaultStorage();
  const now = deps.now ?? (() => new Date());
  const scheduleTimeout =
    deps.scheduleTimeout ?? ((fn, ms) => setTimeout(fn, ms) as unknown);
  const cancelTimeout =
    deps.cancelTimeout ??
    ((h) => clearTimeout(h as ReturnType<typeof setTimeout>));
  const persistence: PersistenceLike | null =
    deps.persistence !== undefined ? deps.persistence : defaultPersistence();

  let current: ProgressV1 | null = null; // in-memory copy (private-mode lifeline)
  let loadNote: string | null = null;
  let pendingSave: { handle: unknown; progress: ProgressV1 } | null = null;

  function readRaw(key: string): string | null {
    if (!storage) return null;
    try {
      return storage.getItem(key);
    } catch {
      return null;
    }
  }

  function writeRaw(key: string, value: string): SaveResult {
    if (!storage) return { ok: false, reason: "unavailable" };
    try {
      storage.setItem(key, value);
      return { ok: true };
    } catch (err) {
      const name = err instanceof Error ? err.name : "";
      const code = (err as { code?: number } | null)?.code;
      if (name === "QuotaExceededError" || code === 22 || code === 1014) {
        return { ok: false, reason: "quota" };
      }
      return { ok: false, reason: "unavailable" };
    }
  }

  function removeRaw(key: string): void {
    if (!storage) return;
    try {
      storage.removeItem(key);
    } catch {
      /* best effort */
    }
  }

  /** Copy a raw save string to the backup key, but only if it parses as a usable save. */
  function backupRaw(raw: string | null): void {
    if (raw === null) return;
    try {
      const parsed: unknown = JSON.parse(raw);
      if (migrateToCurrent(parsed, now()) !== null) writeRaw(BACKUP_KEY, raw);
    } catch {
      /* never back up garbage over a good backup */
    }
  }

  function quarantine(raw: string): void {
    writeRaw(corruptKey(now().toISOString()), raw); // best effort, never auto-deleted
  }

  function discoverLegacyRaw(): { version: number; raw: string } | null {
    if (!storage) return null;
    let best: { version: number; raw: string } | null = null;
    try {
      for (let i = 0; i < storage.length; i += 1) {
        const key = storage.key(i);
        if (!key) continue;
        const m = VERSION_KEY_RE.exec(key);
        if (!m) continue;
        const version = Number(m[1]);
        if (version >= CURRENT_VERSION) continue;
        const raw = readRaw(key);
        if (raw !== null && (best === null || version > best.version)) {
          best = { version, raw };
        }
      }
    } catch {
      return null;
    }
    return best;
  }

  function loadProgress(): ProgressV1 {
    loadNote = null;
    const at = now();

    const mainRaw = readRaw(MAIN_KEY);
    if (mainRaw !== null) {
      let parsed: unknown = null;
      let parseOk = true;
      try {
        parsed = JSON.parse(mainRaw);
      } catch {
        parseOk = false;
      }
      const version =
        parseOk && isRecord(parsed) && typeof parsed.version === "number"
          ? parsed.version
          : null;
      if (parseOk && version !== null && version < CURRENT_VERSION) {
        // Pre-migration backup (§6.4), then migrate.
        backupRaw(mainRaw);
        const migrated = migrateToCurrent(parsed, at);
        if (migrated !== null) {
          current = migrated;
          saveProgress(migrated);
          return migrated;
        }
      } else if (parseOk && version === CURRENT_VERSION) {
        const normalized = normalizeProgress(parsed, at);
        if (normalized !== null) {
          current = normalized;
          return normalized;
        }
      }
      // Corrupt / invalid / from-the-future main save: quarantine, never zero silently.
      quarantine(mainRaw);
      loadNote = "main save unreadable — quarantined; fell back";
      const backup = tryBackup(at);
      if (backup !== null) {
        current = backup;
        return backup;
      }
      current = createFreshProgress(at);
      return current;
    }

    const legacy = discoverLegacyRaw();
    if (legacy !== null) {
      backupRaw(legacy.raw); // §6.4: back up before any migration runs
      let parsed: unknown = null;
      try {
        parsed = JSON.parse(legacy.raw);
      } catch {
        // Unreadable legacy save: parsed stays null; quarantined below.
      }
      const migrated = parsed !== null ? migrateToCurrent(parsed, at) : null;
      if (migrated !== null) {
        loadNote = `migrated legacy save v${legacy.version} → v${CURRENT_VERSION}`;
        current = migrated;
        saveProgress(migrated);
        return migrated;
      }
      quarantine(legacy.raw);
      loadNote = "legacy save unreadable — quarantined; fell back";
    }

    const backup = tryBackup(at);
    if (backup !== null) {
      current = backup;
      return backup;
    }

    if (current !== null) return current; // storage vanished mid-session: keep playing
    current = createFreshProgress(at);
    return current;
  }

  function tryBackup(at: Date): ProgressV1 | null {
    const raw = readRaw(BACKUP_KEY);
    if (raw === null) return null;
    try {
      const migrated = migrateToCurrent(JSON.parse(raw) as unknown, at);
      if (migrated !== null) {
        loadNote = loadNote ? `${loadNote} to backup` : "loaded backup save";
        return migrated;
      }
    } catch {
      /* fall through */
    }
    return null;
  }

  function saveProgress(p: ProgressV1): SaveResult {
    const stamped: ProgressV1 = { ...p, updatedAt: now().toISOString() };
    current = stamped;
    // Keep the backup honest: rotate the previous *good* main save first.
    backupRaw(readRaw(MAIN_KEY));
    const result = writeRaw(MAIN_KEY, JSON.stringify(stamped));
    if (!result.ok) emitSaveFailure(result.reason);
    return result;
  }

  function scheduleSaveProgress(p: ProgressV1): void {
    if (pendingSave !== null) cancelTimeout(pendingSave.handle);
    const handle = scheduleTimeout(() => {
      pendingSave = null;
      saveProgress(p);
    }, SAVE_DEBOUNCE_MS);
    pendingSave = { handle, progress: p };
  }

  function flushScheduledSave(): SaveResult | null {
    if (pendingSave === null) return null;
    cancelTimeout(pendingSave.handle);
    const { progress } = pendingSave;
    pendingSave = null;
    return saveProgress(progress);
  }

  function recordActivity(p: ProgressV1, kind: ActivityKind, today?: string): ProgressV1 {
    const day = today ?? localDateString(now());
    const next = applyActivityToStreak(p, day, kind);
    current = next;
    return next;
  }

  function exportProgress(): string {
    const data = current ?? loadProgress();
    const envelope = buildExportEnvelope(data, now());
    current = { ...data, lastExportAt: envelope.exportedAt };
    return JSON.stringify(envelope, null, 2);
  }

  function importProgress(json: string): ImportResult {
    // Size cap BEFORE parsing (security L-01): a real export is a few
    // KiB; a multi-megabyte "save" is rejected by length alone, so the
    // tab never freezes in JSON.parse / normalisation. The store does
    // not trust its caller to have checked the file size.
    if (typeof json !== "string" || json.length > MAX_IMPORT_CHARS) {
      return { ok: false, reason: "invalid-data" };
    }
    let envelope: unknown;
    try {
      envelope = JSON.parse(json);
    } catch {
      return { ok: false, reason: "invalid-json" };
    }
    if (!isRecord(envelope)) return { ok: false, reason: "invalid-data" };
    if (envelope.app !== "genai-quest") return { ok: false, reason: "wrong-app" };
    if (envelope.kind !== "progress-export") return { ok: false, reason: "wrong-kind" };
    if (
      typeof envelope.storageVersion === "number" &&
      envelope.storageVersion > CURRENT_VERSION
    ) {
      return { ok: false, reason: "unsupported-version" };
    }
    const migrated = migrateToCurrent(envelope.data, now());
    if (migrated === null) return { ok: false, reason: "invalid-data" };
    backupRaw(readRaw(MAIN_KEY)); // §6.5: back up current save before replacing it
    const result = saveProgress(migrated);
    if (!result.ok) return { ok: false, reason: result.reason };
    return { ok: true, progress: migrated };
  }

  function resetProgress(): void {
    backupRaw(readRaw(MAIN_KEY)); // §6.3: backup first, always
    removeRaw(MAIN_KEY);
    current = createFreshProgress(now());
    saveProgress(current);
  }

  async function isPersistenceDurable(): Promise<boolean> {
    if (persistence === null) return false;
    try {
      return await persistence.persisted();
    } catch {
      return false;
    }
  }

  async function requestPersistence(): Promise<boolean> {
    if (persistence === null) return false;
    try {
      return await persistence.persist();
    } catch {
      return false;
    }
  }

  return {
    loadProgress,
    saveProgress,
    scheduleSaveProgress,
    flushScheduledSave,
    recordActivity,
    exportProgress,
    importProgress,
    resetProgress,
    isPersistenceDurable,
    requestPersistence,
    lastLoadNote: () => loadNote,
  };
}

/** Local YYYY-MM-DD for a Date, in the learner's timezone (§6.2). */
export function localDateString(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/* ------------------------------------------------------------------ */
/* Default store — the §6.3 module-level API                           */
/* ------------------------------------------------------------------ */

const defaultStore = createProgressStore();

export const loadProgress: ProgressStore["loadProgress"] = () => defaultStore.loadProgress();
export const saveProgress: ProgressStore["saveProgress"] = (p) => defaultStore.saveProgress(p);
export const scheduleSaveProgress: ProgressStore["scheduleSaveProgress"] = (p) =>
  defaultStore.scheduleSaveProgress(p);
export const flushScheduledSave: ProgressStore["flushScheduledSave"] = () =>
  defaultStore.flushScheduledSave();
export const recordActivity: ProgressStore["recordActivity"] = (p, kind, today) =>
  defaultStore.recordActivity(p, kind, today);
export const exportProgress: ProgressStore["exportProgress"] = () => defaultStore.exportProgress();
export const importProgress: ProgressStore["importProgress"] = (json) =>
  defaultStore.importProgress(json);
export const resetProgress: ProgressStore["resetProgress"] = () => defaultStore.resetProgress();
export const isPersistenceDurable: ProgressStore["isPersistenceDurable"] = () =>
  defaultStore.isPersistenceDurable();
export const requestPersistence: ProgressStore["requestPersistence"] = () =>
  defaultStore.requestPersistence();
