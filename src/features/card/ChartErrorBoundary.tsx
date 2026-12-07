/**
 * ChartErrorBoundary — belt-and-braces containment for the /card
 * route (security review M-01). The share snapshot is deep-validated
 * in chart-model.ts before it can reach the renderer, so this
 * boundary should never fire; if a future renderer change ever lets
 * a bad shape through anyway, the failure stays inside the card —
 * the visitor gets the fallback (an honest note + the way back to
 * their own chart), never a white page.
 */

import { Component, type ErrorInfo, type ReactNode } from "react";

export interface ChartErrorBoundaryProps {
  children: ReactNode;
  /** Rendered in place of the chart if rendering it throws. */
  fallback: ReactNode;
}

interface ChartErrorBoundaryState {
  failed: boolean;
}

export class ChartErrorBoundary extends Component<
  ChartErrorBoundaryProps,
  ChartErrorBoundaryState
> {
  state: ChartErrorBoundaryState = { failed: false };

  static getDerivedStateFromError(): ChartErrorBoundaryState {
    return { failed: true };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo): void {
    // Containment is the behaviour: the fallback replaces the chart.
    // Nothing is reported anywhere — the app has no telemetry, and a
    // shared snapshot stays on the visitor's device either way.
  }

  render(): ReactNode {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}
