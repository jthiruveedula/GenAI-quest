import { levelsForWorld, loadWorlds } from "../content/loader";
import type { QuestStructure } from "../engine";

/**
 * Build the engine's QuestStructure from content (worlds.json + level
 * files). Shared seam for the shell routes; T8's map/player features
 * should consume this same builder rather than re-deriving structure.
 */
export function buildStructure(): QuestStructure {
  return loadWorlds().map((w) => {
    const levels = levelsForWorld(w.id);
    return {
      worldId: w.id,
      levelIds: levels
        .filter((l) => l.type === "level")
        .sort((a, b) => a.order - b.order)
        .map((l) => l.id),
      bossLevelId: w.bossId,
    };
  });
}
