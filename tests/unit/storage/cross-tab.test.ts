import { describe, expect, it, vi } from "vitest";
import {
  MAIN_KEY,
  createFreshProgress,
  createProgressStore,
  onSaveFailure,
  subscribeToExternalChanges,
} from "../../../src/storage/progress";
import type { StorageLike } from "../../../src/storage/progress";

function fakeTarget() {
  let fn: ((e: { key: string | null }) => void) | null = null;
  return {
    addEventListener: (_t: "storage", f: (e: { key: string | null }) => void) => {
      fn = f;
    },
    removeEventListener: () => {
      fn = null;
    },
    fire: (key: string | null) => fn?.({ key }),
    attached: () => fn !== null,
  };
}

describe("cross-tab storage sync", () => {
  it("reloads on main-key and clear events only, and unsubscribes", () => {
    const t = fakeTarget();
    const cb = vi.fn();
    const off = subscribeToExternalChanges(t, cb);
    t.fire("unrelated");
    expect(cb).not.toHaveBeenCalled();
    t.fire(MAIN_KEY);
    t.fire(null);
    expect(cb).toHaveBeenCalledTimes(2);
    off();
    expect(t.attached()).toBe(false);
  });
});

describe("save failure event", () => {
  it("emits when a write fails", () => {
    const storage: StorageLike = {
      getItem: () => null,
      setItem: () => {
        throw Object.assign(new Error("full"), { name: "QuotaExceededError" });
      },
      removeItem: () => {},
      length: 0,
      key: () => null,
    } as unknown as StorageLike;
    const store = createProgressStore({ storage, persistence: null });
    const cb = vi.fn();
    const off = onSaveFailure(cb);
    store.saveProgress(createFreshProgress(new Date()));
    off();
    expect(cb).toHaveBeenCalledWith("quota");
  });
});
