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
- QA pass on `rebuild-creative` @ e1781c6 DONE Dec 9, 2026: every gate
  passes, 16 defects logged (see QA findings).
- Figure registry DONE Dec 9, 2026 on branch `fig-registry` (from
  `rebuild-creative` @ 95db7db, pushed, not merged): the seven concept
  figures draw on the night plate; validator warnings 8 to 1 (see Figure
  registry).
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
   other concept blocks, never appear in Levels 1–3. On `fig-registry` both
   figures are registered and draw (unit-tested), but this page still does
   not render them; that needs a player change.
   Fixed on `fig-registry` in a second commit, which the owner approved in
   chat on Dec 9; see Figure registry below.
8. **Minor: validator false positive.** `lab-config-unknown-key` fires for
   w1-l1's `starterText`, which `src/labs/tokenizer/TokenizerLab.tsx:117`
   reads; `KNOWN_CONFIG_KEYS` in `scripts/lib/content-core.mjs` lacks it.
9. **Minor: no figure registry.** 7 `figure-registry-unimplemented` warnings;
   figure blocks render as dashed alt-text placeholders. Fixed on branch
   `fig-registry`; see Figure registry below.
10. **Minor: art direction split.** Only game-first levels (w1-l1 to w1-l3)
    render inside `.gq-scene`. `LevelPlayerPage` and `BossPlayerPage`
    (W1 L4 onward, W2 onward) render on the paper or dark app theme
    (`src/pages/LevelPlayerPage.tsx:256,291`, `src/pages/BossPlayerPage.tsx:203,344`).
    Scope 2 already plans to carry the scene there.
    Figures only: on `fig-registry` every plate is now the same night plate
    with one lavender-to-purple palette (owner direction, Dec 9: keep the
    background dark). The page split itself is unchanged.
11. **Minor: stale comment.** `src/components/player/ConceptBlocks.tsx:9`
    names `figure-registry-unavailable`; the validator rule is
    `figure-registry-unimplemented`. Fixed on branch `fig-registry`: the rule
    is now `figure-registry-unavailable`, matching `lab-registry-unavailable`,
    and the comment now describes the registry.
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

## Figure registry
Branch `fig-registry`, cut from `rebuild-creative` @ 95db7db (the QA commit),
Dec 9, 2026, in `~/genai-quest-rebuild`. The first commit fixes defects 9
and 11; the second fixes defect 7 and moves every plate to one night palette
(see Second commit). Mission configs untouched; the player changes are
listed under Judgment call.

### What was built
- `src/components/figures/registry.ts`: one `REGISTRY` map from `figureId` to
  `{ title, Component }`. `getFigure(id)` reads own keys only, so ids such as
  `constructor` or `__proto__` never resolve.
- `FigurePlate.tsx`: a registered figure draws on the night-scene plate
  (`.gq-scene`): a mono "Figure · title" line, the SVG inside `role="img"`
  with the block's alt text as its accessible name (the SVG itself is
  `aria-hidden`), and the caption below. An unregistered id keeps the old
  dashed alt-text frame, so a figure block never goes blank.
- `figures.css`: plate border and accent, art max 440 px wide, mono labels.
  The first commit keyed one accent per world on the player's `data-world`
  (W1 amber, W2 periwinkle, W3 mint, W4 lilac, W5 sky, W6 rose); the second
  replaced them with one lavender-to-purple palette.
- Seven SVG figures plus `figureKit.ts` (shared geometry helpers):

| figureId | Level | Drawing |
|---|---|---|
| `next-token-dial` | w1-l1 | "The cat sat on the" feeds a dial of next-token odds: mat 46%, floor 22, sofa 14, other 18 |
| `sorting-machine` | w1-l2 | "counting" stays one token, "Counting" splits into Count + ing; tally 6 words, 8 tokens |
| `switchboard` | w1-l4 | Head tabs 1–3; the query "it" cords to The .07, cat .62, slept .14, because .12; "was" masked; nested cords, width = attention weight |
| `workbench` | w1-l5 | Piles SYSTEM (pinned), DOCS (retrieved), REPLY (writing), HISTORY (grows) under a dashed window limit; old turns are next to go; the bench is re-read every turn |
| `roulette-wheel` | w1-l6 | Two still pies, T 0.5 (.53/.30/.13/.03) and T 1 (.40/.30/.20/.10); a top-p 0.8 fence keeps 2 slices against 3 |
| `prompt-bench` | w2-l1 | Tagged arrivals (tool, host, inside, user) land on SYSTEM/USER/TOOL/DATA benches; the injected "SYSTEM: refund" lands on DATA, still data |
| `exemplar-bench` | w2-l2 | Three pinned example tickets; a new ticket "please refund me" gets the answer chip "refund"; a WEIGHTS UNCHANGED lock bar |

