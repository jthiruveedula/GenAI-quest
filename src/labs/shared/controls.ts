/**
 * Shared lab control sizing — Accessibility review M-5.
 *
 * The shell's convention is `min-h-11` (44 px) for interactive targets.
 * Labs render mostly unstyled native controls, which land at browser
 * defaults (~21–27 px buttons, ~16 px range thumbs). These constants
 * are the one place labs take their target sizes from, so a future lab
 * inherits the convention instead of re-missing it:
 *
 * - buttons: 44 px minimum height (LAB_BUTTON_STYLE) plus the
 *   `lab-button` class (lab-controls.css) for the visible edge and the
 *   disabled state, which inline styles cannot express
 * - radio/checkbox rows: the whole label row is a 44 px target
 *   (LAB_ROW_STYLE) — the input itself stays native-sized, the row is
 *   the hit area, which is how the shell's own labelled rows behave
 * - text/number inputs: 44 px minimum height (LAB_INPUT_STYLE)
 * - range inputs: the `gq-lab-range` class (lab-controls.css) — a
 *   44 px tall hit area and a 28 px thumb, because a CSS class is the
 *   only way to reach the vendor thumb pseudo-elements
 * - <summary> disclosures: 44 px row (LAB_SUMMARY_STYLE)
 *
 * Intentionally NOT sized up (display, not controls): token chips,
 * ghost ticks, distribution bars, tables, and the labs' SVG diagrams
 * (aria-hidden decoration). They take no input, so target size does
 * not apply to them.
 */

import type { CSSProperties } from "react";

/** The app's target-size convention: 44 px (Tailwind `min-h-11`). */
export const LAB_TARGET_PX = 44;

export const LAB_BUTTON_STYLE: CSSProperties = {
  minHeight: LAB_TARGET_PX,
  padding: "0.5rem 1rem",
  font: "inherit",
};

export const LAB_ROW_STYLE: CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: 8,
  minHeight: LAB_TARGET_PX,
};

export const LAB_INPUT_STYLE: CSSProperties = {
  minHeight: LAB_TARGET_PX,
  font: "inherit",
  padding: "0.25rem 0.5rem",
  border: "1px solid var(--border-strong)",
  borderRadius: "var(--radius-instrument)",
};

export const LAB_SUMMARY_STYLE: CSSProperties = {
  display: "flex",
  alignItems: "center",
  minHeight: LAB_TARGET_PX,
  cursor: "pointer",
};

/** Class for lab range inputs — see lab-controls.css (imported by LabShell). */
export const LAB_RANGE_CLASS = "gq-lab-range";
