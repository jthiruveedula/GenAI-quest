/**
 * The Chart — model builder (GenAI Quest M1-T10, panel M1-11).
 *
 * ONE SVG master (ChartSvg) renders in-app, rasterises to PNG, and is
 * the Remotion workspace's source. The master is GENERATIVE: the
 * territory coastline is drawn from the learner's actual lab data —
 * the token split their Sorting Machine produced (the precomputed
 * GPT-2 splits the tokenizer lab runs on, from the level they
 * charted), the sampling distribution shape from their Roulette
 * Wheel's own candidate vector, and their boss recall figure — with a
 * deterministic seed derived from the progress file. Same save ⇒
 * same chart, on any device; two different saves ⇒ visibly different
 * coastlines (M1-11 acceptance).
 *
 * Everything here is pure: progress + content in, render model out.
 * The share link encodes THIS MODEL (a snapshot of the chart, never
 * the raw save) — no learner data leaves the device except the chart
 * the learner themselves chooses to share (§7.7).
 */

import type { Level, WorldInfo } from "../../content/types";
import { gradeForLevel, rankForProgress, type MasteryGrade } from "../../engine";
import { parseMastery } from "../../components/player/player-lib";
import { createSeededRng } from "../../graders/rng";
import {
  computeDistribution,
  DEFAULT_CANDIDATES,
  DEFAULT_PARAMS,
  DEFAULT_PROMPT,
  type Candidate,
} from "../../labs/sampling/samplingMath";
import { demoTokenize } from "../../labs/tokenizer/demoTokenizer";
import type { ProgressV1 } from "../../storage/progress";

/* ------------------------------------------------------------------ */
/* Palette — design-system §4 (light "chart paper" values). The card  */
/* is a printed artefact: it carries its own paper in both themes,    */
/* which is what "identical in both themes by construction" means.    */
/* ------------------------------------------------------------------ */

export const CHART_PAPER = "#FBFAF6";
export const CHART_SURFACE = "#FFFFFF";
export const CHART_INK = "#191A24";
export const CHART_MUTED = "#4B4F5E";
export const CHART_XP = "#FFC94D";
export const CHART_BRAND = "#4B2FBF";

/** Per-world accent-ink on paper (design-system §4.2, light variants). */
export const WORLD_ACCENTS: Readonly<Record<string, string>> = {
  "world-01": "#96460A",
  "world-02": "#35459E",
  "world-03": "#0A6653",
  "world-04": "#6A2FBF",
  "world-05": "#1D5C86",
  "world-06": "#9C1568",
};

export function worldAccent(worldId: string): string {
  return WORLD_ACCENTS[worldId] ?? CHART_BRAND;
}

/* ------------------------------------------------------------------ */
/* Model                                                               */
/* ------------------------------------------------------------------ */

export interface TokenSplitArtefact {
  /** The sentence the split belongs to (from the level's lab examples). */
  text: string;
  /** The pieces the lab's tokenizer produces for it — real GPT-2 splits. */
  tokens: string[];
  /** Honesty label carried by the lab config. */
  sourceLabel: string;
  levelTitle: string;
}

export interface SamplingShapeArtefact {
  prompt: string;
  entries: { token: string; probability: number }[];
  levelTitle: string;
}

export interface BossRecallArtefact {
  worldTitle: string;
  territoryName: string;
  /** The boss level's recorded best score01 — their recall figure. */
  score01: number;
  grade: MasteryGrade | null;
}

export interface ChartArtefacts {
  tokenSplit: TokenSplitArtefact | null;
  samplingShape: SamplingShapeArtefact | null;
  bossRecall: BossRecallArtefact | null;
}

export interface ChartWorldRow {
  worldId: string;
  order: number;
  title: string;
  territoryName: string;
  passed: boolean;
  levelsCharted: number;
  levelsTotal: number;
}

export interface ChartModel {
  rankName: string;
  lifetimeXp: number;
  /** ISO date (YYYY-MM-DD) the chart was drawn. */
  date: string;
  expeditionDays: number;
  currentStreak: number;
  worlds: ChartWorldRow[];
  levelsCharted: number;
  levelsTotal: number;
  artefacts: ChartArtefacts;
  /** Deterministic seed from the progress file (M1-11). */
  seed: string;
  /** SVG path data for the generated coastline (viewBox 1080×1350). */
  coastlinePath: string;
  /** Fainter contour echoes of the coastline. */
  contourPaths: string[];
  /** 0..1 — how much of the route is inked (bosses passed / worlds). */
  routeInk: number;
}

