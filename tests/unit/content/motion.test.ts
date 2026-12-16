/**
 * Motion gate suite — panel R2 (Sound & Motion Craft Finding 1).
 * Runs the same scan as scripts/check-motion.mjs over the real
 * src/labs + src/components trees so `npm test` alone fails if a
 * layout-property animation or the banned `ease-out` easing returns.
 * Detector behaviour is pinned with fixture strings first; the
 * real-tree assertion is the gate itself.
 */

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
// @ts-expect-error — plain-ESM motion core shared with the CLI; no TS types ship with it.
import { MOTION_SCAN_DIRS, listMotionFiles, scanMotionSource, stripComments } from "../../../scripts/lib/motion-core.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");

interface Finding { file: string; line: number; rule: string; message: string }
const scan = (src: string): Finding[] => scanMotionSource(src, "fixture.tsx") as Finding[];
const rules = (src: string): string[] => scan(src).map((f) => f.rule);

describe("motion gate detector (R2 Sound & Motion Finding 1)", () => {
  it("flags a width transition (the shipped sampling-bar violation)", () => {
    const src = `const style = { transition: "width 160ms ease-out" };`;
    expect(rules(src)).toContain("motion-layout-transition");
    expect(rules(src)).toContain("motion-ease-out");
  });

  it("flags WAAPI keyframes that sweep `left` (the shipped marker violation)", () => {
    const src = [
      "el.animate(",
      '  [{ left: "0%", opacity: 0.2 }, { left: "50%", opacity: 1 }],',
      '  { duration: 240, easing: "ease-out" },',
      ");",
    ].join("\n");
    expect(rules(src)).toContain("motion-layout-keyframes");
    expect(rules(src)).toContain("motion-ease-out");
  });

  it("flags a Motion animate prop targeting a layout property", () => {
    const src = `<motion.div animate={{ width: 120, opacity: 1 }} />`;
    expect(rules(src)).toContain("motion-layout-keyframes");
  });

  it("flags transition-property naming a layout property", () => {
    const src = `.bar { transition-property: margin-top; }`;
    expect(rules(src)).toContain("motion-layout-transition");
  });

  it("accepts the Honest Draw: transform sweep, linear, 180 ms", () => {
    const src = [
      "el.animate(",
      '  [{ transform: "translateX(0%)" }, { transform: "translateX(50%)" }],',
      '  { duration: 180, easing: "linear" },',
      ");",
      'const bar = { transition: "transform 200ms cubic-bezier(0.22, 0.8, 0.24, 1)" };',
    ].join("\n");
    expect(scan(src)).toEqual([]);
  });

  it("accepts static layout values — only ANIMATION is gated", () => {
    const src = `const style = { left: 2 + tick.slot * 5, width: "60%", marginTop: 8 };`;
    expect(scan(src)).toEqual([]);
  });

  it("ignores banned words inside comments (the vocabulary module documents them)", () => {
    const src = [
      "/** The shipped `width`/`left` ease-out animations violated M1-18. */",
      "// never ease-out here",
      'const t = { transition: "transform 200ms linear" };',
    ].join("\n");
    expect(scan(src)).toEqual([]);
    expect(stripComments(src)).not.toContain("ease-out");
  });
});

describe("motion gate — real tree", () => {
  const files: string[] = (MOTION_SCAN_DIRS as string[]).flatMap(
    (dir) => listMotionFiles(ROOT, dir) as string[],
  );

  it("scans the labs and components trees (gate is not vacuous)", () => {
    expect(files.length).toBeGreaterThan(10);
    expect(files.some((f) => f.endsWith("sampling/SamplingLab.tsx"))).toBe(true);
  });

  it("no layout-property animation and no ease-out anywhere in labs/components", () => {
    const findings = files.flatMap((rel) =>
      scanMotionSource(readFileSync(join(ROOT, rel), "utf8"), rel) as Finding[],
    );
    expect(findings).toEqual([]);
  });
});

describe("motion gate — gsap rules", () => {
  const scan = (s: string) => scanMotionSource(s, "x.tsx") as { rule: string }[];
  it("allows gsap transform/opacity", () => {
    expect(scan('gsap.to(el, { x: 10, opacity: 1, duration: 0.2 });')).toEqual([]);
  });
  it("flags gsap layout tweens", () => {
    expect(scan('gsap.to(el, { width: 100 });').map((f) => f.rule)).toEqual(["motion-gsap-layout"]);
  });
  it("flags files importing both engines", () => {
    const src = 'import gsap from "gsap";\nimport { motion } from "motion/react";';
    expect(scan(src).map((f) => f.rule)).toEqual(["motion-dual-engine"]);
  });
});
