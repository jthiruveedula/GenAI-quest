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

function tokenSplitArtefact(
  progress: ProgressV1,
  levels: readonly Level[],
): TokenSplitArtefact | null {
  for (const level of levels) {
    if (level.lab.labType !== "tokenizer" || level.type !== "level") continue;
    const state = progress.levels[level.id];
    if (!state?.labCompleted) continue;
    const examples = (level.lab.config as Record<string, unknown>).examples;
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
    const label = (level.lab.config as Record<string, unknown>).simulatedDataLabel;
    return {
      text: best.text,
      tokens: best.tokens,
      sourceLabel: typeof label === "string" ? label : "Precomputed token split",
      levelTitle: level.title,
    };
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

export function buildChartModel(
  progress: ProgressV1,
  worlds: readonly WorldInfo[],
  levels: readonly Level[],
  today: string = new Date().toISOString().slice(0, 10),
): ChartModel {
  const regular = levels.filter((l) => l.type === "level");
  const rows: ChartWorldRow[] = worlds.map((world) => {
    const inWorld = regular.filter((l) => l.worldId === world.id);
    return {
      worldId: world.id,
      order: world.order,
      title: world.title,
      territoryName: world.territoryName ?? world.title,
      passed: progress.bossesPassed.includes(world.id),
      levelsCharted: inWorld.filter(
        (l) => progress.levels[l.id]?.challengePassed,
      ).length,
      levelsTotal: inWorld.length,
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
  return {
    rankName: rankForProgress(progress, worlds.map((w) => w.id)).name,
    lifetimeXp: progress.lifetimeXp,
    date: today,
    expeditionDays: progress.streak.longest,
    currentStreak: progress.streak.current,
    worlds: rows,
    levelsCharted: rows.reduce((n, r) => n + r.levelsCharted, 0),
    levelsTotal: rows.reduce((n, r) => n + r.levelsTotal, 0),
    artefacts,
    seed,
    coastlinePath,
    contourPaths,
    routeInk: worlds.length > 0 ? progress.bossesPassed.length / worlds.length : 0,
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

/** Encode a chart model as the `?s=` share-link payload. */
export function encodeChartSnapshot(model: ChartModel): string {
  return encodeBase64Url(JSON.stringify({ v: SNAPSHOT_VERSION, model }));
}

function isFiniteNumber(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}

function saneModel(raw: unknown): ChartModel | null {
  if (!isRecord(raw)) return null;
  const m = raw as Record<string, unknown>;
  if (
    typeof m.rankName !== "string" ||
    !isFiniteNumber(m.lifetimeXp) ||
    typeof m.date !== "string" ||
    !isFiniteNumber(m.expeditionDays) ||
    !isFiniteNumber(m.currentStreak) ||
    !Array.isArray(m.worlds) ||
    !isFiniteNumber(m.levelsCharted) ||
    !isFiniteNumber(m.levelsTotal) ||
    typeof m.seed !== "string" ||
    typeof m.coastlinePath !== "string" ||
    !Array.isArray(m.contourPaths) ||
    !isFiniteNumber(m.routeInk) ||
    !isRecord(m.artefacts)
  ) {
    return null;
  }
  for (const w of m.worlds) {
    if (
      !isRecord(w) ||
      typeof w.worldId !== "string" ||
      typeof w.title !== "string" ||
      typeof w.territoryName !== "string" ||
      typeof w.passed !== "boolean" ||
      !isFiniteNumber(w.levelsCharted) ||
      !isFiniteNumber(w.levelsTotal) ||
      !isFiniteNumber(w.order)
    ) {
      return null;
    }
  }
  return raw as unknown as ChartModel;
}

/**
 * Decode a share-link payload. Anything malformed, foreign, or from a
 * newer snapshot version returns null — the card page then shows the
 * visitor's own chart with an honest note, never a crash or a
 * half-rendered stranger's chart.
 */
export function decodeChartSnapshot(encoded: string): ChartModel | null {
  const text = decodeBase64Url(encoded);
  if (text === null) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return null;
  }
  if (!isRecord(parsed) || parsed.v !== SNAPSHOT_VERSION) return null;
  return saneModel(parsed.model);
}
