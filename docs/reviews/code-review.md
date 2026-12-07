# Code Review — GenAI Quest (M1 tree, HEAD `3548a9e` + in-flight P0 seam fix)

Reviewer: Code Reviewer (read-only; this report is the only file written).
Scope: `src/` (engine, storage, graders, content loader, labs, pages, components, routes),
`scripts/` validators, and the unit/e2e test suites. The player/lab emission seam was
excluded per brief (a P0 fix for it is in flight in the working tree — `emit-guard.ts`,
`useLabEmit.ts`, modified labs/player — and is noted only where it intersects other findings).

**Verification performed:** full read of storage, graders, engine, loader, structure,
both player pages, App, ProgressContext, registry, validators (`content-core.mjs` end to
end), CI workflow; `npm run test` executed (see C-1 — the result contradicts the
"493 green" headline and is itself a finding).

## Severity counts

| Severity | Count |
|---|---|
| Critical | 1 |
| High | 3 |
| Medium | 5 |
| Low | 8 |

---

## Critical

### C-1. The `npm test` gate is red: Vitest collects the Playwright specs
- **Where:** `vite.config.ts` (no `test` field at all), no `vitest.config.*` exists;
  `tests/e2e/*.spec.ts` (5 files, added by M1-T11).
- **Evidence (reproduced by this reviewer):** `npm run test` → **504 unit tests pass,
  but 5 test files fail** with "Playwright Test did not expect test() to be called
  here", and the command **exits 1**. The unit files themselves are green; the gate
  command is not. Every "N/493 tests green" report since T11 landed has been true of
  the unit files and false of the gate.
- **Impact:** the CI `unit` job (`.github/workflows/ci.yml`, `npm run test`) fails on
  every push/PR; worse, a red-by-default gate trains everyone to ignore gate output —
  the exact failure mode the validators below depend on not happening.
- **Fix:** add a Vitest config (or `test` field in `vite.config.ts`) with
  `include: ["tests/unit/**/*.test.{ts,tsx}"]` (and keep `--passWithNoTests` honest by
  asserting a minimum file count in CI, or drop the flag). One-time check that
  `test:unit` and `test:e2e` partition the suites with no overlap and no orphans.

## High

### H-1. The async content path has no error surface — and the loader poisons its own cache on failure
- **Where:** `src/content/loader.ts:113-130` (`loadWorldLevelsAsync`); consumers at
  `src/pages/LevelPlayerPage.tsx:99`, `src/pages/BossPlayerPage.tsx:105,117`,
  `src/routes/MapHome.tsx:44`, `src/routes/WorldPage.tsx:31`,
  `src/routes/PlacementPage.tsx:28`, `src/routes/ProfilePage.tsx:49`,
  `src/routes/CardPage.tsx:42`; no `ErrorBoundary` anywhere in `src/App.tsx`.
