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

## QA findings
QA pass on `rebuild-creative` @ e1781c6, Dec 9, 2026, in `~/genai-quest-rebuild`.
Product code untouched; this section is the only change.

### Gates: all pass, no gate failures
| Gate | Result |
|---|---|
| `npm test` | pass: 58 files, 852 tests |
| `npm run validate` | pass: 54 levels, 8 warnings (7 `figure-registry-unimplemented`, 1 `lab-config-unknown-key`) |
| `npm run validate -- --release` | pass: same 8 warnings |
| `npm run build` | pass: entry JS 138.21 KB gz, entry CSS 7.80 KB gz |
| `npm run test:e2e` | pass: 26 of 26 |
| `npm run lint` | pass: 0 problems |
| `npm run typecheck` | pass |
| CI extras | size-limit pass (entry JS 136.46 of 200 KB gz, CSS 7.71 of 30 KB gz); check-links, check-contrast, check-motion pass; `npm audit --audit-level=high` pass |

### Play-through: World 1 Levels 1–3
Preview build, built-in browser, phone 390×844 (touch emulation) and desktop
1024×768, fresh save per run. Both viewports behaved the same.
- L1, L2 and L3 completed end to end on both viewports: mission, play, field
  notes, final test, completion. Every gate and challenge was also answered
  wrong first.
- Wrong answers: neutral copy, no red flash, no lives, no attempt cap, XP
  never drops.
- Progress survives reload (`w1-l1` completed, challenge passed, best score 1).
- Map updates after each level: L1–L3 charted, L4 ready, L5–L6 locked,
  gatekeeper not yet passed; 215 XP after L1–L3.
- No console errors, no audio elements, no horizontal overflow.
- Not covered: stopwatch timing of the first action, reduced motion,
  keyboard Tab order, failed network requests (about 218 requests on phone
  were not filtered).

### Defects
Major blocks or misleads play; minor is polish or a missed brief bar; doc is
this handoff file.
1. **Major: World map cards overlap.** On `/world/world-01` at 390 px, L3's
   card covers L2, L7 covers L4 and L8 covers L5; at 1024 px L8 still
   overlaps L5. Tapping L2's centre opens L3 (`elementFromPoint` there returns
   the L3 link), and card titles truncate. Cause:
   fixed-width cards (`w-[11.5rem]`) placed at percentage positions on a map
   about 480 px wide (`src/routes/WorldPage.tsx:180-184`).
2. **Minor: L3 wrong answer prints raw grader output.** The challenge feedback
   reads "Positional information must be switched on — got false… got
   "same-vector"… got false." The `— got ${JSON.stringify(actual)}` suffix
   from `src/graders/grade.ts:133` reaches the player unformatted.
3. **Minor: opening a level banks 20 XP before any play.** The lab's first
   state emission on mount calls `completeLab` (`LAB_XP = 20`) in
   `src/pages/GameFirstLevelPage.tsx:139-160`; `src/pages/LevelPlayerPage.tsx:138`
   has the same seam. L1's header reads 20 XP with no answer given, which
   weakens the real-stakes bar.
4. **Minor: phone tap targets under 44 px.** Number inputs 144×39,
   "Back to The Token Coast" 161×20, source links 17–37 px tall,
   "Begin Waypoint 1" 111×17. Radio and checkbox labels pass at 44 px.
5. **Minor: first control is about two screens down.** The Predict-Then-Play
   gate sits at y≈1603 on phone and y≈1092 on a 768 px desktop; the first
   screen is a mission card with no control. Not stopwatch-timed, but the
   play-within-10-seconds bar is likely missed.
6. **Minor: text bursts over 40 words.** Field notes run 207–214 words;
   several prompt blocks run 41–47 words.
7. **Minor: figures never shown on the game-first path.**
   `GameFirstLevelPage` renders only the formula concept block, so the
   `next-token-dial` (w1-l1) and `sorting-machine` (w1-l2) figures, and the
   other concept blocks, never appear in Levels 1–3.
8. **Minor: validator false positive.** `lab-config-unknown-key` fires for
   w1-l1's `starterText`, which `src/labs/tokenizer/TokenizerLab.tsx:117`
   reads; `KNOWN_CONFIG_KEYS` in `scripts/lib/content-core.mjs` lacks it.
9. **Minor: no figure registry.** 7 `figure-registry-unimplemented` warnings;
   figure blocks render as dashed alt-text placeholders. Fixed on branch
   `fig-registry`.
10. **Minor: art direction split.** Only game-first levels (w1-l1 to w1-l3)
    render inside `.gq-scene`. `LevelPlayerPage` and `BossPlayerPage`
    (W1 L4 onward, W2 onward) render on the paper or dark app theme
    (`src/pages/LevelPlayerPage.tsx:256,291`, `src/pages/BossPlayerPage.tsx:203,344`).
    Scope 2 already plans to carry the scene there.
11. **Minor: stale comment.** `src/components/player/ConceptBlocks.tsx:9`
    names `figure-registry-unavailable`; the validator rule is
    `figure-registry-unimplemented`.
12. **Minor: 4 moderate `npm audit` advisories** (glob, minimatch). The CI
    gate runs at `high`, so it passes.
13. **Doc: header points to a missing brief.** Line 3 cites
    `docs/rebuild-brief-mac-claude.md`, which exists only on
    `rebuild-game-first`.
14. **Doc: Rules say "Branch: rebuild-game-first"**, but the lead lane is
    `rebuild-creative`. The brief on `rebuild-game-first` also says to commit
    there and not push.
15. **Doc: Current state is stale.** It calls `rebuild-creative` "not pushed"
    in worktree `~/workspace/gq-rebuild`; the branch is on origin. Scopes 1–5
    are all unticked though Wave 1 (Scope 1) is reported done.
16. **Doc: entry JS size differs.** Current state says 142.03 KB gz; measured
    at e1781c6: 138.21 KB gz (vite) and 136.46 KB gz (size-limit).

### Observations (not defects)
- The final test passes without doing the lab: in L2 the lab was skipped and
  the challenge still passed, so field orders do not gate it.
- Field notes spend XP (10, 25, 50 per tier; `src/engine/hints.ts:19`) and the
  frame copy says so on purpose (panel ruling M1-14). Spending is a choice,
  not a penalty, but it sits close to the brief's no-XP-loss bar.
- Desktop `scrollWidth` 1009 against a 1024 viewport is the 15 px scrollbar,
  not overflow.
- The predict gate's wrong-answer reveal (candidate percentages plus the real
  token split) is strong: neutral and informative.
- Map nodes are a plain link list in `main` with no list or nav landmark;
  the map SVG is `aria-hidden`.
- `check-links` checks offline only; it cannot detect dead links.
- Phone load fetched about 218 requests; every level chunk appears to be
  prefetched.
