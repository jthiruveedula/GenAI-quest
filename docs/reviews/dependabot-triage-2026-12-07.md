# Dependabot triage — 2026-12-07 (Wave C, branch `deps-triage`)

All 17 open Dependabot PRs (#2–#18) triaged into ONE combined branch
instead of 17 merges. Every PR's change was applied at its exact target
version (Actions bumps use the exact SHA pins from each PR's diff), the
npm bumps were landed in four risk groups, and the full gate suite was
run after each group. **Result: all 17 PRs are merge-ready via this
branch; none held.**

First commit on the branch bumps the package version to **1.2.0**, so
the release gate stays closed when this merges — v1.2.0 ships only when
a `v1.2.0` release is published (release-gate discipline).

## Verdicts

| PR | Bump | Verdict | Notes |
|----|------|---------|-------|
| #2 | actions/checkout 4.4.0 → 7.0.1 | ✅ Merge-ready | SHA pin updated in ci.yml + codeql.yml (all 10 call sites) |
| #3 | actions/upload-pages-artifact 3.0.1 → 5.0.0 | ✅ Merge-ready | SHA pin from PR diff |
| #4 | github/codeql-action/analyze 3.39.5 → 4.39.5 | ✅ Merge-ready | SHA pin from PR diff |
| #9 | github/codeql-action/init 3.39.5 → 4.39.5 | ✅ Merge-ready | SHA pin from PR diff |
| #8 | actions/setup-node 4.4.0 → 7.2.0 | ✅ Merge-ready | SHA pin from PR diff (7 call sites) |
| #7 | actions/deploy-pages 4.0.5 → 5.0.1 | ✅ Merge-ready | SHA pin from PR diff |
| #6 | SonarSource/sonarqube-scan-action 5.1.0 → 8.5.1 | ✅ Merge-ready | SHA pin from PR diff; scan job still self-skips until SONAR_TOKEN exists |
| #17 | @types/node 22 → 26.6.11 | ✅ Merge-ready | Group A; typecheck green |
| #11 | @size-limit/file 11.2.0 → 14.3.0 | ✅ Merge-ready | Group A; required companion bump of the `size-limit` core to 14.3.0 (the preset declares `peer size-limit@14.3.0` exactly; Dependabot opened no core PR). Size gate green |
| #13 | eslint-plugin-react-refresh 0.4.26 → 0.5.8 | ✅ Merge-ready | Group A |
| #18 | eslint 9.39.5 → 10.16.0 | ✅ Merge-ready | Group B; see fix 1 below |
| #12 | @eslint/js 9.39.5 → 10.0.1 | ✅ Merge-ready | Group B |
| #5 | eslint-plugin-react-hooks 5.2.0 → 7.1.1 | ✅ Merge-ready | Group B; see fix 2 below |
| #16 | vite 6.4.6 → 8.4.1 | ✅ Merge-ready | Group C; Rolldown build green, entry shrank 139.5 → 134.25 kB gz |
| #10 | @vitejs/plugin-react 4.7.0 → 6.3.1 | ✅ Merge-ready | Group C; see fix 3 below |
| #15 | vite-plugin-pwa 1.3.0 → 2.0.0 | ✅ Merge-ready | Group C; precache unchanged (11 entries, 440 KiB), offline e2e green |
| #14 | vitest 4.1.12 → 5.1.2 | ✅ Merge-ready | Group D; zero config changes — the `vitest/config` defineConfig and the unit/e2e partition (code-review C-1) work unchanged |

**Held PRs: none.**

## Fixes applied along the way

1. **ESLint 10 `no-useless-assignment`** (new core rule) flagged one
   genuinely dead assignment in `src/storage/progress.ts` (the legacy
   migration catch re-assigned `parsed = null`, which the initializer
   already guaranteed). Removed; behaviour identical, storage tests
   green.
2. **react-hooks 7's new React Compiler rules** (`set-state-in-effect`,
   `immutability`, `refs`) joined `recommended` in v7 and flag six
   deliberate, reviewed patterns in shipped code (the ref-based emit
   gate in `useLabEmit`, effect-synced SW prompt state, the SVG builder
   accumulators). They are explicitly set to `off` in
   `eslint.config.js` with a comment recording the deferral: adopting
   them means refactoring those components — a dedicated wave, not a
   dependency bump. Enforcement stays at the v5 recommended level.
3. **One targeted npm `overrides` entry**:
   `"@babel/plugin-transform-runtime": "^7.29.0"`. plugin-react 6's
   optional `@rolldown/plugin-babel` chain otherwise demands
   `@babel/core ^8`, which conflicts with the Babel 7 toolchain that
   workbox-build (vite-plugin-pwa) and eslint-plugin-react-hooks
   require as real dependencies. Our `react()` call configures no babel
   plugins, so the v7 transform-runtime line is functionally inert
   here. With the override, `npm ls` is clean (no invalid peers) and a
   fresh `npm ci` succeeds — both verified.

## Gate evidence (final tree)

| Gate | Result |
|------|--------|
| Unit tests (`npm test`) | **705 passed / 53 files** (unchanged count) |
| E2E (`npm run test:e2e`) | **16 passed** (phone + desktop, incl. offline/PWA spec) |
| Lint (`npm run lint`) | exit 0 |
| Typecheck (`npm run typecheck`) | exit 0 |
| Content validation (dev + `--release`) | exit 0 / exit 0 |
| Build (`npm run build`) | exit 0 — entry JS **134.25 kB gz** (limit 200), CSS 6.99 kB gz (limit 30) |
| Size (`npm run size`) | within limits |
| Fresh `npm ci` from the lock | succeeds (483 packages) |

Not run locally: `npm audit` (registry audit endpoint is blocked from
this VM — the CI SCA gate covers it on the PR) and the Actions bumps'
runtime behaviour (CI-only by nature; YAML validated, SHAs taken
verbatim from the Dependabot PR diffs).

## Branch commits

1. `Version 1.2.0 (deps triage — closes the release gate for this merge)`
2. `Actions bumps (Dependabot #2,#3,#4,#6,#7,#8,#9)…`
3. `Deps group A (Dependabot #17, #11, #13)…`
4. `Deps group B (Dependabot #18, #12, #5)…`
5. `Deps group C (Dependabot #16, #10, #15)…`
6. `Deps group D (Dependabot #14)…`
7. This report.