### Motion and Still Ink
- CSS-only entrances on the motion tokens: lines draw (`stroke-dashoffset`,
  `--dur-scene`, `--ease-route`); labels fade and chips drop or pop
  (`--dur-draw`, `--ease-ink`); every duration scales by `--motion-scale`.
  Only transform, opacity and stroke-dashoffset animate.
- M1-18 holds: nothing spins or swings and there is no needle; the roulette
  wheels are still pies with fences.
- Still Ink: `prefers-reduced-motion: reduce` or `data-motion="reduced"`
  turns every figure animation off, and the static frame is the final frame.
  Checked in the browser with motion on: each figure settled on exactly its
  Still Ink frame (position, opacity and dash of every element), 8 to 22
  animations per figure, all finished by 1.63 s.

### Judgment call: one line into the player
The assignment says not to touch the player, but figure blocks render only
through `src/components/player/ConceptBlocks.tsx`, so no figure can appear
without it. Its `figure` case now returns `<FigurePlate block={block} />`
(one import, one case, the header comment). The first commit changed no
other player, page or mission file.

The second commit adds one more, approved by the owner in chat on Dec 9:
`src/pages/GameFirstLevelPage.tsx` renders the level's figure blocks
(defect 7). `GameFirstMission.tsx` and the mission configs are untouched.

### Validator
- `parseRegisteredFigures` in `scripts/lib/content-core.mjs` reads the
  `REGISTRY` keys from `registry.ts`, sharing the parser with
  `parseRegisteredLabs`; `scripts/validate-content.mjs` passes them in as
  `knownFigures`.
- With a registry, an unknown figureId is an error (`figure-unknown`).
  Without one (file missing or unparseable), figure blocks warn
  `figure-registry-unavailable`, renamed from `figure-registry-unimplemented`.
- `npm run validate`: warnings 8 to 1; only defect 8's
  `lab-config-unknown-key` remains.

### Tests (first commit): 25 new (852 to 877)
- `tests/unit/content/validate.test.ts`: registry-unavailable warning,
  registered id passes, `parseRegisteredFigures` (3 tests).
- `tests/unit/content/figure-registry.test.ts`: parsed keys equal the runtime
  registry; the seven ids; content figureIds and the registry agree both
  ways; a release-mode validate of all 54 levels has no errors and no
  `figure-*` finding.
- `tests/unit/player/figure-registry.test.tsx` (SSR): each of the seven
  plates renders its title, `role="img"` with the alt text, caption and SVG;
  the unregistered fallback; prototype keys never resolve; `ConceptBlocks`
  routes figure blocks to the plate; `figures.css` keeps its Still Ink and
  motion-token contract.

### Gates on `fig-registry` (first commit): all pass
Final run, after the visual-review fixes below; every gate exits 0.

| Gate | Result |
|---|---|
| `npm test` | pass: 60 files, 877 tests |
| `npm run validate` | pass: 54 levels, 1 warning (`lab-config-unknown-key`, defect 8) |
| `npm run validate -- --release` | pass: same 1 warning |
| `npm run build` | pass: entry JS 138.22 KB gz (rebuild-creative 138.21; the difference is lazy-chunk hash bytes, since figures ship in the level-route chunks), entry CSS 7.81 KB gz |
| `npm run test:e2e` | pass: 26 of 26 |
| `npm run lint` | pass: 0 problems |
| `npm run typecheck` | pass |
| CI extras | size-limit pass (entry JS 136.47 of 200 KB gz, CSS 7.71 of 30 KB gz); check-links, check-contrast, check-motion (76 files) pass; `npm audit --audit-level=high` pass (4 moderate, defect 12) |

The first e2e run exited 1: its `vite preview` web server would not start
while the visual-check preview of the same project was running. With that
server stopped, e2e passed 26 of 26. Environment, not product.

### Visual check (first commit)
Preview build, built-in browser, the five figures that render today (w1-l4,
w1-l5, w1-l6, w2-l1, w2-l2); w1-l1 and w1-l2 are covered by the unit tests
only (defect 7).
- Desktop 1024 and phone 390×844: night plate rgb(13, 14, 21), amber accent on
  W1 and periwinkle on W2, no text overlaps, nothing overflows the plate, no
  horizontal page scroll at 390. Smallest label 13.8 px on desktop, 10.1 px
  at 390.
- Light and dark app themes: the plate does not change; title and caption
  10.1:1; lowest label contrast 8.57:1 (prompt-bench), measured over each
  label's own chip or shape fill.
