/**
 * Content loader — GenAI Quest M1-T5, per-world splitting panel fix wave.
 *
 * Level content is loaded PER WORLD through lazy `import.meta.glob`
 * imports: each world's JSON files form their own chunk(s), fetched only
 * when that world is loaded, instead of one eager glob baking every level
 * into the entry chunk. The world index (worlds.json) and price table
 * stay eager — they are tiny and the shell header needs them synchronously.
 *
 * API shape:
 *  - Async (the real path): `loadWorldLevelsAsync(worldId)` loads one
 *    world's chunk; `loadLevelsAsync()` loads all worlds. Both populate
 *    the cache the sync accessors read.
 *  - Sync (cache-backed): `loadLevels()`, `levelsForWorld()`, `getLevel()`
 *    return whatever has been loaded so far (empty before the first
 *    async load). App code must await the async loader for a world
 *    before reading it synchronously — T8's player/map migration.
 *  - Pure helpers (`parseLevel`, `sortLevels`) are unchanged and remain
 *    the synchronous test surface.
 *
 * Files arrive AJV-validated by `npm run validate` at build time; the
 * guard here is a light structural check so a malformed file fails
 * loudly in dev instead of rendering garbage.
 *
 * Release scope (worlds.json `releaseStatus`): only "published"
 * worlds load. A "forthcoming" world behaves exactly like a world
 * with no content yet — `loadWorldLevelsAsync` resolves [] for it and
 * its chunk is never fetched — even when fully written content files
 * exist on disk for it. v1.0.0 publishes World 1 only.
 */

import type { Level, PlacementIndex, PricesIndex, WorldInfo, WorldsIndex } from "./types";

export * from "./types";

/* import.meta.glob is provided by Vite (and Vitest) and is only
 * transformed when called as a literal `import.meta.glob(...)`
 * expression. The repo does not carry vite/client types in src yet
 * (M1-T7 owns the env declaration), so the surface is declared here,
 * narrowly; if vite/client types land later this merges as an overload. */
declare global {
  interface ImportMeta {
    glob: (
      pattern: string,
      options?: { eager?: boolean },
    ) => Record<string, unknown> | Record<string, () => Promise<unknown>>;
  }
}

function defaultExport(mod: unknown): unknown {
  if (mod && typeof mod === "object" && "default" in mod) {
    return (mod as { default: unknown }).default;
  }
  return mod;
}

/* Per-world lazy globs. Patterns must be literals for Vite to transform
 * them; the folder names mirror content/worlds.json (validated for
 * consistency by the folder-world-mismatch rule). One entry per world:
 * loading a world fetches only that world's chunk(s). */
type LazyModules = Record<string, () => Promise<unknown>>;

const WORLD_LEVEL_LOADERS: Record<string, LazyModules> = {
  "world-01": import.meta.glob("../../content/worlds/world-01-foundations/*.json") as LazyModules,
  "world-02": import.meta.glob("../../content/worlds/world-02-prompting/*.json") as LazyModules,
  "world-03": import.meta.glob("../../content/worlds/world-03-rag/*.json") as LazyModules,
  "world-04": import.meta.glob("../../content/worlds/world-04-agents/*.json") as LazyModules,
  "world-05": import.meta.glob("../../content/worlds/world-05-production/*.json") as LazyModules,
  "world-06": import.meta.glob("../../content/worlds/world-06-advanced/*.json") as LazyModules,
};

const worldIndexModules = import.meta.glob("../../content/worlds.json", { eager: true }) as Record<string, unknown>;
const priceModules = import.meta.glob("../../content/prices.json", { eager: true }) as Record<string, unknown>;
const placementModules = import.meta.glob("../../content/placement.json", { eager: true }) as Record<string, unknown>;

const REQUIRED_KEYS: (keyof Level)[] = [
  "schemaVersion", "id", "worldId", "slug", "order", "type", "title",
  "subtitle", "estimatedMinutes", "difficulty", "xpReward", "prerequisites",
  "learningObjectives", "concept", "lab", "challenge", "hints", "goDeeper",
  "concepts", "status", "contentVersion", "factCheck",
];

/**
 * Structural guard for one parsed level file. Throws with the source
 * name on any missing key or wrong schemaVersion — full validation is
 * the build-time validator's job, this only keeps the app honest.
 */
