/**
 * Level player — pure helpers (M1-T8, Builder D).
 *
 * Everything in this module is a pure function over content + progress:
 * the fork-aware quest structure the engine's unlock rules consume, the
 * defensive readers for the optional lab-config blocks content authors
 * (opener / mastery / Surveyor's Shortcut / boss faults), and the
 * forward-hook computation. Components live in the sibling .tsx files;
 * this file exists so the logic is unit-testable without a DOM (repo
 * convention: Vitest in node env).
 *
 * Structure note: the fork-aware QuestStructure builder now lives in
 * the shell's shared module (`src/routes/structure.ts`,
 * `buildStructureFrom`) so map, world page, and player all derive the
 * M1-16 fork fields (spineLevelIds / fork / shortcutLevelIds) from the
 * same code. `buildPlayerStructure` below is a thin delegate kept for
 * this module's existing callers and tests — it holds no logic.
 */

import type { Level, WorldInfo } from "../../content/types";
import type { GraderSpec, SetMatchSpec } from "../../graders/types";
import { shuffleWithSeed } from "../../graders/rng";
import type { GradeThresholds } from "../../engine/grades";
import { dueConcepts } from "../../engine/leitner";
import type { QuestStructure } from "../../engine/unlock";
import { buildStructureFrom } from "../../routes/structure";
import type { SetMatchCandidate } from "./AnswerSurface";
import type { ProgressV1 } from "../../storage/progress";

/* ------------------------------------------------------------------ */
/* The hint-sheet frame (panel R2, Narrative Finding 3)                */
/* ------------------------------------------------------------------ */

/**
 * The one UI string above every field note. Carries the previous-
 * cartographer framing AND M1-14's required price-honesty sentence.
 * Verbatim from docs/reviews/creative-panel/r2-narrative-designer.md.
 */
export const HINT_FRAME =
  "Field notes — margin notes left by the cartographer who surveyed this route before you. They cost XP. They never lower your rank.";

/* ------------------------------------------------------------------ */
/* Fork-aware quest structure (M1-16)                                  */
/* ------------------------------------------------------------------ */

/**
 * Build the engine's QuestStructure from content, WITH the fork split.
 * Delegate to the shared builder in `src/routes/structure.ts` — see
 * the structure note in this file's header. Kept under this name so
 * the player's callers and tests keep their seam.
 */
export function buildPlayerStructure(
  worlds: readonly WorldInfo[],
  levelsByWorld: Readonly<Record<string, readonly Level[]>>,
): QuestStructure {
  return buildStructureFrom(worlds, levelsByWorld);
}

/* ------------------------------------------------------------------ */
/* Optional lab-config blocks (defensive readers, parsePrediction-style) */
/* ------------------------------------------------------------------ */

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function asGraderSpec(v: unknown): GraderSpec | null {
  if (!isRecord(v) || typeof v.kind !== "string") return null;
  return v as unknown as GraderSpec;
}

/** A level's retrieval opener, as authored at `lab.config.opener` (M1-6). */
export interface OpenerConfig {
  id: string;
  sourceLevel: string;
  /** The one Leitner concept this opener quizzes, when authored. */
  conceptTag?: string;
  prompt: string;
  grader: GraderSpec;
  xpBonus: number;
  note?: string;
}

export function parseOpener(level: Level): OpenerConfig | null {
  const raw = (level.lab.config as Record<string, unknown>).opener;
  if (!isRecord(raw)) return null;
  if (typeof raw.id !== "string" || typeof raw.sourceLevel !== "string") return null;
  if (typeof raw.prompt !== "string") return null;
  const grader = asGraderSpec(raw.grader);
  if (grader === null) return null;
  return {
    id: raw.id,
    sourceLevel: raw.sourceLevel,
    conceptTag: typeof raw.conceptTag === "string" ? raw.conceptTag : undefined,
    prompt: raw.prompt,
    grader,
    xpBonus: typeof raw.xpBonus === "number" ? raw.xpBonus : 5,
    note: typeof raw.note === "string" ? raw.note : undefined,
  };
}

/** A level's mastery-grade data, as authored at `lab.config.mastery` (M1-17). */
export interface MasteryConfig {
  /** Engine-shaped cutoffs derived from the content's letter-keyed map. */
  thresholds: GradeThresholds;
  metric?: string;
  note?: string;
}

