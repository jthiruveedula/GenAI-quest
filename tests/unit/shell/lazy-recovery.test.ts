/**
 * lazy-recovery — v1.2.1 hotfix (stale-build chunk crash).
 *
 * The live failure: a returning visitor's old shell requested a lazy
 * chunk orphaned by a newer deploy; React.lazy threw and the home
 * route dead-ended on the ErrorBoundary. These tests pin the three
 * recovery pieces: the signature matcher (every browser's wording),
 * the reload guard (one reload per 30s window, stamp cleared by a
 * successful load), and the resilient import (retry once, guarded
 * reload on a second chunk failure, untouched passthrough for real
 * errors).
 */

import { describe, expect, it, vi } from "vitest";
import {
  CHUNK_RELOAD_KEY,
  CHUNK_RELOAD_WINDOW_MS,
  chunkReloadAllowed,
  clearChunkReloadMark,
  isChunkLoadError,
  recoverFromChunkError,
  resilientImport,
  type ChunkRecoveryDeps,
} from "../../../src/components/lazy-recovery";

function fakeStorage(initial: Record<string, string> = {}) {
  const map = new Map(Object.entries(initial));
  return {
    map,
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
    removeItem: (key: string) => {
      map.delete(key);
    },
  };
}

function deps(overrides: Partial<ChunkRecoveryDeps> = {}): ChunkRecoveryDeps {
  return {
    now: () => 1_000_000,
    storage: fakeStorage(),
    reload: () => {},
    ...overrides,
  };
}

const CHUNK_ERROR = new TypeError(
  "Failed to fetch dynamically imported module: https://example.test/assets/LevelZero-abc123.js",
);

describe("isChunkLoadError", () => {
  it("matches Chromium's dynamic-import wording", () => {
    expect(isChunkLoadError(CHUNK_ERROR)).toBe(true);
  });

  it("matches Safari's module-script wording", () => {
    expect(
      isChunkLoadError(new TypeError("Importing a module script failed.")),
    ).toBe(true);
  });

  it("matches Firefox's wording", () => {
    expect(
      isChunkLoadError(new Error("error loading dynamically imported module")),
    ).toBe(true);
  });

  it("matches a ChunkLoadError by name even with an opaque message", () => {
    const err = new Error("Loading chunk 42 failed.");
    err.name = "ChunkLoadError";
    expect(isChunkLoadError(err)).toBe(true);
  });

  it("matches a bare string rejection in Safari's wording", () => {
    expect(isChunkLoadError("Importing a module script failed.")).toBe(true);
  });

  it("does not match ordinary errors", () => {
    expect(
      isChunkLoadError(new Error("Cannot read properties of undefined")),
    ).toBe(false);
    expect(isChunkLoadError(new Error("Failed to fetch level content"))).toBe(
      false,
    );
    expect(isChunkLoadError(new RangeError("Maximum call stack size"))).toBe(
      false,
    );
  });

  it("does not match nullish values", () => {
    expect(isChunkLoadError(null)).toBe(false);
    expect(isChunkLoadError(undefined)).toBe(false);
  });
});

