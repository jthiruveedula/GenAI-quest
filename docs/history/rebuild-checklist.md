# GenAI Quest — REBUILD checklist (session handoff file)

Read `docs/history/rebuild-brief-mac-claude.md` first — it carries the creative bar.
This file is the live state: every session updates it before it stops.

## Rules for every session
- One scope per fresh session. Finish the scope, push, update this file, stop.
- Commits as Jagadeesh Thiruveedula <34623941+jthiruveedula@users.noreply.github.com>.
- Branch: rebuild-game-first. NEVER merge to main, never publish a release —
  the owner reviews first.
- Compact at ~70% context: commit first, then compact, keep going.
- Screenshots: delegate to a subagent that reports numbers/verdicts in text;
  never paste screenshots into the top-level session.

## Scopes
- [ ] **Scope 1 (M1)** — the new game loop, proven on World 1 Levels 1–3,
      playable end to end: living map shell, play-in-10-seconds level flow,
      animated machine internals, earned notes, final test, completion ritual.
      Gates on the levels touched. Push.
- [ ] **Scope 2** — loop generalized; Worlds 1–2 fully converted (16 levels
      + 2 bosses). Push.
- [ ] **Scope 3** — Worlds 3–4 converted (16 levels + 2 bosses). Push.
- [ ] **Scope 4** — Worlds 5–6 converted (16 levels + 2 bosses). Push.
- [ ] **Scope 5 (M3)** — old-save migration verified, full regression
      (lint, typecheck, unit, e2e, validate, audit, build <200 KB gz),
      PR to main opened with evidence. NO release. Push.

## Current state
- Branch created Dec 8, 2026 from main @ v1.2.2 (live site stays v1.2.2).
- Next: Scope 1.
- Blockers: none.

## Concept figures
The seven concept figures (w1-l1, l2, l4, l5, l6, w2-l1, l2) are ported from
PR #24 onto main: `src/components/figures/`, one lavender palette (`--fig-*`)
on a `[data-scene]` plate, shown on the standard player and the game-first
level page (there they arrive with the dial field note, after the prediction).
Each plate reads its drawn values to screen readers.
