/**
 * Stale-build chunk recovery — v1.2.1 hotfix.
 *
 * The failure (2026-12-07, live): a phone that had the site from an
 * earlier deploy reopened it after a new release shipped. The old
 * shell requested a lazy chunk whose hashed filename no longer
 * exists in the new build, the dynamic import rejected, React.lazy
 * threw, and the home route landed on the ErrorBoundary dead-end —
 * even though a plain reload (letting the waiting service worker
 * take over with a consistent build) fixed it. Chromium's SW flow
 * self-heals here; the iOS/Safari path does not, so the app now
 * recovers by itself, for the whole class:
 *
 *  - `resilientImport` wraps every React.lazy factory (routes, labs,
 *    LevelZero): a chunk-load failure is retried ONCE (a transient
 *    network drop is the common case), and if the retry also fails
 *    with a chunk signature, ONE full page reload is triggered so
 *    the waiting service worker can serve a consistent build.
 *  - `ErrorBoundary` applies the same guarded reload when a chunk
 *    error still reaches it (e.g. a lazy component that was created
 *    outside the resilient factories).
 *  - The reload is guarded: at most one auto-reload per 30-second
 *    window, stamped in sessionStorage, and the stamp is cleared by
 *    the next successful chunk load — a genuinely broken build can
 *    never turn into a reload loop; the learner lands on the honest
 *    boundary fallback (with its manual reload button) instead.
 *
 * Pure logic + injectable deps, split from the components so the
 * matcher and the guard are unit-testable without a DOM (same
 * pattern as sw-toast.ts).
 */

import { lazy, type ComponentType, type LazyExoticComponent } from "react";

/** sessionStorage key holding the last auto-reload timestamp (ms). */
export const CHUNK_RELOAD_KEY = "gq:chunk-reload-at";

/** At most one auto-reload inside this window — never a loop. */
export const CHUNK_RELOAD_WINDOW_MS = 30_000;

/**
 * The wordings browsers give a failed dynamic import / module load.
 * Chromium: "Failed to fetch dynamically imported module: <url>" and
 * "Failed to load module script…"; Safari: "Importing a module
 * script failed."; Firefox: "error loading dynamically imported
 * module"; webpack-style loaders name the error ChunkLoadError;
 * Vite's preload helper reports CSS preload failures in the same
 * stale-build class.
 */
const CHUNK_MESSAGE_PATTERNS: readonly RegExp[] = [
  /failed to fetch dynamically imported module/i,
  /importing a module script failed/i,
  /failed to load module script/i,
  /error loading dynamically imported module/i,
  /dynamically imported module/i,
  /chunkloaderror/i,
  /unable to preload css/i,
];

/** True when an unknown thrown value is a chunk/module load failure. */
export function isChunkLoadError(error: unknown): boolean {
  if (error === null || error === undefined) return false;
  const named = error as { name?: unknown; message?: unknown };
  if (typeof named.name === "string" && /chunkloaderror/i.test(named.name)) {
    return true;
  }
  const message =
    typeof named.message === "string"
      ? named.message
      : error instanceof Error
        ? error.message
        : String(error);
  return CHUNK_MESSAGE_PATTERNS.some((pattern) => pattern.test(message));
}

export interface ChunkRecoveryDeps {
  /** Clock, injectable for tests. Defaults to Date.now. */
  now?: () => number;
  /** sessionStorage-compatible store; null disables persistence. */
  storage?: Pick<Storage, "getItem" | "setItem" | "removeItem"> | null;
  /** Reload trigger, injectable for tests. Defaults to location.reload. */
  reload?: () => void;
}

function defaultStorage(): Pick<
  Storage,
  "getItem" | "setItem" | "removeItem"
> | null {
  try {
    return typeof window !== "undefined" ? window.sessionStorage : null;
  } catch {
    // Private-mode / disabled storage: the guard degrades to
    // per-attempt only (the boundary still shows its fallback).
    return null;
  }
}

function defaultReload(): void {
  if (typeof window !== "undefined") window.location.reload();
}

interface ResolvedDeps {
  now: () => number;
  storage: Pick<Storage, "getItem" | "setItem" | "removeItem"> | null;
  reload: () => void;
}

function resolveDeps(deps?: ChunkRecoveryDeps): ResolvedDeps {
  return {
    now: deps?.now ?? (() => Date.now()),
    storage:
      deps && deps.storage !== undefined ? deps.storage : defaultStorage(),
    reload: deps?.reload ?? defaultReload,
  };
}

function readStamp(storage: ChunkRecoveryDeps["storage"]): number | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(CHUNK_RELOAD_KEY);
    if (raw === null) return null;
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

/** True when an auto-reload is allowed (no reload inside the window). */
export function chunkReloadAllowed(deps?: ChunkRecoveryDeps): boolean {
  const { now, storage } = resolveDeps(deps);
  const last = readStamp(storage);
  return last === null || now() - last >= CHUNK_RELOAD_WINDOW_MS;
}

/** Stamp the guard (called immediately before an auto-reload). */
export function markChunkReload(deps?: ChunkRecoveryDeps): void {
  const { now, storage } = resolveDeps(deps);
  if (!storage) return;
  try {
    storage.setItem(CHUNK_RELOAD_KEY, String(now()));
  } catch {
    // Storage full/blocked: nothing to persist; the reload proceeds.
  }
}

/** Clear the guard — a chunk loaded successfully, the build is whole. */
export function clearChunkReloadMark(deps?: ChunkRecoveryDeps): void {
  const { storage } = resolveDeps(deps);
  if (!storage) return;
  try {
    storage.removeItem(CHUNK_RELOAD_KEY);
  } catch {
    // Nothing to clear against a blocked store.
  }
}

/**
 * Recover from a chunk-load failure: trigger ONE guarded full reload
 * so the waiting service worker can take over with a consistent
 * build. Returns true when a reload was triggered; false when the
 * guard blocked it (caller should surface its normal fallback).
 */
export function recoverFromChunkError(deps?: ChunkRecoveryDeps): boolean {
  const resolved = resolveDeps(deps);
  if (!chunkReloadAllowed(resolved)) return false;
  markChunkReload(resolved);
  resolved.reload();
  return true;
}

/**
 * A dynamic-import factory with chunk recovery: retry once on a
 * chunk-load failure; if the retry also fails with a chunk
 * signature, trigger the guarded reload and stay pending (React.lazy
 * keeps its fallback on screen) while the page reloads. A successful
 * load clears the reload guard. Non-chunk failures propagate
 * untouched — they are real errors, not stale-build skew.
 */
export function resilientImport<T>(
  factory: () => Promise<T>,
  deps?: ChunkRecoveryDeps,
): Promise<T> {
  const attempt = factory().catch((firstError: unknown) => {
    if (!isChunkLoadError(firstError)) throw firstError;
    return factory().catch((secondError: unknown) => {
      if (isChunkLoadError(secondError) && recoverFromChunkError(deps)) {
        return new Promise<T>(() => {
          // Never settles: the guarded reload replaces this page, so
          // the suspended lazy component must not throw or resolve
          // against a build that is about to be discarded.
        });
      }
      throw secondError;
    });
  });
  return attempt.then((mod) => {
    clearChunkReloadMark(deps);
    return mod;
  });
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyComponent = ComponentType<any>;

/**
 * React.lazy over `resilientImport` — the only way lazy components
 * are created in this app, so every route/lab chunk gets recovery.
 */
export function lazyWithRecovery<T extends AnyComponent>(
  factory: () => Promise<{ default: T }>,
): LazyExoticComponent<T> {
  return lazy(() => resilientImport(factory));
}
