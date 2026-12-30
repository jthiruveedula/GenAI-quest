import { describe, expect, it } from "vitest";
import {
  parseOpener,
  reviewQueue,
  REVIEW_QUEUE_LIMIT,
} from "../../../src/components/player/player-lib";
import type { Level } from "../../../src/content/types";
import { createFreshProgress, type ProgressV1 } from "../../../src/storage/progress";

const TODAY = "2026-12-10";

function level(id: string, concepts: string[], opener?: Record<string, unknown>): Level {
  const config = opener
    ? {
        opener: {
          id: `${id}-opener`,
          prompt: "?",
          grader: { kind: "numeric", target: 1 },
          ...opener,
        },
      }
    : {};
  return { id, concepts, lab: { config } } as unknown as Level;
}

/** Passed levels plus tracked concepts, given as [tag, dueOn]. */
function save(passed: string[], due: [string, string][]): ProgressV1 {
  const p = createFreshProgress(new Date(`${TODAY}T12:00:00Z`));
  for (const id of passed) {
    p.levels[id] = { challengePassed: true } as ProgressV1["levels"][string];
  }
  for (const [tag, dueOn] of due) {
    p.leitner[tag] = { box: 2, dueOn, lastReviewedOn: null, lastBonusOn: null };
  }
  return p;
}

describe("review queue", () => {
  it("parseOpener keeps an authored conceptTag", () => {
    expect(parseOpener(level("b", [], { sourceLevel: "a", conceptTag: "x" }))?.conceptTag).toBe("x");
  });

  it("orders most overdue first and caps the queue", () => {
    const due = ["a", "b", "c", "d", "e", "f"].map(
      (tag, i): [string, string] => [tag, `2026-12-0${9 - i}`],
    );
    const tags = reviewQueue(save([], due), [], TODAY).map((r) => r.tag);
    expect(tags).toHaveLength(REVIEW_QUEUE_LIMIT);
    expect(tags).toEqual(["f", "e", "d", "c", "b"]);
  });

  it("prefers the declared tag, and never matches a tagged opener by concepts", () => {
    const levels = [
      level("src", ["x", "y"]),
      level("untagged", [], { sourceLevel: "src" }),
      level("tagged", [], { sourceLevel: "src", conceptTag: "x" }),
    ];
    const rows = reviewQueue(save(["src"], [["x", TODAY], ["y", TODAY]]), levels, TODAY);
    expect(rows.map((r) => [r.tag, r.opener?.id])).toEqual([
      ["x", "tagged-opener"],
      ["y", "untagged-opener"],
    ]);
  });

  it("asks one opener once; the other concept is link-only", () => {
    const levels = [level("src", ["x", "y"]), level("later", [], { sourceLevel: "src" })];
    const rows = reviewQueue(save(["src"], [["x", TODAY], ["y", TODAY]]), levels, TODAY);
    expect(rows[0].opener?.id).toBe("later-opener");
    expect(rows[1]).toMatchObject({ tag: "y", opener: null, teacher: { id: "src" } });
  });

  it("offers no opener or link over a level that is not passed", () => {
    const levels = [level("src", ["x"]), level("later", [], { sourceLevel: "src" })];
    expect(reviewQueue(save([], [["x", TODAY]]), levels, TODAY)).toEqual([
      { tag: "x", teacher: null, opener: null },
    ]);
  });
});