/* ------------------------------------------------------------------ */
/* Seed + coastline                                                    */
/* ------------------------------------------------------------------ */

/**
 * The seed is a fingerprint of the SAVE, not of the session: creation
 * time, lifetime XP, and every level's recorded score. Rebuilding the
 * chart tomorrow from the same save draws the same coastline.
 */
export function chartSeed(progress: ProgressV1): string {
  const scores = Object.keys(progress.levels)
    .sort()
    .map((id) => {
      const s = progress.levels[id];
      return `${id}:${s.bestScore01.toFixed(3)}:${s.attempts}`;
    })
    .join("|");
  return `gq-chart:${progress.createdAt}:${progress.lifetimeXp}:${scores}`;
}

interface CoastPoint {
  x: number;
  y: number;
}

function coastPoints(series: readonly number[], seed: string): CoastPoint[] {
  const rng = createSeededRng(seed);
  // The territory band on the 1080×1350 master: below the artefact
  // rows (which end ~1030) and the recall line (1062), above the
  // seed line (1216). Base 1120, walk clamped ±30.
  const x0 = 84;
  const x1 = 996;
  const baseY = 1120;
  const steps = Math.max(10, series.length * 2);
  const points: CoastPoint[] = [];
  let walk = 0;
  for (let i = 0; i <= steps; i++) {
    const s = series[i % series.length] ?? 0.5;
    // The learner's data steers the walk; the seeded jitter is the
    // hand of the cartographer — same seed, same hand.
    walk += (s - 0.45) * 22 + (rng.next() - 0.5) * 12;
    walk = Math.max(-30, Math.min(30, walk));
    points.push({
      x: x0 + ((x1 - x0) * i) / steps,
      y: Math.round((baseY + walk) * 10) / 10,
    });
  }
  return points;
}