/**
 * Content authors thresholds as letter cut points — { C, B, A, S } —
 * where each letter is the minimum score01 that earns it (the boss
 * pattern { B: 0.8, A: 1.0, S: 1.0 } has no C: below B is a fail, and
 * the engine's C floor is unreachable on a passed attempt anyway).
 * The engine's GradeThresholds wants { s, a, b }; a missing letter
 * falls back to the next lower authored rung, then the default ladder.
 */
export function parseMastery(level: Level): MasteryConfig | null {
  const raw = (level.lab.config as Record<string, unknown>).mastery;
  if (!isRecord(raw) || !isRecord(raw.thresholds)) return null;
  const t = raw.thresholds;
  const num = (v: unknown): number | null =>
    typeof v === "number" && Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : null;
  const s = num(t.S);
  const a = num(t.A);
  const b = num(t.B);
  if (s === null && a === null && b === null) return null;
  return {
    thresholds: {
      s: s ?? a ?? b ?? 0.95,
      a: a ?? b ?? s ?? 0.85,
      b: b ?? a ?? s ?? 0.7,
    },
    metric: typeof raw.metric === "string" ? raw.metric : undefined,
    note: typeof raw.note === "string" ? raw.note : undefined,
  };
}

/** A waypoint's Surveyor's Shortcut variant (M1-16), at `lab.config.shortcutVariant`. */
export interface ShortcutConfig {
  id: string;
  label: string;
  rule?: string;
  challenge: {
    prompt: string;
    grader: GraderSpec;
    passXp: number;
    artefactLabel: string;
  };
}

export function parseShortcut(level: Level): ShortcutConfig | null {
  const raw = (level.lab.config as Record<string, unknown>).shortcutVariant;
  if (!isRecord(raw) || !isRecord(raw.challenge)) return null;
  const grader = asGraderSpec(raw.challenge.grader);
  if (grader === null || typeof raw.challenge.prompt !== "string") return null;
  return {
    id: typeof raw.id === "string" ? raw.id : `${level.id}-shortcut`,
    label: typeof raw.label === "string" ? raw.label : "Surveyor's Shortcut",
    rule: typeof raw.rule === "string" ? raw.rule : undefined,
    challenge: {
      prompt: raw.challenge.prompt,
      grader,
      passXp: typeof raw.challenge.passXp === "number" ? raw.challenge.passXp : level.challenge.passXp,
      artefactLabel:
        typeof raw.challenge.artefactLabel === "string"
          ? raw.challenge.artefactLabel
          : level.challenge.artefactLabel,
    },
  };
}

/* ------------------------------------------------------------------ */
/* Boss artefact (lab.config.faults / lab.config.pipelineState)       */
/* ------------------------------------------------------------------ */

export interface BossFaultOption {
  id: string;
  label: string;
  description: string;
  kind?: string;
}

/**
 * Everything the content names, right and wrong, in label order so
 * position never gives the answer away.
 */
export function setMatchItems(spec: SetMatchSpec): SetMatchCandidate[] {
  const labels = spec.labels ?? {};
  return [...new Set([...spec.expected, ...Object.keys(labels)])]
    .map((id) => ({ id, label: labels[id] ?? id }))
    .sort((a, b) => a.label.localeCompare(b.label, "en"));
}

/** The planted faults on a boss artefact, with the descriptions shown after a pass. */
export function parseBossFaults(level: Level): BossFaultOption[] {
  const raw = (level.lab.config as Record<string, unknown>).faults;
  if (!Array.isArray(raw)) return [];
  const out: BossFaultOption[] = [];
  for (const f of raw) {
    if (!isRecord(f) || typeof f.id !== "string") continue;
    out.push({
      id: f.id,
      label: typeof f.label === "string" ? f.label : f.id,
      description: typeof f.description === "string" ? f.description : "",
      kind: typeof f.kind === "string" ? f.kind : undefined,
    });
  }
  return out;
}

export interface PipelineSection {
  key: string;
  title: string;
  rows: { key: string; value: string }[];
}

