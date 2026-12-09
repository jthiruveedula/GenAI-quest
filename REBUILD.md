# GenAI Quest — REBUILD checklist (session handoff file)

Read `docs/rebuild-brief-mac-claude.md` first — it carries the creative bar.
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
- Wave 1 (the Scope 1 / M1 proof) DONE Dec 8, 2026 on branch
  `rebuild-creative` (worktree `~/workspace/gq-rebuild`, not pushed —
  the parent reconciles it with `rebuild-game-first`): living
  night-Atlas map + territory scenes; a config-driven mission engine
  (per-level MissionConfig — later waves add configs, not code);
  World 1 Levels 1–3 fully playable in the new loop (mission → play
  with live field orders → earned field notes → final test on the
  same machine → completion ritual); Sorting Machine choreography
  and the authored predict-then-reveal bench wired. Gates: unit 852,
  e2e 26, typecheck / lint / check-motion / validate clean, entry JS
  142.03 KB gz (< 200). Proof shots (390×844): docs/rebuild-proof/.
  Two phantom-order bugs found by the new e2e and fixed (idle demo
  emissions are not play; the return-visit restore now snapshots
  labCompleted at session entry).
- Next: Scope 2 — one MissionConfig per remaining level (a facts
  reader per new lab kind, first time that kind is configured);
  carry the scene to the standard player / boss / profile.
- Blockers: none.
