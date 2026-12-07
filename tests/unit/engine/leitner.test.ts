import { describe, expect, it } from "vitest";
import { createFreshProgress } from "../../../src/storage/progress";
import type { ProgressV1 } from "../../../src/storage/progress";
import {
  LEITNER_INTERVAL_DAYS,
  dueConceptCount,
  dueConcepts,
  isConceptDue,
  isOpenerSourceCharted,
  recordOpenerOutcome,
  seedLeitnerConcepts,
  shouldPresentOpener,
} from "../../../src/engine/leitner";
import { REVIEW_BONUS_XP, completeLab } from "../../../src/engine/xp";

const fresh = (): ProgressV1 => createFreshProgress(new Date("2026-12-06T12:00:00.000Z"));

describe("leitner: seeding (§7.8 — concepts enter on first pass)", () => {
  it("new concepts enter at box 1, due tomorrow; re-seeding never resets a box", () => {
    let p = seedLeitnerConcepts(fresh(), ["tokens", "bpe"], "2026-12-06");
    expect(p.leitner["tokens"]).toEqual({
      box: 1,
      dueOn: "2026-12-07",
      lastReviewedOn: null,
      lastBonusOn: null,
    });
    expect(p.leitner["bpe"].box).toBe(1);
    // Promote tokens, then re-seed (a level re-pass): state is kept.
    p = recordOpenerOutcome(p, "tokens", true, "2026-12-07").progress;
    expect(p.leitner["tokens"].box).toBe(2);
    const reseeded = seedLeitnerConcepts(p, ["tokens", "sampling"], "2026-12-08");
    expect(reseeded.leitner["tokens"].box).toBe(2);
    expect(reseeded.leitner["sampling"].box).toBe(1);
    // Seeding only already-tracked tags is a no-op (same reference).
    expect(seedLeitnerConcepts(p, ["tokens"], "2026-12-08")).toBe(p);
  });

  it("seeding across a month boundary: Jan 31 enters due Feb 1", () => {
    const p = seedLeitnerConcepts(fresh(), ["tokens"], "2026-01-31");
    expect(p.leitner["tokens"].dueOn).toBe("2026-02-01");
  });
});

describe("leitner: due calculation", () => {
  it("due exactly on dueOn counts as due; the day before does not", () => {
    const p = seedLeitnerConcepts(fresh(), ["tokens"], "2026-12-06"); // due 2026-12-07
    const entry = p.leitner["tokens"];
    expect(isConceptDue(entry, "2026-12-06")).toBe(false);
    expect(isConceptDue(entry, "2026-12-07")).toBe(true);
    expect(isConceptDue(entry, "2026-12-25")).toBe(true);
    expect(dueConcepts(p, "2026-12-06")).toEqual([]);
    expect(dueConcepts(p, "2026-12-07")).toEqual(["tokens"]);
  });

  it("dueConcepts is deterministic: most-overdue first, tag order breaks ties", () => {
    let p = fresh();
    p = {
      ...p,
      leitner: {
        zebra: { box: 1, dueOn: "2026-12-01", lastReviewedOn: null, lastBonusOn: null },
        apple: { box: 2, dueOn: "2026-12-01", lastReviewedOn: null, lastBonusOn: null },
        mango: { box: 1, dueOn: "2026-11-20", lastReviewedOn: null, lastBonusOn: null },
        later: { box: 1, dueOn: "2027-01-01", lastReviewedOn: null, lastBonusOn: null },
      },
    };
    expect(dueConcepts(p, "2026-12-06")).toEqual(["mango", "apple", "zebra"]);
  });
});