export function parseLevel(raw: unknown, source = "<unknown>"): Level {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error(`content: ${source} is not a level object`);
  }
  const obj = raw as Record<string, unknown>;
  if (obj.schemaVersion !== 1) {
    throw new Error(`content: ${source} has unsupported schemaVersion ${String(obj.schemaVersion)} (loader speaks 1)`);
  }
  for (const key of REQUIRED_KEYS) {
    if (!(key in obj)) throw new Error(`content: ${source} is missing required field "${key}"`);
  }
  const bad = (key: string, want: string): never => {
    throw new Error(`content: ${source} field "${key}" must be ${want}, got ${describe(obj[key])}`);
  };
  for (const key of ["id", "worldId", "slug", "title", "subtitle"]) {
    if (typeof obj[key] !== "string" || obj[key] === "") bad(key, "a non-empty string");
  }
  for (const key of ["order", "estimatedMinutes", "xpReward"]) {
    if (typeof obj[key] !== "number" || !Number.isFinite(obj[key])) bad(key, "a finite number");
  }
  for (const key of ["prerequisites", "learningObjectives", "hints", "goDeeper", "concepts"]) {
    if (!Array.isArray(obj[key])) bad(key, "an array");
  }
  for (const key of ["concept", "lab", "challenge"]) {
    const v = obj[key];
    if (!v || typeof v !== "object" || Array.isArray(v)) bad(key, "an object");
  }
  const blocks = (obj.concept as { blocks?: unknown }).blocks;
  if (!Array.isArray(blocks)) throw new Error(`content: ${source} field "concept.blocks" must be an array, got ${describe(blocks)}`);
  return obj as unknown as Level;
}

function describe(v: unknown): string {
  if (v === null) return "null";
  if (Array.isArray(v)) return "array";
  return typeof v;
}

/** Guard for worlds.json: loud, located failure instead of a TypeError downstream. */
export function parseWorldsIndex(raw: unknown, source = "worlds.json"): WorldsIndex {
  const obj = raw as { worlds?: unknown } | null;
  if (!obj || typeof obj !== "object" || !Array.isArray(obj.worlds)) {
    throw new Error(`content: ${source} must be an object with a "worlds" array`);
  }
  const seen = new Set<string>();
  obj.worlds.forEach((w: unknown, i: number) => {
    const world = w as Record<string, unknown> | null;
    if (!world || typeof world !== "object") throw new Error(`content: ${source} worlds[${i}] is not an object`);
    for (const key of ["id", "folder", "title"]) {
      if (typeof world[key] !== "string" || world[key] === "") {
        throw new Error(`content: ${source} worlds[${i}] is missing string field "${key}"`);
      }
    }
    if (typeof world.order !== "number") throw new Error(`content: ${source} worlds[${i}] ("${String(world.id)}") field "order" must be a number`);
    if (seen.has(world.id as string)) throw new Error(`content: ${source} has duplicate world id "${String(world.id)}"`);
    seen.add(world.id as string);
  });
  return obj as unknown as WorldsIndex;
}

/** Pure sort: world order first (world-01 < … < world-06), then in-world order. */
export function sortLevels(levels: Level[]): Level[] {
  return [...levels].sort((a, b) => {
    if (a.worldId !== b.worldId) return a.worldId < b.worldId ? -1 : 1;
    return a.order - b.order;
  });
}

/* ------------------------------------------------------------------ */
/* Async per-world loading (populates the sync cache)                  */
/* ------------------------------------------------------------------ */

const worldCache = new Map<string, Level[]>();
const worldPending = new Map<string, Promise<Level[]>>();

/**
 * The cache/pending core, parameterised on the module loaders so the
 * retry contract is testable without the real content tree.
 *
 * Failure contract (code-review H-1): a rejected load — a failed chunk
 * fetch, a `parseLevel` throw — must NOT stay in `worldPending`. The
 * first version deleted the pending entry only on success, so one
 * transient failure poisoned the world for the whole session: every
 * later call returned the same rejected promise. Here the rejection
 * handler clears the entry before rethrowing, so the next call starts
 * a fresh load (and the pages' retry affordance can actually work).
 */