function pointsToPath(points: readonly CoastPoint[]): string {
  return points
    .map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`)
    .join(" ");
}

/**
 * The coastline + its contour echoes, generated from the artefact
 * series: token-piece lengths (normalised) when a split exists, the
 * sampling probabilities when only the wheel was charted, and a
 * seed-only series for a fresh chart (honest: an unsurveyed coast is
 * drawn from the seed alone, and the card says the territory is
 * uncharted).
 */
export function coastlineFrom(
  series: readonly number[],
  seed: string,
): { coastlinePath: string; contourPaths: string[] } {
  const base = coastPoints(series, seed);
  const contours = [18, 36].map((dy) =>
    pointsToPath(base.map((p) => ({ x: p.x, y: Math.round((p.y + dy) * 10) / 10 }))),
  );
  return { coastlinePath: pointsToPath(base), contourPaths: contours };
}

/** The numeric series the coastline is drawn from (exported for tests). */
export function artefactSeries(artefacts: ChartArtefacts): number[] {
  if (artefacts.tokenSplit && artefacts.tokenSplit.tokens.length > 0) {
    const max = Math.max(...artefacts.tokenSplit.tokens.map((t) => t.length), 1);
    return artefacts.tokenSplit.tokens.map((t) => t.length / max);
  }
  if (artefacts.samplingShape) {
    return artefacts.samplingShape.entries.map((e) => e.probability);
  }
  return [];
}

/* ------------------------------------------------------------------ */
/* Artefacts — from the learner's real lab data                        */
/* ------------------------------------------------------------------ */

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

/**
 * The bench sentence every tokenizer lab opens with when its config
 * carries no starterText of its own (TokenizerLab's
 * DEFAULT_STARTER_TEXT — keep the two in sync). A learner who
 * completed any tokenizer lab surveyed this sentence's split on the
 * bench even when the level authored no examples.
 */
const BENCH_SENTENCE = "Tokenization is not the same as splitting words!";

/**
 * The learner's own token split (v1.0.1 defect 3c: the panel claimed
 * NOT YET SURVEYED after the labs were done, because sourcing only
 * recognised authored examples and only two levels had them).
 * Sourcing, richest first:
 *   1. the richest authored example of a completed tokenizer lab —
 *      real GPT-2 BPE splits from content (World 1 L1 and L2);
 *   2. the bench sentence of a completed tokenizer lab, split by the
 *      lab's own demo splitter and labelled as the approximate
 *      teaching split it is — the split the learner actually
 *      watched the bench produce.
 * Null only when no tokenizer lab has been completed at all:
 * tokenizer lab completion ⇒ token split surveyed.
 */
function tokenSplitArtefact(
  progress: ProgressV1,
  levels: readonly Level[],
): TokenSplitArtefact | null {
  let bench: { text: string; sourceLabel: string; levelTitle: string } | null = null;
  for (const level of levels) {
    if (level.lab.labType !== "tokenizer" || level.type !== "level") continue;
    const state = progress.levels[level.id];
    if (!state?.labCompleted) continue;
    const config = level.lab.config as Record<string, unknown>;
    if (bench === null) {
      bench = {
        text:
          typeof config.starterText === "string" && config.starterText
            ? config.starterText
            : BENCH_SENTENCE,
        sourceLabel:
          typeof config.simulatedDataLabel === "string"
            ? config.simulatedDataLabel
            : "Approximate teaching split",
        levelTitle: level.title,
      };
    }
    const examples = config.examples;
    if (!Array.isArray(examples)) continue;
    let best: { text: string; tokens: string[] } | null = null;
    for (const ex of examples) {
      if (!isRecord(ex) || typeof ex.text !== "string" || !Array.isArray(ex.tokens)) {
        continue;
      }
      const tokens = ex.tokens.filter((t): t is string => typeof t === "string");
      if (tokens.length > 0 && (best === null || tokens.length > best.tokens.length)) {
        best = { text: ex.text, tokens };
      }
    }
    if (best === null) continue;
    const label = config.simulatedDataLabel;
    return {
      text: best.text,
      tokens: best.tokens,
      sourceLabel: typeof label === "string" ? label : "Precomputed token split",
      levelTitle: level.title,
    };
  }
  if (bench !== null) {
    // demoTokenize marks spaces with ␣; the artefact convention is a
    // real leading space (renderers substitute the visible mark).
    const tokens = demoTokenize(bench.text).map((t) => t.text.replace(/␣/g, " "));
    if (tokens.length > 0) return { ...bench, tokens };
  }
  return null;
}

function samplingShapeArtefact(
  progress: ProgressV1,
  levels: readonly Level[],
): SamplingShapeArtefact | null {
  for (const level of levels) {
    if (level.lab.labType !== "sampling-visualizer" || level.type !== "level") continue;
    const state = progress.levels[level.id];
    if (!state?.labCompleted) continue;
    // The wheel's own candidate vector: the level config's when it
    // carries one, else the lab's default curated vector — the same
    // fallback the lab itself applies (SamplingLab.parseConfig).
    let candidates: Candidate[] = DEFAULT_CANDIDATES;
    const raw = (level.lab.config as Record<string, unknown>).candidates;
    if (Array.isArray(raw)) {
      const parsed: Candidate[] = [];
      for (const c of raw) {
        if (isRecord(c) && typeof c.token === "string" && typeof c.logit === "number") {
          parsed.push({ token: c.token, logit: c.logit });
        }
      }
      if (parsed.length >= 2) candidates = parsed;
    }
    const entries = computeDistribution(candidates, DEFAULT_PARAMS).map((e) => ({
      token: e.token,
      probability: e.probability,
    }));
    return { prompt: DEFAULT_PROMPT, entries, levelTitle: level.title };
  }
  // Fallback (v1.0.1 defect 3c): the Next-Token Dial (World 1 L1) is a
  // tokenizer-type lab, so completing it never fed this panel even
  // though the learner surveyed a candidate wheel there. Any
  // completed level whose config carries a {token, p} probability
  // vector surveys the wheel.
  for (const level of levels) {
    if (level.type !== "level") continue;
    const state = progress.levels[level.id];
    if (!state?.labCompleted) continue;
    const config = level.lab.config as Record<string, unknown>;
    const raw = config.candidates;
    if (!Array.isArray(raw)) continue;
    const rows: { token: string; probability: number }[] = [];
    let sane = true;
    for (const c of raw) {
      if (
        !isRecord(c) ||
        typeof c.token !== "string" ||
        typeof c.p !== "number" ||
        !Number.isFinite(c.p) ||
        c.p < 0 ||
        c.p > 1
      ) {
        sane = false;
        break;
      }
      rows.push({ token: c.token, probability: c.p });
    }
    if (!sane || rows.length < 2) continue;
    const sum = rows.reduce((n, r) => n + r.probability, 0);
    if (sum <= 0) continue;
    return {
      prompt: typeof config.prompt === "string" ? config.prompt : DEFAULT_PROMPT,
      entries: rows.map((r) => ({ token: r.token, probability: r.probability / sum })),
      levelTitle: level.title,
    };
  }
  return null;
}

function bossRecallArtefact(
  progress: ProgressV1,
  worlds: readonly WorldInfo[],
  levels: readonly Level[],
): BossRecallArtefact | null {
  for (const world of worlds) {
    if (!progress.bossesPassed.includes(world.id)) continue;
    const boss = levels.find((l) => l.id === world.bossId);
    if (!boss) continue;
    const state = progress.levels[boss.id];
    if (!state) continue;
    return {
      worldTitle: world.title,
      territoryName: world.territoryName ?? world.title,
      score01: state.bestScore01,
      grade: gradeForLevel(progress, boss.id, parseMastery(boss)?.thresholds),
    };
  }
  return null;
}

/* ------------------------------------------------------------------ */
/* Builder                                                             */
/* ------------------------------------------------------------------ */

/**
 * The one status line for a world row (v1.0.1 defect 3b): the SVG
 * card and the text summary both take it from here, so a world with
 * waypoints charted can never be labelled "not charted" by one
 * renderer while the other counts them.
 */
export function worldStatusLabel(world: {
  passed: boolean;
  levelsCharted: number;
}): string {
  if (world.passed) return "GATEKEEPER PASSED — SEAL EARNED";
  if (world.levelsCharted > 0) return "CHARTING UNDER WAY";
  return "NOT CHARTED";
}

/** Plain-language form of worldStatusLabel for the text summary. */
export function worldStatusText(world: { passed: boolean; levelsCharted: number }): string {
  if (world.passed) return "Gatekeeper passed";
  if (world.levelsCharted > 0) return "charting under way";
  return "not charted";
}

export function buildChartModel(
  progress: ProgressV1,
  worlds: readonly WorldInfo[],
  levels: readonly Level[],
  today: string = new Date().toISOString().slice(0, 10),
): ChartModel {
  const regular = levels.filter((l) => l.type === "level");
  const rows: ChartWorldRow[] = worlds.map((world) => {
    const inWorld = regular.filter((l) => l.worldId === world.id);
    // A world's total is its declared route (spine + fork group from
    // worlds.json) even before its level files ship — forthcoming
    // worlds show their real totals, never "0 of 0" (defect 3d).
    // Loaded levels win if content ever outgrows the declaration.
    const routeTotal = world.route ? world.route.spineCount + world.route.forkGroupSize : 0;
    return {
      worldId: world.id,
      order: world.order,
      title: world.title,
      territoryName: world.territoryName ?? world.title,
      passed: progress.bossesPassed.includes(world.id),
      levelsCharted: inWorld.filter(
        (l) => progress.levels[l.id]?.challengePassed,
      ).length,
      levelsTotal: Math.max(inWorld.length, routeTotal),
    };
  });
  const artefacts: ChartArtefacts = {
    tokenSplit: tokenSplitArtefact(progress, levels),
    samplingShape: samplingShapeArtefact(progress, levels),
    bossRecall: bossRecallArtefact(progress, worlds, levels),
  };
  const seed = chartSeed(progress);
  const series = artefactSeries(artefacts);
  // A fresh chart has no artefact series yet: draw the unsurveyed
  // coast from the seed alone (a gentle default walk).
  const effectiveSeries = series.length > 0 ? series : [0.4, 0.6, 0.5, 0.55, 0.45];
  const { coastlinePath, contourPaths } = coastlineFrom(effectiveSeries, seed);
  const levelsCharted = rows.reduce((n, r) => n + r.levelsCharted, 0);
  const levelsTotal = rows.reduce((n, r) => n + r.levelsTotal, 0);
  return {
    rankName: rankForProgress(progress, worlds.map((w) => w.id)).name,
    lifetimeXp: progress.lifetimeXp,
    date: today,
    expeditionDays: progress.streak.longest,
    currentStreak: progress.streak.current,
    worlds: rows,
    levelsCharted,
    levelsTotal,
    artefacts,
    seed,
    coastlinePath,
    contourPaths,
    // Route ink is the charted share of the route itself (defect 3a:
    // "1 of 8 waypoints charted; the route is 0% inked" — the old
    // bosses/worlds ratio contradicted the counts beside it).
    routeInk: levelsTotal > 0 ? levelsCharted / levelsTotal : 0,
  };
}

/* ------------------------------------------------------------------ */
/* Share-link snapshot (architecture §7.7: the card links out; the    */
/* state travels IN the link because there is no server state).       */
/* The snapshot is the render model — never the raw save.             */
/* ------------------------------------------------------------------ */

const SNAPSHOT_VERSION = 1;

function encodeBase64Url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function decodeBase64Url(encoded: string): string | null {
  try {
    const b64 = encoded.replace(/-/g, "+").replace(/_/g, "/");
    const binary = atob(b64);
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    return new TextDecoder().decode(bytes);
  } catch {
    return null;
  }
}

/**
 * A short display fingerprint of the seed (security review L-04).
 * The raw seed encodes the save's exact creation timestamp plus every
 * level's score and attempt count — more than the visible chart
 * shows, and more than a share link should carry. The snapshot
 * therefore travels with this 12-hex-char fingerprint instead: the
 * chart prints it exactly where it printed the seed, and the
 * coastline/contours are already rendered into the snapshot, so
 * nothing about the picture changes. Two FNV-1a passes (forward and
 * reversed) — a display fingerprint, not a security hash.
 */
export function chartSeedFingerprint(seed: string): string {
  const step = (h: number, ch: number) => Math.imul(h ^ ch, 0x01000193);
  let forward = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) forward = step(forward, seed.charCodeAt(i));
  let reverse = 0x811c9dc5 ^ 0x9e3779b9;
  for (let i = seed.length - 1; i >= 0; i--) reverse = step(reverse, seed.charCodeAt(i));
  const hex = (n: number) => (n >>> 0).toString(16).padStart(8, "0");
  return (hex(forward) + hex(reverse)).slice(0, 12).toUpperCase();
}

/**
 * Encode a chart model as the `?s=` share-link payload. The snapshot
 * is minimised (L-04): the raw seed never leaves the device — only
 * its display fingerprint (see chartSeedFingerprint).
 */
export function encodeChartSnapshot(model: ChartModel): string {
  const snapshot: ChartModel = { ...model, seed: chartSeedFingerprint(model.seed) };
  return encodeBase64Url(JSON.stringify({ v: SNAPSHOT_VERSION, model: snapshot }));
}

function isFiniteNumber(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}

/* ------------------------------------------------------------------ */
/* Snapshot validation (security review M-01). The `?s=` payload is   */
/* attacker-controllable: anyone can hand a victim a crafted link.    */
/* saneModel therefore DEEP-validates — every nested artefact, every  */
/* element type, hard caps on every length and count — and rebuilds   */
/* a clean model from the validated fields only. Anything out of      */
/* bounds returns null; decode never throws and never passes a        */
/* half-trusted shape to the renderer.                                */
/* ------------------------------------------------------------------ */

const MAX_ENCODED_CHARS = 45_000; // ≈32 KiB of JSON, base64url-inflated
const MAX_DECODED_CHARS = 32_768;
const MAX_STRING = 256;
const MAX_SEED_CHARS = 512;
const MAX_PATH_CHARS = 8_192;
const MAX_WORLDS = 6;
const MAX_TOKENS = 256;
const MAX_SHAPE_ENTRIES = 64;
const MAX_CONTOURS = 4;
const MAX_COUNT = 1_000_000;

function boundedString(v: unknown, max: number): v is string {
  return typeof v === "string" && v.length <= max;
}

function boundedCount(v: unknown): v is number {
  return isFiniteNumber(v) && v >= 0 && v <= MAX_COUNT;
}

function unitInterval(v: unknown): v is number {
  return isFiniteNumber(v) && v >= 0 && v <= 1;
}

function saneTokenSplit(raw: unknown): TokenSplitArtefact | null | undefined {
  if (raw === null) return null;
  if (!isRecord(raw)) return undefined;
  if (
    !boundedString(raw.text, MAX_STRING) ||
    !boundedString(raw.sourceLabel, MAX_STRING) ||
    !boundedString(raw.levelTitle, MAX_STRING) ||
    !Array.isArray(raw.tokens) ||
    raw.tokens.length > MAX_TOKENS
  ) {
    return undefined;
  }
  for (const t of raw.tokens) {
    if (!boundedString(t, MAX_STRING)) return undefined;
  }
  return {
    text: raw.text,
    tokens: [...(raw.tokens as string[])],
    sourceLabel: raw.sourceLabel,
    levelTitle: raw.levelTitle,
  };
}

function saneSamplingShape(raw: unknown): SamplingShapeArtefact | null | undefined {
  if (raw === null) return null;
  if (!isRecord(raw)) return undefined;
  if (
    !boundedString(raw.prompt, MAX_STRING) ||
    !boundedString(raw.levelTitle, MAX_STRING) ||
    !Array.isArray(raw.entries) ||
    raw.entries.length > MAX_SHAPE_ENTRIES
  ) {
    return undefined;
  }
  const entries: { token: string; probability: number }[] = [];
  for (const e of raw.entries) {
    if (!isRecord(e) || !boundedString(e.token, MAX_STRING) || !unitInterval(e.probability)) {
      return undefined;
    }
    entries.push({ token: e.token, probability: e.probability });
  }
  return { prompt: raw.prompt, entries, levelTitle: raw.levelTitle };
}

const GRADE_LITERALS: readonly string[] = ["C", "B", "A", "S"];

function saneBossRecall(raw: unknown): BossRecallArtefact | null | undefined {
  if (raw === null) return null;
  if (!isRecord(raw)) return undefined;
  if (
    !boundedString(raw.worldTitle, MAX_STRING) ||
    !boundedString(raw.territoryName, MAX_STRING) ||
    !unitInterval(raw.score01) ||
    !(raw.grade === null || (typeof raw.grade === "string" && GRADE_LITERALS.includes(raw.grade)))
  ) {
    return undefined;
  }
  return {
    worldTitle: raw.worldTitle,
    territoryName: raw.territoryName,
    score01: raw.score01,
    grade: raw.grade as MasteryGrade | null,
  };
}

function saneModel(raw: unknown): ChartModel | null {
  if (!isRecord(raw)) return null;
  const m = raw as Record<string, unknown>;
  if (
    !boundedString(m.rankName, MAX_STRING) ||
    !boundedCount(m.lifetimeXp) ||
    !boundedString(m.date, MAX_STRING) ||
    !boundedCount(m.expeditionDays) ||
    !boundedCount(m.currentStreak) ||
    !Array.isArray(m.worlds) ||
    m.worlds.length > MAX_WORLDS ||
    !boundedCount(m.levelsCharted) ||
    !boundedCount(m.levelsTotal) ||
    !boundedString(m.seed, MAX_SEED_CHARS) ||
    !boundedString(m.coastlinePath, MAX_PATH_CHARS) ||
    !Array.isArray(m.contourPaths) ||
    m.contourPaths.length > MAX_CONTOURS ||
    !unitInterval(m.routeInk) ||
    !isRecord(m.artefacts)
  ) {
    return null;
  }
  const worlds: ChartWorldRow[] = [];
  for (const w of m.worlds) {
    if (
      !isRecord(w) ||
      !boundedString(w.worldId, MAX_STRING) ||
      !boundedString(w.title, MAX_STRING) ||
      !boundedString(w.territoryName, MAX_STRING) ||
      typeof w.passed !== "boolean" ||
      !boundedCount(w.levelsCharted) ||
      !boundedCount(w.levelsTotal) ||
      !boundedCount(w.order)
    ) {
      return null;
    }
    worlds.push({
      worldId: w.worldId,
      order: w.order,
      title: w.title,
      territoryName: w.territoryName,
      passed: w.passed,
      levelsCharted: w.levelsCharted,
      levelsTotal: w.levelsTotal,
    });
  }
  for (const d of m.contourPaths) {
    if (!boundedString(d, MAX_PATH_CHARS)) return null;
  }
  const tokenSplit = saneTokenSplit(m.artefacts.tokenSplit);
  const samplingShape = saneSamplingShape(m.artefacts.samplingShape);
  const bossRecall = saneBossRecall(m.artefacts.bossRecall);
  if (tokenSplit === undefined || samplingShape === undefined || bossRecall === undefined) {
    return null;
  }
  return {
    rankName: m.rankName,
    lifetimeXp: m.lifetimeXp,
    date: m.date,
    expeditionDays: m.expeditionDays,
    currentStreak: m.currentStreak,
    worlds,
    levelsCharted: m.levelsCharted,
    levelsTotal: m.levelsTotal,
    artefacts: { tokenSplit, samplingShape, bossRecall },
    seed: m.seed,
    coastlinePath: m.coastlinePath,
    contourPaths: [...(m.contourPaths as string[])],
    routeInk: m.routeInk,
  };
}

/**
 * Decode a share-link payload. Anything malformed, foreign, oversized,
 * or from a newer snapshot version returns null — the card page then
 * shows the visitor's own chart with an honest note, never a crash or
 * a half-rendered stranger's chart.
 */
export function decodeChartSnapshot(encoded: string): ChartModel | null {
  if (encoded.length > MAX_ENCODED_CHARS) return null;
  const text = decodeBase64Url(encoded);
  if (text === null || text.length > MAX_DECODED_CHARS) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return null;
  }
  if (!isRecord(parsed) || parsed.v !== SNAPSHOT_VERSION) return null;
  return saneModel(parsed.model);
}

/* ------------------------------------------------------------------ */
/* Text alternative (accessibility review M-2). The Chart is a        */
/* picture of data; everything it draws is also said here, in lines   */
/* built from the same model — per-world status, the token split,     */
/* the sampling percentages, the boss recall, the expedition log.     */
/* ChartSvg carries this as its <desc>; CardPage renders it as a      */
/* visually-hidden summary beside the SVG.                           */
/* ------------------------------------------------------------------ */

export function chartTextSummary(model: ChartModel): string[] {
  const lines: string[] = [
    `Rank ${model.rankName}, ${model.lifetimeXp} lifetime XP.`,
    `${model.levelsCharted} of ${model.levelsTotal} waypoints charted; the route is ${Math.round(model.routeInk * 100)}% inked.`,
    `Expedition log: longest streak ${model.expeditionDays} days, current streak ${model.currentStreak} days.`,
  ];
  for (const w of model.worlds) {
    lines.push(
      `World ${w.order}, ${w.territoryName} (${w.title}): ${worldStatusText(w)} — ${w.levelsCharted} of ${w.levelsTotal} waypoints charted.`,
    );
  }
  const split = model.artefacts.tokenSplit;
  if (split) {
    lines.push(
      `Token split, from “${split.levelTitle}”: the sentence “${split.text}” split into ${split.tokens.length} pieces — ${split.tokens.join(" · ")}.`,
    );
  } else {
    lines.push("Token split: not yet surveyed.");
  }
  const shape = model.artefacts.samplingShape;
  if (shape) {
    const top = shape.entries
      .slice(0, 5)
      .map((e) => `${e.token} ${(e.probability * 100).toFixed(1)}%`)
      .join(", ");
    lines.push(
      `Sampling wheel, from “${shape.levelTitle}”, for the prompt “${shape.prompt}”: top candidates — ${top}.`,
    );
  } else {
    lines.push("Sampling wheel: not yet surveyed.");
  }
  const recall = model.artefacts.bossRecall;
  if (recall) {
    lines.push(
      `Gatekeeper recall, ${recall.territoryName} (${recall.worldTitle}): ${(recall.score01 * 100).toFixed(0)}% of the fault set${recall.grade ? `, survey grade ${recall.grade}` : ""}.`,
    );
  } else {
    lines.push("Gatekeeper recall: no Gatekeeper faced yet.");
  }
  return lines;
}
