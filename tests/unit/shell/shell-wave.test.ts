/**
 * Shell wave (R2) pins — Builder A.
 *
 * Source-level drift guards in the spirit of the motion gate suite:
 * the ruled spring must be IMPORTED by the header (never restated),
 * the cinematic frame/direction CSS must exist, the territory data
 * must be in worlds.json verbatim (Narrative F1/F2), the deploy
 * workflow must be release-tag-only, and the tokenizer files must be
 * precached public assets. Plus pure-function tests for the
 * nav-direction rule and the settings.sound storage backfill.
 */

import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  resolveNavDirection,
  targetPathname,
} from "../../../src/components/nav-direction";
import {
  createFreshProgress,
  normalizeProgress,
} from "../../../src/storage/progress";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const read = (rel: string): string => readFileSync(join(ROOT, rel), "utf8");

describe("The Press — one true spring (Sound & Motion Finding 2)", () => {
  const header = read("src/components/Header.tsx");

  it("the header imports PRESS_SPRING from the labs motion module", () => {
    expect(header).toContain('import { PRESS_SPRING } from "../labs/motion"');
    expect(header).toContain("stiffness: PRESS_SPRING.stiffness");
    expect(header).toContain("damping: PRESS_SPRING.damping");
    expect(header).toContain("mass: PRESS_SPRING.mass");
  });

  it("the header restates NO spring numbers (the 320/17 boing cannot return)", () => {
    expect(header).not.toMatch(/stiffness:\s*\d/);
    expect(header).not.toMatch(/damping:\s*\d/);
    expect(header).not.toMatch(/mass:\s*\d/);
  });

  it("the ruled values live in exactly one module, with the damping ladder", async () => {
    const motion = await import("../../../src/labs/motion");
    expect(motion.PRESS_SPRING.stiffness).toBe(380);
    expect(motion.PRESS_SPRING.damping).toBe(26);
    expect(motion.PRESS_SPRING.mass).toBe(0.9);
    expect(motion.pressSpringForWorld(1).damping).toBe(22);
    expect(motion.pressSpringForWorld(2).damping).toBe(24);
    expect(motion.pressSpringForWorld(5).damping).toBe(30);
    expect(motion.pressSpringForWorld(6).damping).toBe(37);
  });
});

describe("Cinematic F1/F2 — frame and directional cuts", () => {
  const tokens = read("src/styles/tokens.css");
  const header = read("src/components/Header.tsx");

  it("the header carries the view-transition name class", () => {
    expect(header).toContain("gq-shell-header");
    expect(tokens).toContain("view-transition-name: gq-header");
    expect(tokens).toContain("::view-transition-group(gq-header)");
  });

  it("the return cut settles from −6 px under data-nav=back", () => {
    expect(tokens).toContain('html[data-nav="back"] ::view-transition-new(root)');
    expect(tokens).toContain("@keyframes gq-vt-in-back");
    expect(tokens).toContain("translateY(-6px)");
    // …and the forward cut still rises from +6 px.
    expect(tokens).toContain("translateY(6px)");
  });
});

describe("nav direction — the dumb, total rule (Cinematic F2)", () => {
  it("the map is always a return", () => {
    expect(resolveNavDirection("/", "/world/world-01/level/w1-l1")).toBe("back");
    expect(resolveNavDirection("/", "/")).toBe("back");
  });

  it("ancestor routes are returns; descendants and siblings are forward", () => {
    expect(resolveNavDirection("/world/world-01", "/world/world-01/level/w1-l1")).toBe("back");
    expect(resolveNavDirection("/world/world-01/level/w1-l1", "/world/world-01")).toBe("forward");
    expect(resolveNavDirection("/world/world-02", "/world/world-01")).toBe("forward");
    expect(resolveNavDirection("/placement", "/")).toBe("forward");
  });

  it("an explicit direction always wins", () => {
    expect(resolveNavDirection("/", "/profile", "forward")).toBe("forward");
    expect(resolveNavDirection("/placement", "/", "back")).toBe("back");
  });

  it("targetPathname strips query/hash and trailing slashes", () => {
    expect(targetPathname("/world/world-01/?x=1#y")).toBe("/world/world-01");
    expect(targetPathname({ pathname: "/profile" })).toBe("/profile");
    expect(targetPathname("/")).toBe("/");
  });
});

