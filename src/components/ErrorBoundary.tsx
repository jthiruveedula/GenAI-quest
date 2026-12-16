/**
 * Error surfaces for the async content path — code-review H-1.
 *
 * Two pieces:
 *  - `ErrorBoundary`: the app-level boundary around <Routes> in
 *    App.tsx. Before it existed, a render-time throw in any lazy
 *    route unmounted the whole shell (white screen — the amplifier
 *    behind the P0's worst symptom). The fallback is honest and
 *    recoverable: it says the page failed, keeps the header/footer
 *    alive, and offers a reload. App keys it by pathname, so
 *    navigating to another route mounts a fresh boundary instead of
 *    leaving the fallback wedged on screen. Since v1.2.1 a caught
 *    CHUNK-load error first attempts the guarded auto-reload from
 *    lazy-recovery.ts — the fallback is what remains when the guard
 *    declines (or for any non-chunk error).
 *  - `ContentLoadError`: the per-page surface for a rejected content
 *    load (failed chunk fetch / parse). The loader now clears its
 *    pending entry on failure, so the Retry button re-runs the
 *    page's load effect against a fresh fetch — it is a real retry,
 *    not a spinner that replays the same rejection.
 */

import { Component, type ErrorInfo, type ReactNode } from "react";
import {
  isChunkLoadError,
  recoverFromChunkError,
} from "./lazy-recovery";

const PANEL =
  "mx-auto max-w-[720px] px-4 py-10 sm:px-6";
const EYEBROW =
  "font-mono text-[0.75rem] uppercase tracking-[0.04em] text-inkmuted";
const BUTTON =
  "mt-5 inline-flex min-h-11 items-center rounded-[var(--radius-card)] bg-[var(--brand)] px-4 text-sm font-semibold text-[var(--on-brand)]";

interface ContentLoadErrorProps {
  /** What was being loaded, e.g. "this territory's chart". */
  what?: string;
  onRetry: () => void;
}

/** Honest failure state for a page whose content load rejected. */
export function ContentLoadError({ what, onRetry }: ContentLoadErrorProps) {
  return (
    <div className={PANEL} role="alert">
      <p className={EYEBROW}>Survey interrupted</p>
      <h1 className="mt-2 font-display text-[2rem] font-bold leading-[1.1]">
        This page failed to load
      </h1>
      <p className="mt-3 text-inkmuted">
        {what ?? "The chart data"} could not be fetched or read. This is
        usually a dropped connection or a stale cached file — your
        progress is stored separately and is not affected.
      </p>
      <button type="button" onClick={onRetry} className={BUTTON}>
        Try loading it again
      </button>
    </div>
  );
}

interface ErrorBoundaryProps {
  children: ReactNode;
  /**
   * Chunk-recovery hook (v1.2.1), injectable for tests. Defaults to
   * the real guarded reload in lazy-recovery.ts. Returns true when a
   * reload was triggered.
   */
  recover?: (error: unknown) => boolean;
  /**
   * Local variant: render this instead of the full-page fallback and
   * skip chunk auto-reload. Wrap labs/missions so one failure does not
   * take the page down. `retry` remounts the children; `skip` (when
   * given) lets the learner move past the broken piece.
   */
  fallback?: (ctx: {
    error: Error;
    retry: () => void;
    skip?: () => void;
  }) => ReactNode;
  /** Passed through to `fallback` as `skip`. */
  onSkip?: () => void;
}

interface ErrorBoundaryState {
  error: Error | null;
}

export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    // No telemetry backend exists (and none may phone home with user
    // data); the console is the honest sink, matching the app's
    // local-only posture.
    console.error("GenAI Quest: route render failed", error, info);

    // Stale-build chunk failure (v1.2.1): a lazy chunk orphaned by a
    // newer deploy is not a dead end — one guarded reload lets the
    // waiting service worker take over with a consistent build (the
    // exact recovery a manual reload performed on 2026-12-07). The
    // guard in lazy-recovery caps this at one auto-reload per 30s;
    // when it declines, the honest fallback below stays on screen.
    // Non-chunk errors are never reloaded away — they render the
    // fallback, as before.
    if (!this.props.fallback && isChunkLoadError(error)) {
      const recover =
        this.props.recover ?? (() => recoverFromChunkError());
      recover(error);
    }
  }

  render(): ReactNode {
    if (this.state.error === null) return this.props.children;
    if (this.props.fallback) {
      return this.props.fallback({
        error: this.state.error,
        retry: () => this.setState({ error: null }),
        skip: this.props.onSkip,
      });
    }
    return (
      <div className={PANEL} role="alert">
        <p className={EYEBROW}>Survey interrupted</p>
        <h1 className="mt-2 font-display text-[2rem] font-bold leading-[1.1]">
          This page failed to load
        </h1>
        <p className="mt-3 text-inkmuted">
          Something in this page broke while it was being drawn. Your
          progress lives in this browser and is not affected. Reloading
          usually clears it; if it keeps happening, heading back to the
          Atlas and returning later is safe.
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className={BUTTON}
        >
          Reload the page
        </button>
      </div>
    );
  }
}

/** Ready-made local fallback (retry + optional skip) for labs/missions. */
export function LocalErrorFallback({
  retry,
  skip,
  what = "This part",
}: {
  retry: () => void;
  skip?: () => void;
  what?: string;
}) {
  return (
    <div className="rounded-[var(--radius-card)] border border-[var(--accent)] p-4" role="alert">
      <p className={EYEBROW}>Survey interrupted</p>
      <p className="mt-2">
        {what} hit a problem. Your progress is safe.
      </p>
      <div className="mt-3 flex flex-wrap gap-3">
        <button type="button" onClick={retry} className={BUTTON.replace("mt-5 ", "")}>
          Try again
        </button>
        {skip && (
          <button type="button" onClick={skip} className="inline-flex min-h-11 items-center px-3 underline">
            Skip this
          </button>
        )}
      </div>
    </div>
  );
}
