/**
 * The committed-prediction record (v1.0.1 defect 4): engine write +
 * storage repair. The record is a calibration artefact — it must
 * never move XP, never change a pass condition, and a malformed one
 * in a save must repair to null rather than reject the save.
 */

import { describe, expect, it } from "vitest";
import { getLevelState, recordPrediction } from "../../../src/engine";
import { createFreshProgress, normalizeProgress, type ProgressV1 } from "../../../src/storage/progress";

const NOW = "2026-12-07T00:00:00.000Z";
const createInitialProgress = (nowIso: string): ProgressV1 => createFreshProgress(new Date(nowIso));

describe("recordPrediction", () => {
  it("stores the committed call on the level state and pays no XP", () => {
    const p0 = createInitialProgress(NOW);
    const p1 = recordPrediction(p0, "w1-l1", 0, true);
    expect(getLevelState(p1, "w1-l1").prediction).toEqual({ answer: 0, passed: true });
    expect(p1.xp.total).toBe(p0.xp.total);
    expect(getLevelState(p1, "w1-l1").challengePassed).toBe(false);
  });

  it("a deliberate re-predict overwrites the record (latest call wins)", () => {
    const p0 = createInitialProgress(NOW);
    const p1 = recordPrediction(p0, "w1-l1", 0, true);
    const p2 = recordPrediction(p1, "w1-l1", 2, false);
    expect(getLevelState(p2, "w1-l1").prediction).toEqual({ answer: 2, passed: false });
  });

  it("rejects a non-finite answer without touching the save", () => {
    const p0 = createInitialProgress(NOW);
    expect(recordPrediction(p0, "w1-l1", Number.NaN, true)).toBe(p0);
  });

  it("never writes a key that could reach an object prototype", () => {
    const p0 = createInitialProgress(NOW);
    for (const id of ["__proto__", "constructor", "prototype"]) {
      expect(recordPrediction(p0, id, 0, true)).toBe(p0);
    }
  });
});

describe("normalizeProgress — prediction fill/repair (§6.4)", () => {
  const withLevel = (prediction: unknown) => ({
    ...createInitialProgress(NOW),
    levels: {
      "w1-l1": { ...getLevelState(createInitialProgress(NOW), "w1-l1"), prediction },
    },
  });

  it("keeps a well-formed record", () => {
    const p = normalizeProgress(withLevel({ answer: 1, passed: false }), new Date(NOW));
    expect(p.levels["w1-l1"]?.prediction).toEqual({ answer: 1, passed: false });
  });

  it("an older save without the field is filled with null", () => {
    const raw = JSON.parse(JSON.stringify(withLevel(undefined))) as {
      levels: Record<string, Record<string, unknown>>;
    };
    delete raw.levels["w1-l1"]!.prediction;
    const p = normalizeProgress(raw, new Date(NOW));
    expect(p.levels["w1-l1"]?.prediction).toBeNull();
  });

  it("a malformed record repairs to null, the save survives", () => {
    for (const bad of ["yes", 42, { answer: "0", passed: true }, { answer: 0 }, null]) {
      const p = normalizeProgress(withLevel(bad), new Date(NOW));
      expect(p.levels["w1-l1"]?.prediction).toBeNull();
    }
  });
});