describe("--on-xp token (panel M1-3 follow-up)", () => {
  const tokens = read("src/styles/tokens.css");

  it("is defined as the neutral ink in BOTH themes", () => {
    const occurrences = tokens.match(/--on-xp:\s*#191a24/gi) ?? [];
    expect(occurrences).toHaveLength(2);
  });
});

describe("territory data (Narrative F1/F2)", () => {
  interface WorldRow {
    id: string;
    territoryName?: string;
    surveyQuestion?: string;
    expeditionBrief?: string;
  }
  const worlds = (JSON.parse(read("content/worlds.json")) as { worlds: WorldRow[] }).worlds;

  it("all six worlds carry a territory name and a survey question", () => {
    expect(worlds.map((w) => w.territoryName)).toEqual([
      "The Token Coast",
      "The Script Terraces",
      "The Vector Archipelago",
      "The Toolworks Highlands",
      "The Observatory Plateau",
      "The Deep Latent",
    ]);
    for (const w of worlds) {
      expect(w.surveyQuestion, w.id).toBeTruthy();
    }
    expect(worlds[0].surveyQuestion).toBe("What is this thing, really?");
  });

  it("World 1 carries the Expedition Brief, verbatim, in three lines", () => {
    expect(worlds[0].expeditionBrief?.split("\n")).toEqual([
      "Someone built a machine that talks. No one has a complete map of how it works — the territory is real, but most of it is uncharted.",
      "You're the cartographer. Six territories, one route: chart each machine as you find it, prove each survey at its Gatekeeper, and ink the atlas yourself.",
      "Every Grand Cartographer started as a Novice Mapper with an empty chart. This one is yours.",
    ]);
  });

  it("the map no longer hard-codes territory names — it reads the data", () => {
    const map = read("src/routes/MapHome.tsx");
    expect(map).not.toContain("TERRITORY");
    expect(map).toContain("world.territoryName");
    expect(map).toContain("world.surveyQuestion");
    expect(map).toContain("expeditionBrief");
  });
});

describe("settings.sound storage backfill (Finding 5)", () => {
  const now = new Date("2026-12-06T00:00:00.000Z");

  it("fresh saves start with sound off", () => {
    expect(createFreshProgress(now).settings.sound).toBe("off");
  });

  it("a pre-R2 save without the field is filled with off, not migrated", () => {
    const raw = JSON.parse(JSON.stringify(createFreshProgress(now))) as Record<string, unknown>;
    delete (raw.settings as Record<string, unknown>).sound;
    expect(normalizeProgress(raw, now)?.settings.sound).toBe("off");
  });

  it("only the explicit opt-in survives normalisation", () => {
    const on = JSON.parse(JSON.stringify(createFreshProgress(now))) as Record<string, unknown>;
    (on.settings as Record<string, unknown>).sound = "on";
    expect(normalizeProgress(on, now)?.settings.sound).toBe("on");
    const junk = JSON.parse(JSON.stringify(createFreshProgress(now))) as Record<string, unknown>;
    (junk.settings as Record<string, unknown>).sound = "loud";
    expect(normalizeProgress(junk, now)?.settings.sound).toBe("off");
  });
});

describe("release-tag deploy (workflow)", () => {
  const ci = read(".github/workflows/ci.yml");

  it("deploys only for a published v* release — a bare push to main never deploys", () => {
    expect(ci).toContain("release:");
    expect(ci).toContain("types: [published]");
    // Tag-ref path (works if the github-pages environment ever allows tags).
    expect(ci).toContain(
      "(github.event_name == 'release' && startsWith(github.ref, 'refs/tags/v'))",
    );
    // Branch-ref path: the deploy may execute on a push run ONLY through
    // the release gate (latest published release tag == v<package.json
    // version>) — the environment allows only the main branch ref.
    expect(ci).toContain("release-gate:");
    expect(ci).toContain("releases/latest");
    expect(ci).toContain(
      "(github.event_name == 'push' && needs.release-gate.outputs.deploy == 'true')",
    );
    // No ungated push deploy anywhere.
    expect(ci).not.toContain("github.event_name == 'push' && github.ref == 'refs/heads/main'");
  });
});

describe("M1-14 — the install ask has exactly one prompt moment", () => {
  const card = read("src/components/InstallCard.tsx");
  const map = read("src/routes/MapHome.tsx");
  const profile = read("src/routes/ProfilePage.tsx");
  const bossPrompt = read("src/features/profile/FirstBossSavePrompt.tsx");

  it("the map never mounts the install card (no prompt after any level)", () => {
    expect(map).not.toContain("InstallCard");
  });

  it("the card itself carries no progress-based auto-trigger", () => {
    expect(card).not.toContain("anyCompleted");
    expect(card).not.toContain("alwaysShow");
    expect(card).not.toContain('status === "completed"');
    expect(card).not.toContain("useProgress");
  });

  it("the card's one home is Profile, rendered unconditionally", () => {
    expect(profile).toContain("<InstallCard />");
  });

  it("the ruled prompt moment is the boss flow's win-framed prompt", () => {
    expect(bossPrompt).toContain("You charted a world.");
    expect(read("src/pages/BossPlayerPage.tsx")).toContain(
      "FirstBossSavePrompt",
    );
  });
});

describe("tokenizer delivery (T9 follow-up; perf Finding 1 policy)", () => {
  it("the files live under public/tokenizer/ (never in src)", () => {
    expect(existsSync(join(ROOT, "public/tokenizer/gpt2-tokenizer.json"))).toBe(true);
    expect(existsSync(join(ROOT, "public/tokenizer/bert-tokenizer.json"))).toBe(true);
    expect(existsSync(join(ROOT, "src/labs/tokenizer/assets"))).toBe(false);
  });

  it("the tokenizers are runtime-cached CacheFirst, NOT precached", () => {
    const config = read("vite.config.ts");
    // The precache glob must not carry them (82% of the old precache).
    expect(config).not.toContain("'tokenizer/*.json'");
    // The CacheFirst runtime route replaces it.
    expect(config).toContain("genai-quest-tokenizers-v1");
    expect(config).toContain("tokenizer\\/.+\\.json");
  });

  it("the engine resolves them against the app base path", () => {
    const engine = read("src/labs/tokenizer/tokenizerEngine.ts");
    expect(engine).toContain("import.meta.env.BASE_URL");
    expect(engine).toContain("tokenizer/gpt2-tokenizer.json");
    expect(engine).not.toContain("./assets/");
  });
});

describe("fix loop — shell/perf (perf review + panel R3)", () => {
  it("F6 re-lighting: contour opacity is a themed token, consumed by .contour", () => {
    const tokens = read("src/styles/tokens.css");
    expect(tokens).toContain("--contour-opacity: 0.07");
    expect(tokens).toContain("--contour-opacity: 0.045");
    expect(tokens).toContain("opacity: var(--contour-opacity)");
    // The ::before rule itself must not hard-code the old fixed value.
    expect(tokens).not.toMatch(/\.contour::before\s*\{[^}]*opacity:\s*0\.07/);
  });

  it("the Header comment states the measured Motion cost, not the stale stub figure", () => {
    const header = read("src/components/Header.tsx");
    // The original claim ("keeps this at ~4.6 KB gz") must never return;
    // the corrected comment carries the measured runtime cost instead.
    expect(header).not.toContain("keeps this at ~4.6 KB gz");
    expect(header).toContain("~34 KB gz");
  });

  it("the latin display subset is preloaded under its stable emitted name", () => {
    const html = read("index.html");
    expect(html).toContain('rel="preload"');
    expect(html).toContain('as="font"');
    expect(html).toContain("/GenAI-quest/assets/space-grotesk-latin.woff2");
    const config = read("vite.config.ts");
    expect(config).toContain("space-grotesk-latin.woff2");
    expect(config).toContain("genai-quest-fonts-v1");
  });

  it("F4 establishing shot: the current waypoint carries the anchor + scroll-margin class", () => {
    const map = read("src/routes/MapHome.tsx");
    expect(map).toContain("current-waypoint");
    expect(map).toContain("gq-map-anchor");
    expect(map).toContain("mapAnchorFired");
    const tokens = read("src/styles/tokens.css");
    expect(tokens).toContain(".gq-map-anchor");
    expect(tokens).toContain("scroll-margin-top");
  });
});
