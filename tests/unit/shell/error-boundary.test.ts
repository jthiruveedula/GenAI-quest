/**
 * Error-surface smoke tests — code-review H-1.
 *
 * The repo has no DOM test environment; behaviour coverage for UI is
 * SSR-string assertions (lib-level tests) plus Playwright. These pin
 * the honest-failure contract at the string level: the load-error
 * surface says the page failed and offers the retry action, and the
 * boundary renders its children untouched while nothing has thrown.
 */

import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import {
  ContentLoadError,
  ErrorBoundary,
} from "../../../src/components/ErrorBoundary";

describe("ContentLoadError", () => {
  it("states the failure plainly and offers a retry button", () => {
    const html = renderToString(
      createElement(ContentLoadError, { onRetry: () => {} }),
    );
    expect(html).toContain("This page failed to load");
    expect(html).toContain("Try loading it again");
    expect(html).toContain('role="alert"');
    // Honest about scope: progress is separate from content loads.
    expect(html).toContain("progress is stored separately");
  });

  it("names what was being loaded when given a label", () => {
    const html = renderToString(
      createElement(ContentLoadError, {
        what: "This territory's chart",
        onRetry: () => {},
      }),
    );
    // SSR splits the interpolated label from the following text with
    // a comment node; assert the two fragments.
    expect(html).toContain("This territory&#x27;s chart");
    expect(html).toContain("could not be fetched");
  });
});

describe("ErrorBoundary", () => {
  it("renders children untouched when nothing has thrown", () => {
    const html = renderToString(
      createElement(
        ErrorBoundary,
        null,
        createElement("p", null, "charted territory"),
      ),
    );
    expect(html).toContain("charted territory");
  });

  // v1.2.1: a caught CHUNK error triggers the guarded auto-reload
  // instead of leaving the learner on the dead-end; a generic error
  // never does. The boundary is driven directly (no DOM env) with
  // the recover hook injected.
  it("auto-reloads via recover when the caught error is a chunk failure", () => {
    const recover = vi.fn((_error: unknown) => true);
    const boundary = new ErrorBoundary({ children: null, recover });
    const consoleSpy = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    try {
      boundary.componentDidCatch(
        new TypeError("Importing a module script failed."),
        { componentStack: "" },
      );
    } finally {
      consoleSpy.mockRestore();
    }
    expect(recover).toHaveBeenCalledTimes(1);
  });

  it("does NOT auto-reload for a generic render error", () => {
    const recover = vi.fn((_error: unknown) => true);
    const boundary = new ErrorBoundary({ children: null, recover });
    const consoleSpy = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    try {
      boundary.componentDidCatch(new Error("render blew up"), {
        componentStack: "",
      });
    } finally {
      consoleSpy.mockRestore();
    }
    expect(recover).not.toHaveBeenCalled();
  });

  it("the default recover path is safe without a browser window", () => {
    // No recover prop: the real guarded reload runs against the
    // node test env (no window/storage) and must degrade to a
    // no-op rather than throw inside the boundary.
    const boundary = new ErrorBoundary({ children: null });
    const consoleSpy = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    try {
      expect(() =>
        boundary.componentDidCatch(
          new TypeError("Failed to fetch dynamically imported module: x"),
          { componentStack: "" },
        ),
      ).not.toThrow();
    } finally {
      consoleSpy.mockRestore();
    }
  });
});