function stringifyValue(v: unknown): string {
  if (typeof v === "string") return v;
  if (typeof v === "number" || typeof v === "boolean") return String(v);
  if (v === null || v === undefined) return "—";
  return JSON.stringify(v);
}

function humaniseKey(key: string): string {
  return key
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .replace(/^./, (c) => c.toUpperCase());
}

/**
 * Flatten the boss machine's evidence into display sections (mono
 * readouts): `lab.config.pipelineState`, or a run record in
 * `lab.config.steps`, one section per logged phase.
 */
export function parsePipelineState(level: Level): PipelineSection[] {
  const { pipelineState: raw, steps } = level.lab.config as Record<string, unknown>;
  if (!isRecord(raw)) {
    if (!Array.isArray(steps)) return [];
    return steps.filter(isRecord).map((step, i) => {
      const phase = stringifyValue(step.phase);
      return {
        key: `${i}-${phase}`,
        title: humaniseKey(phase),
        rows: [{ key: "record", value: stringifyValue(step.text) }],
      };
    });
  }
  return Object.entries(raw).map(([key, section]) => {
    if (isRecord(section)) {
      return {
        key,
        title: humaniseKey(key),
        rows: Object.entries(section).map(([k, v]) => ({ key: k, value: stringifyValue(v) })),
      };
    }
    return { key, title: humaniseKey(key), rows: [{ key, value: stringifyValue(section) }] };
  });
}

/* ------------------------------------------------------------------ */
/* Opener → Leitner concept tag                                        */
/* ------------------------------------------------------------------ */

/**
 * Which concept tag an opener outcome records against. One question
 * moves ONE box: the opener's authored `conceptTag` wins (the engine
 * no-ops it while untracked). Untagged openers fall back to the source
 * level's concepts: a due one first (most overdue first, the engine's
 * own ordering), else the first tracked one, else null (the player
 * must not invent state).
 */
export function openerConceptTag(
  p: ProgressV1,
  levels: readonly Level[],
  opener: Pick<OpenerConfig, "sourceLevel" | "conceptTag">,
): string | null {
  if (opener.conceptTag) return opener.conceptTag;
  const source = levels.find((l) => l.id === opener.sourceLevel);
  if (!source) return null;
  const tags = source.concepts;
  if (tags.length === 0) return null;
  const today = dueConcepts(p, localToday());
  for (const due of today) {
    if (tags.includes(due)) return due;
  }
  for (const tag of tags) {
    if (p.leitner[tag] !== undefined) return tag;
  }
  return null;
}

/* ------------------------------------------------------------------ */
/* The /review queue                                                   */
/* ------------------------------------------------------------------ */

export const REVIEW_QUEUE_LIMIT = 5;

export interface ReviewItem {
  tag: string;
  /** A passed level that teaches the concept, if this build has one. */
  teacher: Level | null;
  opener: OpenerConfig | null;
}

/**
 * The most overdue concepts, each with a waypoint to revisit and, where
 * one is authored over passed material, an opener to answer. A declared
 * conceptTag is authoritative; untagged openers match on their source
 * level's concepts. One opener is never asked twice in a queue.
 */
export function reviewQueue(
  p: ProgressV1,
  levels: readonly Level[],
  today: string,
): ReviewItem[] {
  const passed = levels.filter((l) => p.levels[l.id]?.challengePassed);
  const openers = levels.flatMap((level) => {
    const opener = parseOpener(level);
    const source = passed.find((l) => l.id === opener?.sourceLevel);
    return opener && source ? [{ opener, source }] : [];
  });
  const used = new Set<OpenerConfig>();
  return dueConcepts(p, today)
    .slice(0, REVIEW_QUEUE_LIMIT)
    .map((tag) => {
      const free = openers.filter((o) => !used.has(o.opener));
      const match =
        free.find((o) => o.opener.conceptTag === tag) ??
        free.find((o) => !o.opener.conceptTag && o.source.concepts.includes(tag));
      if (match) used.add(match.opener);
      return {
        tag,
        teacher: match?.source ?? passed.find((l) => l.concepts.includes(tag)) ?? null,
        opener: match?.opener ?? null,
      };
    });
}

