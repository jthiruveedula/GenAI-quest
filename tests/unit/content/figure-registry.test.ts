/**
 * Figure registry invariants (content side): the figureIds the content
 * validator parses out of src/components/figures/registry.ts are exactly
 * the registry the app renders from; every figure block in the real
 * content tree names a registered figure, and every registered figure is
 * used; and the release-mode validator run, given the real registry,
 * raises no figure finding at all.
 */

import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
// @ts-expect-error — plain-ESM validation core shared with the CLI; no TS types ship with it.
import { parseRegisteredFigures, parseRegisteredLabs, validateAll } from "../../../scripts/lib/content-core.mjs";
import { REGISTERED_FIGURE_IDS } from "../../../src/components/figures/registry";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const registrySource = readFileSync(join(ROOT, "src", "components", "figures", "registry.ts"), "utf8");

type LevelFile = { data: unknown; file: string; folder: string };
type Finding = { rule: string; message: string };

/** Every level file on disk, shaped as the CLI hands them to validateAll. */
function loadLevelFiles(): LevelFile[] {
  const levels: LevelFile[] = [];
  const worldsDir = join(ROOT, "content", "worlds");
  for (const folder of readdirSync(worldsDir)) {
    for (const name of readdirSync(join(worldsDir, folder))) {
      if (!name.endsWith(".json")) continue;
      levels.push({ data: JSON.parse(readFileSync(join(worldsDir, folder, name), "utf8")), file: `content/worlds/${folder}/${name}`, folder });
    }
  }
  return levels;
}

/** Every figure block in the given level files, with the file it sits in. */
function figureBlocksIn(levels: LevelFile[]): { file: string; figureId: string }[] {
  const found: { file: string; figureId: string }[] = [];
  for (const { data, file } of levels) {
    const blocks = (data as { concept?: { blocks?: { kind?: string; figureId?: string }[] } }).concept?.blocks ?? [];
    for (const b of blocks) {
      if (b.kind === "figure" && typeof b.figureId === "string") found.push({ file, figureId: b.figureId });
    }
  }
  return found;
}

describe("figure registry (validator, app and content agree)", () => {
  it("the validator parses exactly the figureIds the app registers, in registry order", () => {
    expect(parseRegisteredFigures(registrySource)).toEqual([...REGISTERED_FIGURE_IDS]);
  });

  it("registers the seven concept figures", () => {
    expect([...REGISTERED_FIGURE_IDS].sort()).toEqual([
      "exemplar-bench",
      "next-token-dial",
      "prompt-bench",
      "roulette-wheel",
      "sorting-machine",
      "switchboard",
      "workbench",
    ]);
  });

  it("every figure block in the content tree is registered, and every registered figure is used", () => {
    const blocks = figureBlocksIn(loadLevelFiles());
    expect(blocks.length).toBeGreaterThan(0);
    expect(blocks.filter((b) => !REGISTERED_FIGURE_IDS.includes(b.figureId))).toEqual([]);
    expect([...new Set(blocks.map((b) => b.figureId))].sort()).toEqual([...REGISTERED_FIGURE_IDS].sort());
  });

  it("the release gate with the real figure registry raises no figure finding", () => {
    // Mirror the CLI (scripts/validate-content.mjs): every level file on
    // disk, the real lab and figure registries, release mode on.
    const worlds = JSON.parse(readFileSync(join(ROOT, "content", "worlds.json"), "utf8"));
    const prices = JSON.parse(readFileSync(join(ROOT, "content", "prices.json"), "utf8"));
    const placement = JSON.parse(readFileSync(join(ROOT, "content", "placement.json"), "utf8"));
    const levels = loadLevelFiles();
    expect(levels).toHaveLength(54);
    const registeredLabs = parseRegisteredLabs(readFileSync(join(ROOT, "src", "labs", "registry.ts"), "utf8"));
    const knownFigures = parseRegisteredFigures(registrySource);
    const result = validateAll({ worlds, prices, placement, levels }, { release: true, registeredLabs, knownFigures }) as {
      errors: Finding[];
      warnings: Finding[];
    };
    expect(result.errors).toEqual([]);
    expect([...result.errors, ...result.warnings].filter((f) => f.rule.startsWith("figure-"))).toEqual([]);
  }, 30_000); // full 54-file run exceeds the 5 s default timeout
});
