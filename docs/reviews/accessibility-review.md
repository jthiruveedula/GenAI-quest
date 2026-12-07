# Accessibility Review — WCAG 2.1 AA

**Reviewer:** Accessibility reviewer (read-only audit; this report is the only file changed).
**Scope audited:** `src/pages`, `src/components`, `src/labs`, `src/styles`, plus the surfaces the
brief names that live just outside those folders (`src/App.tsx`, `src/routes/*`,
`src/features/card/ChartSvg.tsx`, `src/features/profile/*`, `src/features/placement/*`,
`src/features/level0/*`).
**Method:** full source read of every player/lab/shell component, targeted greps for
animations, focus suppression, target sizes, and live regions. Contrast ratios were **not**
re-done — the `check-contrast` gate already passes all 65 enumerated pairs; this audit covers
only what a ratio gate cannot see.

## Severity counts

| Severity | Count |
|---|---|
| Critical | 0 |
| High | 2 |
| Medium | 6 |
| Low | 10 |

**Top 3:** (1) the boss artefact wraps its own evidence — and its skip button — in
`role="img"`, hiding both from assistive technology (H-1/H-2); (2) the sampling lab's draw
sweep ignores the in-app Reduced-motion setting (M-1); (3) the Chart SVG's text alternative
summarises the headline numbers but omits most of the data the chart draws (M-2).

---

## High

### H-1 — Boss evidence is hidden from screen readers by `role="img"` (WCAG 1.1.1, 1.3.1, 4.1.2)
`src/components/player/BossArtefact.tsx` (the artefact container, ~lines 132–235) puts
`role="img"` and a one-line `aria-label` ("The Gatekeeper's machine, shown in its mis-set
state") on the `<div>` that contains **all** of the machine's readable evidence: the three
gauge readouts (sampling temperature, stuffed/window token counts, retry count) and the full
pipeline-state `<dl>` sections. Children of `role="img"` are presentational — none of that
text is exposed to assistive technology. The boss challenge is "find the planted faults in
this machine"; a screen-reader learner gets the fault *labels* (the checkboxes render
outside the div) but cannot read the machine state those faults must be diagnosed from.
The sighted cold-open also has no text equivalent for its staged values beyond the final
static state.
**Fix:** remove `role="img"` from the container. Let the gauges and pipeline sections be
ordinary text (they are already well-structured `<p>`/`<dl>` markup). If a single summary is
wanted, add a visually-hidden summary paragraph *in addition to* the exposed text, not
instead of it.

### H-2 — The cold-open "Skip" button lives inside the same `role="img"` (WCAG 4.1.2, 2.1.1)
Same container, same file: `{phase === "cycle" && <button>Skip the cold open →</button>}`
renders *inside* the `role="img"` div. Interactive content inside `role="img"` has its role
suppressed — the button stays in the tab order but is announced as part of an image (or not
announced as a button at all, depending on the AT/browser pairing), so the one control that
lets a user bypass the staged animation is not reliably operable by name or role.
**Fix:** move the skip button outside the labelled region (sibling after the artefact
display). This falls out of the H-1 fix if the container loses `role="img"`; keep the button
as a sibling regardless.

---

## Medium

### M-1 — Sampling lab's draw sweep ignores the in-app Reduced-motion setting (WCAG 2.3.3; app's own motion contract)
`src/labs/shared/usePrefersReducedMotion.ts` reads **only** the OS
`prefers-reduced-motion` query. The shell merges OS + in-app setting into one
`reducedMotion` value (`src/components/ProgressContext.tsx:42`) and drives the CSS
kill-switch and MotionConfig from it — but labs never see it.
`src/labs/sampling/SamplingLab.tsx` (line ~222) gates its WAAPI marker sweep
(`markerRef.current.animate(...)`, the Honest Draw, 180 ms linear) on the OS-only hook.
CSS cannot rescue this: the `[data-motion="reduced"]` kill-switch in
`src/styles/tokens.css` collapses CSS animations/transitions, but WAAPI animations are not
CSS. A learner who sets **Motion → Reduced** in Profile (with no OS preference) still gets
the sweep on every draw. The bar-morph transition in the same file is covered by the CSS
kill-switch; the sweep is the gap.
**Fix:** pass the shell-merged `reducedMotion` into labs (LabProps or context) and gate the
`animate()` call on it; keep the OS hook as the fallback for labs mounted outside the shell
(Level 0). Add a test that mocks the merged value.