export function loadWorldLevelsFrom(
  worldId: string,
  loaders: LazyModules,
): Promise<Level[]> {
  const cached = worldCache.get(worldId);
  if (cached) return Promise.resolve(cached);
  const pending = worldPending.get(worldId);
  if (pending) return pending;
  const promise = Promise.all(
    Object.entries(loaders).map(async ([path, load]) =>
      parseLevel(defaultExport(await load()), path),
    ),
  ).then(
    (levels) => {
      const ids = new Set<string>();
      for (const l of levels) {
        if (ids.has(l.id)) throw new Error(`content: duplicate level id "${l.id}" in ${worldId}`);
        ids.add(l.id);
        if (worldId in WORLD_LEVEL_LOADERS && l.worldId !== worldId) {
          throw new Error(`content: level "${l.id}" declares worldId "${l.worldId}" but was loaded for ${worldId}`);
        }
      }
      const sorted = sortLevels(levels);
      worldCache.set(worldId, sorted);
      worldPending.delete(worldId);
      return sorted;
    },
    (err: unknown) => {
      worldPending.delete(worldId);
      throw err;
    },
  );
  worldPending.set(worldId, promise);
  return promise;
}

/**
 * Whether a world is in the current release's scope. Worlds absent
 * from the index count as published (the pre-releaseStatus default);
 * only an explicit "forthcoming" takes a world out of scope.
 */
export function isPublishedWorld(worldId: string): boolean {
  return getWorld(worldId)?.releaseStatus !== "forthcoming";
}

/**
 * Load one world's level files (its own chunk) and cache them, sorted.
 * Forthcoming worlds resolve [] without touching their chunk — the
 * app renders them locked/uncharted, exactly like worlds whose
 * content does not exist yet.
 */
export function loadWorldLevelsAsync(worldId: string): Promise<Level[]> {
  if (!isPublishedWorld(worldId)) return loadWorldLevelsFrom(worldId, {});
  return loadWorldLevelsFrom(worldId, WORLD_LEVEL_LOADERS[worldId] ?? {});
}

/** Load every published world's levels (their chunks) and cache them, sorted. */
export async function loadLevelsAsync(): Promise<Level[]> {
  const worlds = await Promise.all(Object.keys(WORLD_LEVEL_LOADERS).map(loadWorldLevelsAsync));
  return sortLevels(worlds.flat());
}

/* ------------------------------------------------------------------ */
/* Sync cache-backed accessors                                         */
/* ------------------------------------------------------------------ */

/**
 * All levels loaded so far, sorted by world/order. Empty until the
 * first async load — app code must await `loadWorldLevelsAsync` (or
 * `loadLevelsAsync`) for the worlds it renders.
 */
export function loadLevels(): Level[] {
  return sortLevels([...worldCache.values()].flat());
}

export function loadPublishedLevels(): Level[] {
  return loadLevels().filter((l) => l.status === "published");
}

export function getLevel(id: string): Level | undefined {
  return loadLevels().find((l) => l.id === id);
}

export function levelsForWorld(worldId: string): Level[] {
  return worldCache.get(worldId) ?? [];
}

let cachedWorlds: WorldInfo[] | null = null;

/** The world index (content/worlds.json), sorted by world order. */
export function loadWorlds(): WorldInfo[] {
  if (cachedWorlds) return cachedWorlds;
  const mod = Object.values(worldIndexModules)[0];
  if (!mod) return [];
  const index = parseWorldsIndex(defaultExport(mod));
  cachedWorlds = [...index.worlds].sort((a, b) => a.order - b.order);
  return cachedWorlds;
}

export function getWorld(id: string): WorldInfo | undefined {
  return loadWorlds().find((w) => w.id === id);
}

export function loadPrices(): PricesIndex {
  const mod = Object.values(priceModules)[0];
  if (!mod) return { schemaVersion: 1, prices: [] };
  return defaultExport(mod) as PricesIndex;
}

/**
 * The placement assessment (content/placement.json). Versioned — see the
 * M1-15 migration note on PlacementIndex in types.ts before consuming.
 */
export function loadPlacement(): PlacementIndex {
  const mod = Object.values(placementModules)[0];
  if (!mod) return { schemaVersion: 1, items: [] };
  return defaultExport(mod) as PlacementIndex;
}