describe("leitner: opener outcomes (§7.8 + M1-6)", () => {
  it("correct promotes one box and reschedules by the NEW box's interval", () => {
    let p = seedLeitnerConcepts(fresh(), ["tokens"], "2026-12-06");
    const out = recordOpenerOutcome(p, "tokens", true, "2026-12-07");
    p = out.progress;
    expect(out.box).toBe(2);
    expect(p.leitner["tokens"].dueOn).toBe("2026-12-10"); // +3d, box 2's interval
    expect(p.leitner["tokens"].lastReviewedOn).toBe("2026-12-07");
  });

  it("promotion caps at box 5 with the 30-day interval", () => {
    let p = fresh();
    p = {
      ...p,
      leitner: {
        tokens: { box: 5, dueOn: "2026-12-01", lastReviewedOn: null, lastBonusOn: null },
      },
    };
    const out = recordOpenerOutcome(p, "tokens", true, "2026-12-06");
    expect(out.box).toBe(5);
    expect(out.progress.leitner["tokens"].dueOn).toBe("2027-01-05"); // +30d across the year edge
  });

  it("the interval ladder keeps §7.8's anchors: box 1 = 1d, box 3 = 7d, box 5 = 30d", () => {
    expect(LEITNER_INTERVAL_DAYS[1]).toBe(1);
    expect(LEITNER_INTERVAL_DAYS[3]).toBe(7);
    expect(LEITNER_INTERVAL_DAYS[5]).toBe(30);
  });

  it("correct pays the 5 XP review bonus — once per concept per day", () => {
    const seeded = seedLeitnerConcepts(fresh(), ["tokens", "bpe"], "2026-12-06");
    const first = recordOpenerOutcome(seeded, "tokens", true, "2026-12-07");
    expect(first.bonusAwarded).toBe(true);
    expect(first.xpAwarded).toBe(REVIEW_BONUS_XP);
    expect(first.progress.xp).toBe(REVIEW_BONUS_XP);
    expect(first.progress.lifetimeXp).toBe(REVIEW_BONUS_XP);
    // Same concept, same day (a second surface): promotes, but no second bonus.
    const second = recordOpenerOutcome(first.progress, "tokens", true, "2026-12-07");
    expect(second.bonusAwarded).toBe(false);
    expect(second.xpAwarded).toBe(0);
    expect(second.progress.xp).toBe(REVIEW_BONUS_XP);
    // A different concept the same day earns its own bonus.
    const other = recordOpenerOutcome(second.progress, "bpe", true, "2026-12-07");
    expect(other.bonusAwarded).toBe(true);
    // And the same concept on a LATER day earns again.
    const nextDay = recordOpenerOutcome(other.progress, "tokens", true, "2026-12-08");
    expect(nextDay.bonusAwarded).toBe(true);
    expect(nextDay.progress.xp).toBe(REVIEW_BONUS_XP * 3);
  });

  it("wrong demotes one box (floor 1), due tomorrow, no penalty and no bonus", () => {
    let p = fresh();
    p = {
      ...p,
      xp: 100,
      lifetimeXp: 100,
      leitner: {
        tokens: { box: 3, dueOn: "2026-12-01", lastReviewedOn: "2026-11-24", lastBonusOn: "2026-11-24" },
        bpe: { box: 1, dueOn: "2026-12-01", lastReviewedOn: null, lastBonusOn: null },
      },
    };
    const out = recordOpenerOutcome(p, "tokens", false, "2026-12-06");
    expect(out.box).toBe(2);
    expect(out.xpAwarded).toBe(0);
    expect(out.progress.xp).toBe(100); // untouched
    expect(out.progress.leitner["tokens"].dueOn).toBe("2026-12-07");
    expect(out.progress.leitner["tokens"].lastReviewedOn).toBe("2026-12-06");
    expect(out.progress.leitner["tokens"].lastBonusOn).toBe("2026-11-24"); // preserved
    const floor = recordOpenerOutcome(p, "bpe", false, "2026-12-06");
    expect(floor.box).toBe(1); // never below box 1
  });

  it("leap boundary: a correct review on Feb 28 (leap year) reschedules across Feb 29", () => {
    let p = fresh();
    p = {
      ...p,
      leitner: {
        tokens: { box: 2, dueOn: "2028-02-28", lastReviewedOn: null, lastBonusOn: null },
      },
    };
    const out = recordOpenerOutcome(p, "tokens", true, "2028-02-28");
    expect(out.box).toBe(3);
    expect(out.progress.leitner["tokens"].dueOn).toBe("2028-03-06"); // +7d over Feb 29
  });

  it("an outcome for an untracked concept is a no-op — no state, no XP invented", () => {
    const p = fresh();
    const out = recordOpenerOutcome(p, "ghost", true, "2026-12-06");
    expect(out.progress).toBe(p);
    expect(out.box).toBeNull();
    expect(out.xpAwarded).toBe(0);
  });

  it("review outcomes never touch unlock state", () => {
    let p = seedLeitnerConcepts(fresh(), ["tokens"], "2026-12-06");
    p = recordOpenerOutcome(p, "tokens", false, "2026-12-07").progress;
    expect(p.bossesPassed).toEqual([]);
    expect(p.levels).toEqual({});
  });
});

