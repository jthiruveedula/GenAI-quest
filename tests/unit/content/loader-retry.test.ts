/**
 * Loader retry contract — code-review H-1.
 *
 * The first loader deleted a world's `worldPending` entry only on
 * success, so a single failed chunk fetch or parse error poisoned
 * that world for the whole session: every later call returned the
 * same rejected promise and the page sat on its loading state
 * forever. These tests drive the cache/pending core
 * (`loadWorldLevelsFrom`) with fake module loaders — the seam the
 * public `loadWorldLevelsAsync` delegates to — and pin the contract:
 * a failure clears the pending entry, the next call retries for
 * real, and a success is cached (no refetch).
 *
 * Each test uses its own worldId: the cache/pending maps are module
 * state shared across the tests in this file.
 */

import { describe, expect, it } from "vitest";
import { loadWorldLevelsFrom } from "../../../src/content/loader";
import { makeLevel } from "./fixtures";

describe("loader retry after failure (H-1)", () => {
  it("a rejected chunk load clears pending; the next call retries and succeeds", async () => {
    let calls = 0;
    let fail = true;
    const loaders = {
      "fake/wt-l1.json": async () => {
        calls += 1;
        if (fail) throw new Error("chunk fetch failed");
        return { default: makeLevel({ id: "wt-l1", worldId: "world-retry-a" }) };
      },
    };

    await expect(loadWorldLevelsFrom("world-retry-a", loaders)).rejects.toThrow(
      /chunk fetch failed/,
    );
    expect(calls).toBe(1);

    fail = false;
    const levels = await loadWorldLevelsFrom("world-retry-a", loaders);
    expect(levels.map((l) => l.id)).toEqual(["wt-l1"]);
    // The retry actually re-invoked the loader — the rejection was
    // not replayed from a poisoned pending entry.
    expect(calls).toBe(2);

    // Success is cached: a third call does not refetch.
    const again = await loadWorldLevelsFrom("world-retry-a", loaders);
    expect(again.map((l) => l.id)).toEqual(["wt-l1"]);
    expect(calls).toBe(2);
  });

  it("a parse failure clears pending; fixed content loads on the next call", async () => {
    let malformed = true;
    const loaders = {
      "fake/wt-l2.json": async () =>
        malformed
          ? { default: { nope: true } }
          : { default: makeLevel({ id: "wt-l2", worldId: "world-retry-b" }) },
    };

    await expect(loadWorldLevelsFrom("world-retry-b", loaders)).rejects.toThrow(
      /content: fake\/wt-l2\.json/,
    );

    malformed = false;
    const levels = await loadWorldLevelsFrom("world-retry-b", loaders);
    expect(levels.map((l) => l.id)).toEqual(["wt-l2"]);
  });

  it("concurrent calls for one world still share a single load", async () => {
    let calls = 0;
    const loaders = {
      "fake/wt-l3.json": async () => {
        calls += 1;
        return { default: makeLevel({ id: "wt-l3", worldId: "world-retry-c" }) };
      },
    };

    const [a, b] = await Promise.all([
      loadWorldLevelsFrom("world-retry-c", loaders),
      loadWorldLevelsFrom("world-retry-c", loaders),
    ]);
    expect(a.map((l) => l.id)).toEqual(["wt-l3"]);
    expect(b.map((l) => l.id)).toEqual(["wt-l3"]);
    expect(calls).toBe(1);
  });
});
