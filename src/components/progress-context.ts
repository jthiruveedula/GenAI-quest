import { createContext, useContext, useMemo, useSyncExternalStore } from "react";
import type { ProgressV1 } from "../storage/progress";

/**
 * Split context: the progress DATA lives in a tiny external store, so
 * consumers can subscribe to narrow slices (useProgressSelector / useXp)
 * and skip re-renders on unrelated writes. The context itself only
 * carries stable things (store, actions) plus the derived theme/motion
 * flags, so it changes rarely. `useProgress()` still returns the full
 * legacy shape.
 */
export interface ProgressStore {
  get: () => ProgressV1;
  set: (next: ProgressV1) => void;
  subscribe: (fn: () => void) => () => void;
}

export function createProgressSliceStore(initial: ProgressV1): ProgressStore {
  let state = initial;
  const listeners = new Set<() => void>();
  return {
    get: () => state,
    set: (next) => {
      if (next === state) return;
      state = next;
      for (const l of [...listeners]) l();
    },
    subscribe: (fn) => {
      listeners.add(fn);
      return () => {
        listeners.delete(fn);
      };
    },
  };
}

export interface ProgressMeta {
  /** Apply a pure update and persist it through the storage module. */
  update: (fn: (p: ProgressV1) => ProgressV1) => void;
  /** Resolved theme actually rendered ("system" already resolved). */
  resolvedTheme: "light" | "dark";
  /** Effective reduced motion: in-app setting wins, else the OS signal. */
  reducedMotion: boolean;
  setTheme: (theme: ProgressV1["settings"]["theme"]) => void;
  setReducedMotion: (value: boolean | null) => void;
  /** Sound opt-in (panel R2 Finding 5): "off" by default, forever. */
  setSound: (value: ProgressV1["settings"]["sound"]) => void;
}

export interface ProgressContextValue extends ProgressMeta {
  progress: ProgressV1;
}

/**
 * Context value. The real provider supplies `store` (and no `progress`,
 * so the value never changes on a data write). Tests/fixtures may supply
 * a static `progress` instead of a store.
 */
export interface ProgressSliceContextValue extends ProgressMeta {
  store?: ProgressStore;
  progress?: ProgressV1;
}

export const ProgressContext = createContext<ProgressSliceContextValue | null>(
  null,
);

function useSliceContext(name: string): {
  store: ProgressStore;
  meta: ProgressMeta;
} {
  const ctx = useContext(ProgressContext);
  if (!ctx) throw new Error(`${name} must be used inside ProgressProvider`);
  const { store: given, progress: fixed } = ctx;
  const store = useMemo(
    () =>
      given ??
      createProgressSliceStore(fixed as ProgressV1),
    [given, fixed],
  );
  return { store, meta: ctx };
}

/** Subscribe to a derived slice; re-renders only when the selection changes (Object.is). */
export function useProgressSelector<T>(selector: (p: ProgressV1) => T): T {
  const { store } = useSliceContext("useProgressSelector");
  return useSyncExternalStore(
    store.subscribe,
    () => selector(store.get()),
    () => selector(store.get()),
  );
}

/** Lifetime XP only — Header/XpBar-type consumers. */
export function useXp(): number {
  return useProgressSelector((p) => p.lifetimeXp);
}

/** Actions + theme/motion flags, without subscribing to progress data. */
export function useProgressMeta(): ProgressMeta {
  return useSliceContext("useProgressMeta").meta;
}

/** Legacy full API: re-renders on any progress write. */
export function useProgress(): ProgressContextValue {
  const { store, meta } = useSliceContext("useProgress");
  const progress = useSyncExternalStore(
    store.subscribe,
    store.get,
    store.get,
  );
  return { ...meta, progress };
}
