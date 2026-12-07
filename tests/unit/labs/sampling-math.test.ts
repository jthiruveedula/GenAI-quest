import { describe, expect, it } from "vitest";
import {
  computeDistribution,
  DEFAULT_CANDIDATES,
  drawHistogram,
  drawToken,
  keptTokens,
  softmax,
} from "../../../src/labs/sampling/samplingMath";

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

describe("softmax", () => {
  it("sums to 1 and preserves order", () => {
    const p = softmax([3.1, 2.4, 1.9, -1.6]);
    expect(sum(p)).toBeCloseTo(1, 10);
    expect(p[0]).toBeGreaterThan(p[1]);
    expect(p[1]).toBeGreaterThan(p[3]);
  });

  it("temperature < 1 sharpens, > 1 flattens", () => {
    const cold = softmax([2, 1, 0], 0.5);
    const plain = softmax([2, 1, 0], 1);
    const hot = softmax([2, 1, 0], 2);
    expect(cold[0]).toBeGreaterThan(plain[0]);
    expect(hot[0]).toBeLessThan(plain[0]);
    expect(sum(cold)).toBeCloseTo(1, 10);
    expect(sum(hot)).toBeCloseTo(1, 10);
  });

  it("is numerically stable for large logits", () => {
    const p = softmax([1000, 999]);
    expect(p.every(Number.isFinite)).toBe(true);
    expect(sum(p)).toBeCloseTo(1, 10);
  });
});

describe("computeDistribution", () => {
  it("ranks by logit and renormalises to 1 with no filters", () => {
    const d = computeDistribution(DEFAULT_CANDIDATES, { temperature: 1, topK: 0, topP: 1 });
    expect(d[0].token).toBe(" mat");
    expect(sum(d.map((e) => e.probability))).toBeCloseTo(1, 10);
    expect(d.every((e) => !e.filteredOut)).toBe(true);
    expect(d[d.length - 1].cumulative).toBeCloseTo(1, 10);
  });

  it("top-k keeps exactly k and renormalises the kept set", () => {
    const d = computeDistribution(DEFAULT_CANDIDATES, { temperature: 1, topK: 3, topP: 1 });
    const kept = d.filter((e) => !e.filteredOut);
    expect(kept.map((e) => e.token)).toEqual([" mat", " floor", " roof"]);
    expect(sum(kept.map((e) => e.probability))).toBeCloseTo(1, 10);
    expect(d.filter((e) => e.filteredOut).every((e) => e.probability === 0)).toBe(true);
  });

  it("top-p fences the tail, keeping the threshold-crossing token", () => {
    const kept = keptTokens(DEFAULT_CANDIDATES, { temperature: 1, topK: 0, topP: 0.5 });
    // " mat" alone is ~0.47 at T=1; " floor" crosses 0.5 and is kept.
    expect(kept).toEqual([" mat", " floor"]);
    const d = computeDistribution(DEFAULT_CANDIDATES, { temperature: 1, topK: 0, topP: 0.5 });
    expect(sum(d.map((e) => e.probability))).toBeCloseTo(1, 10);
  });

  it("temperature changes the top-p kept set (filters apply after scaling)", () => {
    const hot = keptTokens(DEFAULT_CANDIDATES, { temperature: 2, topK: 0, topP: 0.5 });
    expect(hot.length).toBeGreaterThan(2);
  });
});

describe("seeded draws (never Math.random)", () => {
  it("the same seed + distribution always draws the same token", () => {
    const d = computeDistribution(DEFAULT_CANDIDATES, { temperature: 1, topK: 0, topP: 1 });
    const a = drawToken(d, "w1-l6");
    const b = drawToken(d, "w1-l6");
    expect(a).not.toBeNull();
    expect(a?.token).toBe(b?.token);
    expect(a?.uniform).toBe(b?.uniform);
  });

  it("a probability-1 distribution always draws its only token", () => {
    const d = computeDistribution(DEFAULT_CANDIDATES, { temperature: 1, topK: 1, topP: 1 });
    for (const seed of ["a", "b", "c", 42]) {
      expect(drawToken(d, seed)?.token).toBe(" mat");
    }
  });

  it("histograms are reproducible and sum to the draw count", () => {
    const h1 = drawHistogram(DEFAULT_CANDIDATES, { temperature: 0.7, topK: 0, topP: 1 }, "seed-1", 200);
    const h2 = drawHistogram(DEFAULT_CANDIDATES, { temperature: 0.7, topK: 0, topP: 1 }, "seed-1", 200);
    expect(h1).toEqual(h2);
    expect(Object.values(h1).reduce((a, b) => a + b, 0)).toBe(200);
    // At T=0.7 the top token should dominate the histogram.
    const top = Object.entries(h1).sort((a, b) => b[1] - a[1])[0];
    expect(top[0]).toBe(" mat");
    expect(top[1]).toBeGreaterThan(100);
  });
});
