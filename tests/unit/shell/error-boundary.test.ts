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
import { describe, expect, it } from "vitest";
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
});
