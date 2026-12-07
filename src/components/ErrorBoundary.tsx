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
 *    leaving the fallback wedged on screen.
 *  - `ContentLoadError`: the per-page surface for a rejected content
 *    load (failed chunk fetch / parse). The loader now clears its
 *    pending entry on failure, so the Retry button re-runs the
 *    page's load effect against a fresh fetch — it is a real retry,
 *    not a spinner that replays the same rejection.
 */

import { Component, type ErrorInfo, type ReactNode } from "react";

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
  }

  render(): ReactNode {
    if (this.state.error === null) return this.props.children;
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
