/**
 * Content loader — GenAI Quest M1-T5 (architecture §5.1).
 *
 * Discovers level files by glob: adding a level = adding one JSON file
 * under content/worlds/<world-folder>/, nothing else. Files arrive
 * AJV-validated by `npm run validate` at build time; the guard here is a
 * light structural check so a malformed file fails loudly in dev instead
 * of rendering garbage. Sorting is by world order, then `order` in-world
 * (bosses carry the max order, so they sort last — validated in §5.4).
 */

import type { Level, PricesIndex, WorldInfo, WorldsIndex } from "./types";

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
      options: { eager: true },
    ) => Record<string, unknown>;
  }
}

function defaultExport(mod: unknown): unknown {
  if (mod && typeof mod === "object" && "default" in mod) {
    return (mod as { default: unknown }).default;
  }
  return mod;
}

const levelModules = import.meta.glob("../../content/worlds/**/*.json", { eager: true });
const worldIndexModules = import.meta.glob("../../content/worlds.json", { eager: true });
const priceModules = import.meta.glob("../../content/prices.json", { eager: true });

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
  return obj as unknown as Level;
}

/** Pure sort: world order first (world-01 < … < world-06), then in-world order. */
export function sortLevels(levels: Level[]): Level[] {
  return [...levels].sort((a, b) => {
    if (a.worldId !== b.worldId) return a.worldId < b.worldId ? -1 : 1;
    return a.order - b.order;
  });
}

let cachedLevels: Level[] | null = null;

/** All level + boss files on disk, sorted by world/order. */
export function loadLevels(): Level[] {
  if (cachedLevels) return cachedLevels;
  const levels = Object.entries(levelModules).map(([path, mod]) =>
    parseLevel(defaultExport(mod), path),
  );
  cachedLevels = sortLevels(levels);
  return cachedLevels;
}

export function loadPublishedLevels(): Level[] {
  return loadLevels().filter((l) => l.status === "published");
}

export function getLevel(id: string): Level | undefined {
  return loadLevels().find((l) => l.id === id);
}

export function levelsForWorld(worldId: string): Level[] {
  return loadLevels().filter((l) => l.worldId === worldId);
}

let cachedWorlds: WorldInfo[] | null = null;

/** The world index (content/worlds.json), sorted by world order. */
export function loadWorlds(): WorldInfo[] {
  if (cachedWorlds) return cachedWorlds;
  const mod = Object.values(worldIndexModules)[0];
  if (!mod) return [];
  const index = defaultExport(mod) as WorldsIndex;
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