### M-2 — The Chart SVG's text alternative omits most of the chart's data (WCAG 1.1.1)
`src/features/card/ChartSvg.tsx` gives the `<svg role="img">` an `aria-label` covering only
rank, lifetime XP, and "N of M waypoints charted". The chart also draws, per world:
passed/not-charted status and per-world waypoint counts; the token split (the actual pieces
and source text); the sampling distribution (top-5 tokens with percentages); the boss
recall percentage and grade; streak/log numbers. None of that is in the alternative, and
`src/routes/CardPage.tsx` offers no adjacent text version — its intro paragraph is generic
prose, not the learner's data. A non-visual learner downloading "their chart" gets a
headline, not the chart.
**Fix:** build the alternative from the same `ChartModel`: either a `<desc>` inside the SVG
listing every world row, artefact values, recall, and log lines, or a visually-hidden (or
visible, `<details>`) "Your chart in text" section on CardPage rendered from the model.
The data is all already in `chart-model.ts` — this is presentation, not new plumbing.

### M-3 — Challenge questions are not programmatically associated with their answer controls (WCAG 1.3.1, 3.3.2)
In `src/components/player/ChallengePanel.tsx` the question renders as a sibling `<p>`, and
`src/components/player/AnswerSurface.tsx` gives each control group a generic screen-reader
legend — "Choose one answer" (multiple-choice), "Select every item that belongs"
(set-match). A screen-reader user tabbing into the radio/checkbox group hears the generic
instruction but not the question it answers; the association exists only visually. The same
pattern recurs in the Predict-Then-Play gate (`src/labs/shared/LabShell.tsx`,
`PredictionGate`): legend "Your call", prompt as an unassociated `<p>`.
**Fix:** give the prompt paragraph an `id` and reference it: make the fieldset
`aria-describedby` point at the prompt (and artefact line), or pass the prompt into
AnswerSurface and use it as the `<legend>` text. Keep the generic instruction as a hint
line inside the legend if it is still needed.

### M-4 — Focus is dropped to `<body>` when state-changing controls unmount (WCAG 2.4.3)
Three flows remove the focused element on success and never re-place focus:
- `src/components/player/OpenerSlot.tsx` — submitting replaces the "Answer the opener"
  button with the outcome block. The outcome has `role="status"` (so it is announced), but
  keyboard focus falls back to the document body; the next Tab restarts from the page top.
- `src/components/player/PressYourSeal.tsx` — completing the seal (including by keyboard
  hold) unmounts the `<button>` and mounts a static/animated `<span>`. Same focus loss, at
  the product's signature moment.
- `src/components/player/HintSheet.tsx` — buying the final hint tier unmounts the buy
  button.
**Fix:** on each transition, move focus to the outcome container (`tabIndex={-1}` +
`.focus()`, the pattern ChallengePanel already uses for verdicts) or to the section
heading. ChallengePanel/BossPlayerPage verdicts are the in-repo precedent — apply it here.