describe("the reload guard", () => {
  it("allows a first recovery and stamps the guard before reloading", () => {
    const storage = fakeStorage();
    let stampAtReload: string | null = null;
    const reload = vi.fn(() => {
      stampAtReload = storage.map.get(CHUNK_RELOAD_KEY) ?? null;
    });
    const d = deps({ storage, reload });
    expect(chunkReloadAllowed(d)).toBe(true);
    expect(recoverFromChunkError(d)).toBe(true);
    expect(reload).toHaveBeenCalledTimes(1);
    // The stamp is written BEFORE the reload fires, so the reloaded
    // page inherits the guard.
    expect(stampAtReload).toBe("1000000");
  });

  it("blocks a second recovery inside the 30s window", () => {
    const storage = fakeStorage({ [CHUNK_RELOAD_KEY]: String(1_000_000 - 10_000) });
    const reload = vi.fn();
    const d = deps({ storage, reload });
    expect(chunkReloadAllowed(d)).toBe(false);
    expect(recoverFromChunkError(d)).toBe(false);
    expect(reload).not.toHaveBeenCalled();
  });

  it("allows recovery again once the window has passed", () => {
    const storage = fakeStorage({
      [CHUNK_RELOAD_KEY]: String(1_000_000 - CHUNK_RELOAD_WINDOW_MS - 1),
    });
    const reload = vi.fn();
    expect(recoverFromChunkError(deps({ storage, reload }))).toBe(true);
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("a successful load clears the stamp (clearChunkReloadMark)", () => {
    const storage = fakeStorage({ [CHUNK_RELOAD_KEY]: "999999" });
    const d = deps({ storage });
    clearChunkReloadMark(d);
    expect(storage.map.has(CHUNK_RELOAD_KEY)).toBe(false);
    expect(chunkReloadAllowed(d)).toBe(true);
  });

  it("ignores a corrupt stamp rather than wedging the guard shut", () => {
    const storage = fakeStorage({ [CHUNK_RELOAD_KEY]: "not-a-timestamp" });
    expect(chunkReloadAllowed(deps({ storage }))).toBe(true);
  });
});

describe("resilientImport", () => {
  it("resolves a first-try success and clears any stale guard stamp", async () => {
    const storage = fakeStorage({ [CHUNK_RELOAD_KEY]: "999000" });
    const factory = vi.fn(async () => ({ default: "Lab" }));
    await expect(resilientImport(factory, deps({ storage }))).resolves.toEqual({
      default: "Lab",
    });
    expect(factory).toHaveBeenCalledTimes(1);
    expect(storage.map.has(CHUNK_RELOAD_KEY)).toBe(false);
  });

  it("retries once on a chunk failure and resolves the retry", async () => {
    const factory = vi
      .fn<() => Promise<{ default: string }>>()
      .mockRejectedValueOnce(CHUNK_ERROR)
      .mockResolvedValueOnce({ default: "Lab" });
    const reload = vi.fn();
    await expect(
      resilientImport(factory, deps({ reload })),
    ).resolves.toEqual({ default: "Lab" });
    expect(factory).toHaveBeenCalledTimes(2);
    expect(reload).not.toHaveBeenCalled();
  });

  it("on a second chunk failure: one guarded reload, and the import stays pending", async () => {
    const factory = vi.fn(async () => {
      throw CHUNK_ERROR;
    });
    const reload = vi.fn();
    const pending = resilientImport(factory, deps({ reload }));
    // The promise must neither resolve nor reject while the reload is
    // in flight — give the (microtask-driven) chain ample time to
    // settle if it were going to, then check that it hasn't.
    let settled = false;
    void pending.then(
      () => {
        settled = true;
      },
      () => {
        settled = true;
      },
    );
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(settled).toBe(false);
    expect(factory).toHaveBeenCalledTimes(2);
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("on a second chunk failure with the guard spent: rejects, no reload", async () => {
    const storage = fakeStorage({ [CHUNK_RELOAD_KEY]: "999999" });
    const factory = vi.fn(async () => {
      throw CHUNK_ERROR;
    });
    const reload = vi.fn();
    await expect(
      resilientImport(factory, deps({ storage, reload })),
    ).rejects.toBe(CHUNK_ERROR);
    expect(reload).not.toHaveBeenCalled();
  });

  it("never retries or reloads for a non-chunk failure", async () => {
    const real = new Error("Cannot read properties of undefined");
    const factory = vi.fn(async () => {
      throw real;
    });
    const reload = vi.fn();
    await expect(resilientImport(factory, deps({ reload }))).rejects.toBe(real);
    expect(factory).toHaveBeenCalledTimes(1);
    expect(reload).not.toHaveBeenCalled();
  });
});