- Console: no messages.
- Independent review (subagent, text report only): light theme on all five
  at desktop and 390, dark theme spot check on roulette-wheel. All five
  pass, no blockers. Its nits were fixed before commit and re-measured in
  viewBox units (320×220) on the rebuilt preview:
  - workbench: the "re-read every turn" arc started on the SYSTEM label.
    Arc start moved up from y 100 to y 92; SYSTEM clearance 3.8 to 11.8,
    every label now 5.5 or more from the arc.
  - workbench: the four labels right of the window line sat 5.3 from the
    dashes. Moved to x 253: now 8.3, and still 6.8 or more inside the plate.
  - prompt-bench: the door tags crowded their row text ("inside" against
    "SYSTEM: refund"). Tags moved 2 left and row text 2 right: tag to text
    6 to 10, row text still 7.3 or more clear of the cords.
  - exemplar-bench: the three arrowheads met in one point on the ticket.
    Tips spread from x 156/160/164 to 134/160/186; gap between heads 0 to 22.
- Left as is: REPLY sits 12.3 right of "retrieved" on the row below (no
  overlap; 26.2 from DOCS). Roulette prints a share only on the top pocket
  (53% at T 0.5 against 40% at T 1) by design; the other pockets read by
  width and tint.
- Rechecking after a rebuild: unregister the service worker and clear its
  caches first. With `registerType: 'prompt'` the preview keeps serving the
  precached old build until the update prompt is accepted. By design, not a
  defect.

### Second commit: night palette and the game-first path
Owner direction in chat, Dec 9: better visuals, keep the background dark, and
use lavender to a slightly darker purple on top. The owner approved the
game-first page change in chat the same day.
- Palette: `--fig-*` tokens in `src/styles/tokens.css` (`:root`): mist
  #ddd6fe, lavender #c4b5fd, violet #a78bfa, accent #8b6cf0, purple #6d4fd8,
  deep #4b2fbf, and `--fig-plate-lit` #1c1838 (the brightest point of the
  plate glow). `figures.css` sets every plate's `--accent` to `--fig-accent`,
  draws a lavender hairline border and a purple glow over the night ground,
  and colors the plate title lavender. The per-world accents are gone: every
  plate looks the same in every world and app theme.
- Roles, enforced by `check-contrast` (new "figure plate" group in
  `scripts/lib/contrast-core.mjs`, 21 pairs; 86 in all, all pass):
  - text inks mist, lavender, violet need 4.5:1 on the night `--bg`,
    `--surface` and `--fig-plate-lit`; lowest 6.24 (violet on plate-lit);
  - marks accent and purple need 3:1; lowest 3.04 (purple on plate-lit);
  - fills: purple and deep take night `--ink` text (4.98, 7.62); mist to
    accent take night `--bg` text (lowest 5.04 on accent).
- Defect 7 fixed: `GameFirstLevelPage` renders every figure block of the
  level concept after the field notes, in a "Concept figures" section,
  through `FigurePlate`. w1-l1 now shows `next-token-dial` and w1-l2 shows
  `sorting-machine`.
- Tests: 1 new (877 to 878), in `tests/unit/player/figure-registry.test.tsx`:
  the game-first page maps its figure blocks to `FigurePlate`.
  `tests/unit/content/contrast.test.ts` now expects the "figure plate" group.
- Check: headless Chromium at 390×844 with reduced motion, progress seeded
  through w2-l1. All 7 figures render on their level pages with accent
  #8b6cf0 and title rgb(196, 181, 253); no console errors.
- Gates: all exit 0. `npm test` 60 files, 878 tests; validate and validate --release 54 levels, 1 warning (defect 8); build entry JS 138.22 KB gz, CSS 7.89 KB gz; size-limit 136.47 of 200 KB gz and 7.79 of 30 KB gz; e2e 26 of 26; lint, typecheck, check-links, check-contrast (86 pairs) and check-motion (76 files) pass; audit 4 moderate (defect 12).
- Deferred, per the owner ("push for now"): the inside of the seven SVGs
  keeps its own fills and only picks up the new accent through `--accent`;
  moving those fills onto the lavender ramp, and raising the label size, is
  a follow-up.

### Still open
- From W1 L4 on, the dark plate sits on the paper page until Scope 2 carries
  the scene there (defect 10, page level). In dark theme the plate matches
  the page and only its lavender border sets it apart.
- The SVG scales with the column, so labels shrink to 10.1 px at 390 px wide
  (fontSize 10 in a 320-unit viewBox). Target: 11 minimum, 12 for primary
  labels.
- Figure internals are not yet on the lavender ramp (see Second commit).