### M-5 — Lab controls and sequence buttons are far below the app's own target-size convention (WCAG 2.5.5 AAA guidance; app convention `min-h-11`)
The shell consistently uses `min-h-11` (44 px) for buttons. The labs and one player control
do not:
- `src/labs/tokenizer/TokenizerLab.tsx` and `src/labs/sampling/SamplingLab.tsx` use
  unstyled native buttons ("Reveal count", "Draw one token (seeded)", "Reset draws",
  PredictionGate's "Commit your call") at browser-default height (~21–27 px), and native
  `<input type="range">` sliders — the sampling lab's *primary* controls — whose thumbs are
  ~16 px in some browsers.
- `src/components/player/AnswerSurface.tsx` sequence-match "↑ Up" / "↓ Down" buttons
  (`px-2 py-1`, 0.75 rem text) measure ≈25 px tall — the only way to reorder, at roughly
  half the app's standard height.
**Fix:** give lab buttons the same `min-h-11` treatment (a shared lab button style in
LabShell or the labs' stylesheet), enlarge range thumbs via `::-webkit-slider-thumb`
(min 24 px, ideally 44 px hit area via padding), and raise the sequence buttons to
`min-h-11` with `px-3`.

### M-6 — The import file input is focusable but invisible, with no focus indicator (WCAG 2.4.7)
`src/features/profile/ProfileSections.tsx` (`SaveFileControls`) renders the real
`<input type="file" className="sr-only">` next to a proxy "Import progress file…" button.
`sr-only` keeps the input in the tab order, so a keyboard user tabs from the visible button
onto an invisible control with no visible focus anywhere on the page. (The proxy button is
the intended path; the input itself is a trap stop.)
**Fix:** add `tabIndex={-1}` to the file input (the button already proxies activation), or
style a visible focus ring on the wrapping control via `:focus-visible` on the input +
sibling selector. `tabIndex={-1}` is the one-line fix.

---

## Low

### L-1 — Seal button carries a permanent `aria-pressed={false}` (WCAG 4.1.2)
`src/components/player/PressYourSeal.tsx`: the action button has `aria-pressed={false}` but
is not a toggle — it unmounts on activation and the pressed state is a different element, so
the attribute never becomes true and misdescribes the control as a toggle button.
**Fix:** remove `aria-pressed`; the existing `aria-label` already describes the action.

### L-2 — Numeric answer: accessible name contradicts the visible label (WCAG 2.5.3)
`src/components/player/AnswerSurface.tsx` (numeric case): the visible label reads "Your
answer" but the input also has `aria-label="Answer in {unit}"`, which *replaces* the label
as the accessible name. Voice-control users saying "click Your answer" get no match.
**Fix:** drop the `aria-label` and let the wrapping `<label>` (which already includes the
unit text after the input) name the field, or make the aria-label start with "Your answer".

### L-3 — Focused verdict blocks show no visible focus indicator (WCAG 2.4.7)
`src/components/player/ChallengePanel.tsx` and `src/pages/BossPlayerPage.tsx` move focus to
the verdict `<div tabIndex={-1}>` — good practice — but the div carries `outline-none` and
no `:focus` style, so a sighted keyboard user gets no visual confirmation of where focus
landed (the block appearing is the only cue). (The `outline-none` on `<main>` in
`src/App.tsx` is the standard skip-target pattern and is *not* flagged.)
**Fix:** remove `outline-none` from the verdict containers, or add a focus style
(e.g. `focus:outline-2 focus:outline-[var(--brand)]`).

### L-4 — Per-keystroke live regions are chatty (WCAG 4.1.3 — quality, not conformance)
`src/labs/tokenizer/TokenizerLab.tsx` puts `aria-live="polite"` on the token count, which
re-announces on every keystroke's re-tokenisation; `src/features/level0/LevelZero.tsx` has
two `role="status"` counters (character/token count, discovery count) updating per keystroke
the same way. Polite queuing prevents interruption, but a screen-reader user typing a
sentence hears a stream of counts behind their typing echo.
**Fix:** remove `aria-live` from the per-keystroke counters (the values are read on demand
when the user navigates to them), or debounce the announcement. Keep per-*action* live
regions (draw results, verdicts, discovery stamps are fine as-is — discoveries change
discretely, the count line is the noisy one).

### L-5 — Placement step changes neither move focus nor announce (WCAG 2.4.3, 4.1.3)
`src/features/placement/PlacementRunner.tsx`: advancing replaces the step content in place.
Focus stays on the "Next" button (which survives), but nothing announces the new step — the
step heading is an `sr-only` `<h2>` whose text is only "Gatekeeper trial"/"Screen
question", and the visible step descriptor is a `<p>`. A screen-reader user must re-explore
to learn which trial they are on.
**Fix:** on step change, focus the step heading (make it `tabIndex={-1}` and include the
boundary/world name in its text), mirroring RouteFocus's pattern at page level.

### L-6 — Sequence reordering gives no position feedback (WCAG 4.1.3)
In `AnswerSurface.tsx` (sequence-match), after a Move up/down the item's new position is
nowhere announced; the buttons' labels name the item but not its position, so a non-visual
user must re-read the whole list after every move.
**Fix:** include position in the button labels ("Move "…"
...[truncated 5332 chars]