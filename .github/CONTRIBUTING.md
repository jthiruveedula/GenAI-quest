# Contributing to GenAI Quest

Thanks for helping chart the atlas. This repo holds two kinds of work — **code** (the app, engine, labs, tooling) and **content** (the level JSON files). Content is where most contributions land, and it is held to the same standard as code: everything is validated by CI, and several rules below exist because a machine checks them, not because a reviewer remembers to.

## Setup

Requires **Node 22** (the version CI uses).

```bash
git clone https://github.com/jthiruveedula/GenAI-quest.git
cd GenAI-quest
npm ci
npm run dev        # local dev server
npm run preview    # serve a production build (after npm run build)
```

## The gates

Every PR must pass the full gate set. Run them locally before pushing:

| Command | What it checks |
|---|---|
| `npm run lint` | ESLint over the whole repo, including storage/model import restrictions |
| `npm run typecheck` | `tsc -b` — strict TypeScript, no implicit any |
| `npm run validate` | Content: JSON Schema (`content/schemas/`) **plus** cross-file rules (see below) |
| `npm run check-links` | `goDeeper` and price links exist, are well-formed, and carry fresh `verifiedOn` dates |
| `npm run check-contrast` | Every permitted foreground/background pair from the design tokens meets WCAG contrast (≥ 4.5:1 for text) |
| `npm run check-motion` | Motion gate: no `ease-out`, no layout-property animation in `src/labs` / `src/components` |
| `npm run test` | Vitest unit suite |
| `npm run build` | Typecheck + production build |
| `npm run size` | Bundle budget: entry JS ≤ 200 KB gz, entry CSS ≤ 30 KB gz |
| `npm run check:all` | lint + typecheck + validate + test + build + size in one go |

CI (`.github/workflows/ci.yml`) runs all of the above plus a Playwright smoke suite. Note the deploy rule: **a push to `main` deploys when the `package.json` version matches the latest published release** (tag `v<version>`, prereleases excluded). Bump the version in the first commit after a release so in-development pushes do not ship. See the header and `release-gate` job in the workflow.

## Content rules CI enforces

These are not style preferences — `npm run validate` fails the build on each of them:

- **Fact-check gate.** A level with `status: "published"` must carry a signed-off `factCheck` block (`status: "signed-off"`, reviewer, date) before a release build. In development builds an unsigned level is a warning; in release builds it is an error.
- **Sources must be verified.** Every `goDeeper` entry needs `status: "verified"` and a `verifiedOn` date. A source whose existence or URL has not been confirmed against the primary source is **banned from published content** — no exceptions, no "probably right" arXiv IDs.
- **Fork structure.** A world that opts into the forked route has exactly 5 `role: "spine"` levels and one fork group of 3 `role: "fork"` levels sharing a `forkGroup` id, declared in `content/worlds.json` as `route: { spineCount: 5, forkGroupSize: 3, forkQuota: 2 }`. Boss prerequisites list spine levels only — fork levels are quota-gated, never prerequisite-gated.
- **Retrieval openers must be answerable.** An opener's `sourceLevel` must be a transitive prerequisite of the level or a pre-fork spine level (rule `opener-source-charted`). An opener that quizzes material a learner may not have charted yet will not validate.
- **Hint tables are fixed.** Levels carry exactly 3 hint tiers costing 10 / 25 / 50 XP; bosses exactly 4 tiers at 10 / 25 / 50 / 75 XP (rules `hints-count`, `hints-cost`). Tier 2+ hints are *faded*: a worked example on different numbers, or the learner's own artefact with the final step blanked (`⟦ ___ ⟧`). A hint that contains the graded answer verbatim is a content bug — see the [authoring guide](../docs/authoring-guide.md).
- **Boss rules.** Each boss needs at least one **combination** fault (only fires in interaction with another fault) and at least one **symptom-only** fault (visible symptom points at a misleading cue, declared in `misleadingCue`). Every fault maps to an in-world `sourceLevel`, faults carry learner-facing `label`s (feedback never shows raw fault ids), and the boss's lab artefact must not reuse any level's artefact.
- **XP supply vs. ranks.** Cumulative XP supply per world must reach the next cartographer-rank threshold (rule `rank-supply`). If you change XP values, the validator re-checks the whole ladder.
- **Graph hygiene.** Ids and slugs are unique, the prerequisite graph is acyclic and same-or-earlier-world only, difficulty is non-decreasing within a world, and the boss is the max-`order` unit in its world.

## Code conventions

- **Progress state has one owner.** All reads/writes of the save go through `src/storage/` (key `genai-quest.progress.v1`). Never touch `localStorage` directly elsewhere — ESLint enforces this.
- **Graders are pure.** A grader is a deterministic function of `(spec, submission)`: no network, no model calls, no `Date.now()`, no unseeded randomness.
- **Labs are lazy.** Lab code ships in per-lab chunks; the entry bundle budget (200 KB gz) is a hard gate, not a guideline.
- **Motion has a vocabulary.** Use the named patterns in `src/labs/motion.ts` (Settle / Trace / Honest Draw / The Press / The Hand). The motion gate rejects anything else.
- **New level = new JSON file.** Adding content must never require a code change. If it does, that's an architecture bug — open an issue.

## Commit style

Conventional-ish and scoped, matching the existing history:

```
M1-T8 level + boss player: seal ceremony, cold open, plate frame
R2 fixes (engine): honest boss scoring + extrasBanked, rank thresholds 290/780
Content W1: forks (5 spine + 3 fork), Predict-Then-Play, retrieval openers
Fix (labs): emit configured state shapes so L3/L6 challenges can pass
```

One logical change per commit. Content changes bump the file's `contentVersion`.

## Pull requests

- Keep PRs to one task or one world of content; say which gate commands you ran.
- Content PRs: name the primary source for every new factual claim, and state the `factCheck` status you're leaving the level in.
- A red gate is a stop, not a discussion — fix forward or split the PR.
- Reviewers never merge their own findings' fixes unverified: whoever reviews, someone else (or CI plus a re-run of the full suite) confirms.

## Reporting problems

Use the issue templates: **bug report**, **content correction** (wrong fact, wrong number, dead link — attach the primary source), or **feature idea**. For a content error you can prove, the correction template plus a source link is the fastest path to a fix.