- **Defect chain:** (1) `worldPending` is only deleted inside the success `.then`
  (`loader.ts:125`); if any level file fails `parseLevel` or a chunk fetch fails, the
  **rejected promise stays in `worldPending` forever** and every later call for that
  world returns the same rejection — the world is unloadable for the whole session.
  (2) Every consumer does `void load…Async().then(() => setLoaded(true))` with **no
  `.catch`** — so on failure the page sits on "Unrolling the chart…" indefinitely,
  with an unhandled promise rejection and no retry, no message, no telemetry.
  (3) There is no React error boundary, so a render-time throw in any lazy route
  unmounts the whole shell (the P0's white-screen symptom had this as an amplifier).
- **Fix:** in the loader, attach a rejection handler that deletes the `worldPending`
  entry (so a later navigation retries) and rethrows; in each page, track an error
  state and render a retry affordance; add one `ErrorBoundary` around `<Routes>` in
  `App.tsx` with a reload/reset fallback. Add a loader test that a rejecting world
  load can succeed on a second call.

### H-2. The release fact-check gate never fires in automation
- **Where:** `.github/workflows/ci.yml:60` (content job runs plain `npm run validate`
  for **all** events, including `release`); `scripts/validate-content.mjs:19`
  (release mode only via `--release` / `GENAI_QUEST_RELEASE=1` — nothing in CI sets
  either); `scripts/lib/content-core.mjs` `factcheck-gate` and the M1-13 fault-kind
  gates (warning in dev, error only in release mode).
- **Impact:** the §5.2 rule "published content must be fact-check signed-off" is
  currently a *warning on every World 1 file* (all 9 are `pending`). Publishing the
  v1.0.0 release tag would run the identical non-release validation and deploy —
  the gate that exists precisely to stop that cannot fire on any automated path.
  The same applies to the M1-13 combination/symptom fault-kind migration gate.
- **Fix:** in the `content` job, run `npm run validate -- --release` (or set
  `GENAI_QUEST_RELEASE: "1"`) when `github.event_name == 'release'`; ideally also
  make the deploy job depend on a release-mode validation job rather than reusing
  the push-mode one.

### H-3. `lab.config` — the interactive heart of every level — is validated by no build-time layer
- **Where:** `schemas/level.schema.json`, `definitions.lab.properties.config`: the
  object declares only `faults` and `simulatedDataLabel` and has **no
  `additionalProperties: false`**, so every other config block passes the schema
  unchecked. The custom layer (`scripts/lib/content-core.mjs`) checks only
  `opener.sourceLevel` and boss `faults`. Nothing anywhere validates the shapes of
  `prediction`, `mastery`, `shortcutVariant`, `stations`, `targetState`,
  `examples`, or `candidates`.
- **Impact:** the project's "content is schema-validated JSON" guarantee stops
  exactly where learner-facing behaviour begins. The only defence is the runtime
  defensive readers (`src/components/player/player-lib.ts`, `src/labs/shared/
  prediction.ts`, lab-internal parsers), and they degrade **silently**: a typo'd
  `prediciton` block, a malformed mastery map, or a stations block with swapped
  keys ships green and simply removes a feature or changes a grade in production.
  The L3/L6 state-contract bug found earlier in M1 is this hole's first casualty;
  it was caught by a hand-written contract test, not by validation.
- **Fix:** add typed schema definitions for each known config block and set
  `additionalProperties: false` on `lab.config` (or, if openness is deliberate,
  add a custom-layer shape check per known block in `content-core.mjs` plus a
  warning for unrecognised top-level config keys, so a typo at least surfaces).

## Medium

### M-1. `ProgressContext.update` performs storage I/O inside the React state updater
- **Where:** `src/components/ProgressContext.tsx:31-39`; cost lands in
  `src/storage/progress.ts:805-810` + `:678-688` (`backupRaw`).
- **Problem:** `saveProgress(next)` runs inside the `setProgress` updater function.
  Updaters must be pure: React may invoke them twice (StrictMode dev double-invoke)
  and may discard/replay them. Each invocation also triggers `backupRaw`, which
  `JSON.parse`s the previous save and runs a full `migrateToCurrent`/`normalize`
  over it — so every state update pays a full parse+validate of the old save, and
  the write happens during render-phase bookkeeping rather than as a committed
  side effect.
- **Fix:** compute `next` from a ref/current snapshot outside the updater (the
  player pages already keep `progressRef` for this pattern), or move the save into
  a `useEffect` keyed on the progress value. Keep `backupRaw`'s parse, but only on
  the committed write.

### M-2. Duplicated structure derivation that can drift — the shared builder exists and is bypassed
- **Where:** `src/pages/LevelPlayerPage.tsx:72-77` and
  `src/pages/BossPlayerPage.tsx:72-77` define a byte-identical local
  `currentStructure()` that re-implements `buildStructure()` in
  `src/routes/structure.ts:84-89` — the function whose header says it exists so
  "nobody re-derives structure locally". `player-lib.ts`'s `buildPlayerStructure`
  is a second, delegate layer over the same builder.
- **Impact:** today they agree; the first future edit to one copy (e.g. a fork-rule
  change in the shell builder) silently desynchronises the player's gate maths
  from the map's. This is the same drift class as the `hasShortcutVariant`
  (structure.ts) vs `parseShortcut` (player-lib.ts) pair — currently equivalent,
  held together by a comment and a guard test rather than by shared code.
- **Fix:** delete both local copies and call `buildStructure()`; collapse
  `buildPlayerStructure` or keep it as the single sanctioned alias and have the
  pages use it consistently.

### M-3. Validator rules that cannot fail (false confidence in `scripts/`)
- **Where:** `scripts/validate-content.mjs` (never passes `knownFigures`);
  `scripts/lib/content-core.mjs:334-340`; `scripts/validate-content.mjs:47-60`
  (`loadRegisteredLabs`); `scripts/check-links.mjs` + CI content job.
- **Details:**
  1. **Figure registry check is inert.** `validateAll` only enforces
     `figure-unknown` when `options.knownFigures` is supplied; the CLI never
     supplies it, so every figure block takes the "figure-registry-unavailable"
     warning branch forever. A level can reference a nonexistent figure and
     validation stays green (the player renders alt text in a dashed frame —
     graceful, but the registry rule advertised in §5.4 does not exist in
     practice).
  2. **Lab-registry check is a substring heuristic over a hardcoded list.**
     `loadRegisteredLabs` filters a hardcoded lab-type list by
     `src.includes('"tokenizer"')` against `registry.ts` source. A commented-out
     or merely mentioned type passes; a genuinely new lab type registered in
     `registry.ts` but not added to the script's hardcoded list **false-fails**
     content that uses it. The registry already exports `REGISTERED_LAB_TYPES`
     — the validator should consume the real export (or a generated JSON)
     instead of grepping.
  3. **Link checking never checks links in CI.** `check-links` runs offline
     (syntax/host shape only) unless `--online` is passed; CI passes nothing,
     so dead `goDeeper` URLs are undetectable by the gate that claims them.
     (Acceptable as a deliberate offline choice — but then the CI job name and
     README should say "link syntax", or a scheduled online run should exist.)
- **Fix:** wire a real figure registry (even an explicit list file) into the CLI;
  derive registered labs from the registry module; add a weekly/on-demand
  `--online` link run.

### M-4. `normalizeProgress` repairs types but not ranges — imported saves can carry impossible values
- **Where:** `src/storage/progress.ts:298` (`bestScore01` accepted at any
  non-negative value), `:364-373` (streak `current`/`longest`/`freezesBanked`
  accept non-integers), `:324` (`xp`/`lifetimeXp` accept non-integers).
- **Impact:** `passChallenge` clamps scores on write, but a hand-edited or
  imported save with `bestScore01: 5` normalizes cleanly; `masteryGrade` clamps
  at derivation, but the completion Chart consumes `bestScore01` as boss recall
  directly (`src/features/card/chart-model.ts`), so the shareable artefact can
  render >100% recall. Fractional XP/streaks similarly survive import.
- **Fix:** clamp `bestScore01` to `[0, 1]` and `Math.floor`/validate integers
  for XP, attempts-adjacent counters, and streak fields inside
  `normalizeProgress` — the one choke point every save (load, import, migrate)
  already passes through.

### M-5. `exportProgress` does not persist the `lastExportAt` it stamps
- **Where:** `src/storage/progress.ts:837-843`.
- **Problem:** it sets `current = { ...data, lastExportAt }` in memory but never
  calls `saveProgress`. If the session ends before any unrelated save, the
  export timestamp — the thing the first-boss save prompt and profile UI use to
  judge backup freshness — is lost, despite the T10 behaviour being described
  as stamping it durably. (Callers that separately `update()` mask this; the
  storage-level contract is still broken for any future caller.)
- **Fix:** `saveProgress(current)` before returning the JSON (or document that
  callers must save, and remove the in-memory stamp so the lie is visible).

## Low

### L-1. Dead code with live tests
- `src/engine/placement.ts:37` `recommendWorld` — superseded by M1-15 boundary
  scoring; zero callers in `src/`, exercised only by
  `tests/unit/engine/badges-placement.test.ts`. Either delete it and its tests
  or mark it `@deprecated` in the index export; "retained for compatibility"
  with no consumer is drift bait.
- `src/engine/grades.ts:100` `gradeImproves` and `src/engine/leitner.ts:102`
  `dueConceptCount` — zero callers in `src/` (tests only). `dueConceptCount`
  is notable: it was built for the header "N surveys due" chip (R2 Finding 9),
  and `src/components/Header.tsx` contains no Leitner/due surface at all — the
  export is dead because the feature it serves was never wired.
- `src/storage/progress.ts` `scheduleSaveProgress`/`flushScheduledSave` — no
  callers outside the module's own re-exports; all app saves are immediate.
  There is also no `beforeunload` flush anywhere, so if anything ever adopts
  the debounced path, tab-close loses the last 250 ms by design.
- `eslint.config.js` carries an override block for `src/models/
  embedding.worker.ts`, a file that does not exist.

### L-2. `recommendWorldFromBoundaries` trusts caller ordering
- **Where:** `src/engine/placement.ts:143-166`. The ordered walk ("first
  unproven boundary stops placement") iterates `results` in array order;
  nothing sorts by structure/band order. Today's only caller
  (`src/features/placement/placement-lib.ts:92-131`) assembles results in
  boundary order, so behaviour is correct — but the engine function's own
  contract is one careless caller away from silently misplacing a learner.
- **Fix:** order results by the bands/structure inside the function, or assert
  the order and fail loudly in dev.

### L-3. `parseMastery` collapses a partially-authored threshold map
- **Where:** `src/components/player/player-lib.ts:126-132`. If content authors
  only one rung (say `B: 0.6`), the fallbacks derive `s = a = b = 0.6`, so any
  pass at the B cutoff earns S. `grades.ts`'s `saneThresholds` enforces
  monotonicity, not separation.
- **Fix:** require at least the authored rungs to keep their identity — e.g.
  fall back to the *default ladder's* corresponding rung (not the neighbouring
  authored one) when a rung is missing.

### L-4. Tokenizer load failure is cached for the whole session
- **Where:** `src/labs/tokenizer/tokenizerEngine.ts:100-117`. The cache stores
  the load **promise** keyed only by kind; a transient fetch failure resolves
  `null` and is cached, demoting the lab to the demo tokenizer until reload
  (honestly labelled, so impact is pedagogical, not correctness). The cache key
  also ignores the injectable `deps`, which makes the test seam order-dependent.
- **Fix:** cache successes only; on `null`, evict so the next mount retries.

### L-5. Sync loader accessors re-sort and linear-scan on every call
- **Where:** `src/content/loader.ts:157-168` — `loadLevels()` flattens and
  re-sorts the whole cache per call; `getLevel` linear-scans it. Both are
  called from render paths (`currentStructure`, player pages). Harmless at 9
  levels; at 54 units × per-render it becomes real work for nothing.
- **Fix:** memoise the flattened sorted list keyed on cache version; back
  `getLevel` with a `Map`.

### L-6. Repeated hand-rolled helpers and shallow casts on the content boundary
- `isRecord` is independently defined in 5 files (`graders/grade.ts`,
  `storage/progress.ts`, `components/player/player-lib.ts`,
  `routes/structure.ts`, `features/card/chart-model.ts`); `localToday`
  (`player-lib.ts:266`) duplicates `localDateString` (`storage/progress.ts`)
  verbatim. One shared `src/lib/guards.ts` (name illustrative) ends the class.
- Grader-spec casts check only `typeof kind === "string"` before
  `as unknown as GraderSpec` (`player-lib.ts:68`, `labs/shared/prediction.ts:46`,
  `labs/shared/LabShell.tsx:92`). `grade()` fails safe on malformed specs, so
  the blast radius is silent feature loss, not wrong grades — but it compounds
  H-3: with no build-time config validation, these casts are the *only* line,
  and they check almost nothing.

### L-7. `streak.parseDay` accepts impossible calendar dates
- **Where:** `src/engine/streak.ts:38-42`. `Date.UTC(2026, 1, 31)` rolls to
  Mar 3, so `"2026-02-31"` parses and diffs self-consistently. Impact is
  negligible (dates are machine-generated), but a round-trip check
  (`formatDay(parseDay(s)) === s`) is a one-line hardening of the date layer
  every engine rule stands on.

### L-8. Cosmetic: duplicated score computation in the numeric grader
- **Where:** `src/graders/grade.ts:352-353` computes `score01` with a
  pass-conditional and then recomputes the same conditional in the return
  object. Harmless; fold into one expression during the next graders touch.
  (Also noted: numeric challenges with `target: 0` get a zero-width tolerance
  band — only an exact 0 passes. If any future cost level targets 0, it needs
  an absolute-tolerance escape hatch in the spec.)

---

## Test quality — are the tests asserting behaviour or implementation?

Mixed, and better than most — with one structural problem (C-1) and one habit
to watch.

**Behaviour-first, genuinely good:** the engine suites (`xp`, `streak`,
`leitner`, `unlock`, `hints`, `ranks`, `grades`) assert state transitions and
exact XP/streak outcomes across multi-day scenarios; the storage suite drives
the store through injected backends, including the committed v0 fixture
(`tests/unit/storage/fixtures/v0.json`), quota failure, corruption quarantine,
and backup fallback; the grader suites assert pass/fail + feedback content per
kind, including boundary values (inclusive tolerance edge, minRecall defaults).
The state-contracts test (labs × real content × real `grade()`) is exactly the
test that should exist at a config boundary — and is currently the *only*
thing standing where H-3 says validation should be. The Playwright suite
earned its place on its first run by catching the emission P0.

**Implementation-pinning, brittle:** 8 test files read source text
(`readFileSync`) and assert on it — most heavily
`tests/unit/shell/shell-wave.test.ts` (asserts e.g. that `Header.tsx`
contains the literal string `import { PRESS_SPRING } from "../labs/motion"`
and does *not* match `/stiffness:\s*\d/`), `tests/unit/shell/structure.test.ts`,
and the pin sections of `tests/unit/player/lab-emission-seam.test.ts`. These
tests encode *where* a value lives, not *what the app does*: a refactor that
preserves behaviour but moves the spring constant breaks them, and —
symmetrically — they pass while the behaviour they guard is broken, as long
as the strings remain. The seam test is the honourable exception in method:
its harness drives the real guard functions with the actual flood pattern and
asserts bounded counts (behaviour), using pins only for wiring. The
contrast/motion "gates as tests" sit in between: their detectors are
fixture-tested (good), but the wrapper tests assert on the real tree, so they
fail on content, not on detector regressions.

**Coverage shape:** there is no DOM test environment — React behaviour is
covered by SSR-string assertions and lib-level tests, so the only true UI
behaviour coverage is the 12 Playwright runs. That makes C-1 (the unit gate
collecting — and failing on — the e2e files) and the e2e suite's health
disproportionately important: between them they are the whole UI safety net.

**Count honesty:** at review time the suite is 504 unit tests passing across
40 files, plus 5 e2e files failing *collection under Vitest* (they pass/fail
on their own terms under Playwright). Reports should quote the gate's exit
code, not the passing-test count.

## What's genuinely good (calibration)

- **Graders** (`src/graders/grade.ts`) are the strongest module in the tree:
  a never-throws entry point, malformed specs/submissions returning stable
  failing results instead of exceptions, deterministic (seeded RNG, no
  `Date.now`/`Math.random`), labelled learner-facing feedback that never
  leaks internal ids, and score semantics documented per kind.
- **Storage failure posture** is unusually disciplined: quarantine-never-zero
  for corrupt saves, backup-before-migration and before-import, a repair-don't-
  reject normaliser with per-field rationale, an honest `SaveResult` instead
  of exceptions, and the sync-vs-debounced API tension called out in the
  header rather than papered over.
- **Engine purity and anti-farming:** every engine function is pure,
  XP-once-ever is enforced in exactly one place, extras-banking for the boss
  S grade is derived from grader output rather than UI state, and rank is
  derived (never stored) so rule changes can't strand a save.
- **The validator's cross-file layer is mostly real:** prerequisite cycle
  detection, opener-source charting, fork quotas, boss artefact fingerprinting,
  rank-supply accounting, and hint-table/engine parity all have negative
  fixtures in `tests/unit/content/validate.test.ts` — the findings in M-3 are
  about three specific inert rules, not the approach.
- **Invariants are enforced where claimed:** the ESLint `localStorage` ban
  (§6.1) is real and the tree is clean under it; the contrast and motion
  gates have fixture-pinned detectors and currently pass on the real tree;
  the content loader's per-world splitting keeps its promise (sync accessors
  are honestly documented as cache-backed rather than pretending to be live).
- **The process catches things:** the e2e suite found a P0 on its first run,
  the panel found the boss-grading contradiction, and this review's C-1 was
  found by running the gate rather than trusting its summary. The findings
  above are what a codebase at this stage should have: a strong core, and
  risk concentrated at the seams (async loading, config validation, gate
  wiring) rather than in the domain logic.