/** Local YYYY-MM-DD (learner's timezone) — same rule as storage §6.2. */
export function localToday(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/* ------------------------------------------------------------------ */
/* Answer-surface initial values                                       */
/* ------------------------------------------------------------------ */

export function initialAnswer(spec: GraderSpec, seedKey: string): unknown {
  switch (spec.kind) {
    case "numeric":
      return "";
    case "multiple-choice":
      return null;
    case "sequence-match":
      // Deterministic shuffle (seeded by the level id): the same
      // learner sees the same starting order on every visit, and the
      // expected order is never the starting order when a derangement
      // exists.
      return derangedShuffle(spec.expected, seedKey);
    case "set-match":
      return [];
    case "structured-output":
      return "";
    case "state-predicate":
      return undefined;
  }
}

function derangedShuffle(items: readonly string[], seed: string): string[] {
  const shuffled = shuffleWithSeed(items, seed);
  if (items.length > 1 && shuffled.every((x, i) => x === items[i])) {
    // A perfect identity shuffle would hand over the answer; rotate once.
    return [...shuffled.slice(1), shuffled[0]];
  }
  return shuffled;
}

/** True when an answer value is submittable (per-kind completeness). */
export function answerReady(spec: GraderSpec, value: unknown, labState: unknown): boolean {
  switch (spec.kind) {
    case "numeric":
      return typeof value === "string"
        ? value.trim() !== "" && Number.isFinite(Number(value))
        : typeof value === "number" && Number.isFinite(value);
    case "multiple-choice":
      return typeof value === "number";
    case "sequence-match":
      return Array.isArray(value) && value.length > 0;
    case "set-match":
      return Array.isArray(value);
    case "structured-output":
      return typeof value === "string" && value.trim() !== "";
    case "state-predicate":
      return labState !== undefined;
  }
}

/** Convert a surface answer into the submission shape grade() accepts. */
export function toSubmission(spec: GraderSpec, value: unknown, labState: unknown): unknown {
  switch (spec.kind) {
    case "numeric":
      return typeof value === "string" ? Number(value) : value;
    case "state-predicate":
      return labState;
    default:
      return value;
  }
}

/* ------------------------------------------------------------------ */
/* Forward hook (panel R2: no map round-trip tax on the pass moment)   */
/* ------------------------------------------------------------------ */

export interface ForwardHook {
  to: string;
  label: string;
}

/**
 * Where "next" goes from a level: the next waypoint in the world's
 * route order, else the boss, else the Atlas. Fork waypoints are
 * waypoints too — the hook follows content order, and the map remains
 * one tap away for route choices.
 */
export function nextAfterLevel(world: WorldInfo, levels: readonly Level[], levelId: string): ForwardHook {
  const sorted = [...levels].sort((a, b) => a.order - b.order);
  const idx = sorted.findIndex((l) => l.id === levelId);
  const next = idx >= 0 ? sorted[idx + 1] : undefined;
  if (next && next.type === "level") {
    return {
      to: `/world/${world.id}/level/${next.id}`,
      label: `Next survey: Waypoint ${next.order} — ${next.title}`,
    };
  }
  if (next && next.type === "boss") {
    return { to: `/world/${world.id}/boss`, label: `Next survey: the Gatekeeper — ${next.title}` };
  }
  return { to: `/world/${world.id}/boss`, label: `Next survey: the Gatekeeper — ${world.bossTitle}` };
}

/** After a boss pass: the next territory's first waypoint, or The Chart at the end of the Atlas. */
export function nextAfterBoss(
  worlds: readonly WorldInfo[],
  world: WorldInfo,
  nextWorldLevels: readonly Level[],
): ForwardHook {
  const nextWorld = worlds.find((w) => w.order === world.order + 1);
  if (!nextWorld) {
    return { to: "/card", label: "The Atlas is charted — view your Chart" };
  }
  const first = [...nextWorldLevels]
    .filter((l) => l.type === "level")
    .sort((a, b) => a.order - b.order)[0];
  if (first) {
    return {
      to: `/world/${nextWorld.id}/level/${first.id}`,
      label: `Next territory: ${nextWorld.territoryName ?? nextWorld.title} — Waypoint ${first.order}: ${first.title}`,
    };
  }
  return {
    to: `/world/${nextWorld.id}`,
    label: `Next territory: ${nextWorld.territoryName ?? nextWorld.title}`,
  };
}