describe("leitner: due count for the shell (R2 Finding 9)", () => {
  it("dueConceptCount matches the due queue length at a date", () => {
    let p = fresh();
    p = {
      ...p,
      leitner: {
        zebra: { box: 1, dueOn: "2026-12-01", lastReviewedOn: null, lastBonusOn: null },
        apple: { box: 2, dueOn: "2026-12-06", lastReviewedOn: null, lastBonusOn: null },
        later: { box: 1, dueOn: "2027-01-01", lastReviewedOn: null, lastBonusOn: null },
      },
    };
    expect(dueConceptCount(p, "2026-12-05")).toBe(1);
    expect(dueConceptCount(p, "2026-12-06")).toBe(2);
    expect(dueConceptCount(p, "2026-12-06")).toBe(dueConcepts(p, "2026-12-06").length);
    expect(dueConceptCount(fresh(), "2026-12-06")).toBe(0); // the header chip hides at 0
  });
});

describe("leitner: opener outcomes feed the streak (R2 Finding 9)", () => {
  it("a review-only day stamps the expedition log and keeps the streak alive", () => {
    let p = seedLeitnerConcepts(fresh(), ["tokens"], "2026-12-06");
    expect(p.streak.current).toBe(0); // seeding alone is not activity
    p = recordOpenerOutcome(p, "tokens", true, "2026-12-07").progress;
    expect(p.streak.current).toBe(1);
    expect(p.streak.lastActivityDate).toBe("2026-12-07");
    // Next day, another review (this one wrong — still a work day).
    p = recordOpenerOutcome(p, "tokens", false, "2026-12-08").progress;
    expect(p.streak.current).toBe(2);
    expect(p.streak.lastActivityDate).toBe("2026-12-08");
  });

  it("an untracked (stray) outcome records no streak activity", () => {
    const p = fresh();
    const out = recordOpenerOutcome(p, "ghost", true, "2026-12-06");
    expect(out.progress).toBe(p);
    expect(out.progress.streak.current).toBe(0);
  });
});

describe("leitner: opener skip-guard (R2 Finding 3)", () => {
  const opener = { sourceLevel: "w1-l3" };

  it("an opener whose source level is not yet charted is skipped, not presented", () => {
    const p = fresh();
    expect(isOpenerSourceCharted(p, "w1-l3")).toBe(false);
    expect(shouldPresentOpener(p, opener)).toBe(false);
  });

  it("once the source level's lab is charted, the opener presents", () => {
    const p = completeLab(fresh(), "w1-l3", 1).progress;
    expect(isOpenerSourceCharted(p, "w1-l3")).toBe(true);
    expect(shouldPresentOpener(p, opener)).toBe(true);
  });

  it("charting a DIFFERENT level does not un-skip the opener", () => {
    const p = completeLab(fresh(), "w1-l2", 1).progress;
    expect(shouldPresentOpener(p, opener)).toBe(false);
  });

  it("no opener at all presents nothing (the slot asks one question)", () => {
    const p = completeLab(fresh(), "w1-l3", 1).progress;
    expect(shouldPresentOpener(p, null)).toBe(false);
    expect(shouldPresentOpener(p, undefined)).toBe(false);
  });
});
