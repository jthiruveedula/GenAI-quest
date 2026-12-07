/**
 * Level 0 discoveries (M1-T10 / panel M1-5): the six input classes
 * the "break the tokenizer" playground stamps.
 */

import { describe, expect, it } from "vitest";
import { detectDiscoveries } from "../../../src/features/level0/discoveries";

describe("detectDiscoveries", () => {
  it("plain prose discovers nothing", () => {
    expect(detectDiscoveries("the quick brown fox")).toEqual([]);
    expect(detectDiscoveries("")).toEqual([]);
  });

  it("stamps emoji", () => {
    expect(detectDiscoveries("I love pizza 🍕")).toContain("emoji");
  });

  it("stamps non-Latin scripts but not accented Latin", () => {
    expect(detectDiscoveries("Привет, мир")).toContain("non-latin");
    expect(detectDiscoveries("Bonjour, je voudrais un café")).not.toContain(
      "non-latin",
    );
    expect(detectDiscoveries("こんにちは")).toContain("non-latin");
  });

  it("stamps code and numbers", () => {
    const found = detectDiscoveries("def tokenize(text): return text.split()");
    expect(found).toContain("code");
    expect(detectDiscoveries("there are 42 tokens")).toContain("numbers");
  });

  it("stamps ALL CAPS runs and repeated letters", () => {
    expect(detectDiscoveries("NASA said YES")) .toContain("caps");
    expect(detectDiscoveries("sooo hungry")).toContain("repeated");
    expect(detectDiscoveries("I am fine")).not.toContain("caps");
  });

  it("one wild sentence can stamp several at once", () => {
    const found = detectDiscoveries("WOW!!! 100% 🚀🚀");
    expect(found).toContain("caps");
    expect(found).toContain("numbers");
    expect(found).toContain("emoji");
  });
});
