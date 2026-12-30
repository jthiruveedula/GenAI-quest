# GenAI Quest — Architecture

**Status:** Architect's buildable design for M1–M3 · 2026-12-06
**Repo:** `jthiruveedula/GenAI-quest` (public, default branch `main`)
**Live URL (target):** https://jthiruveedula.github.io/GenAI-quest/
**Inputs:** `docs/decisions.md` (locked — this document does not contradict it), `docs/research/repo-audit.md`, `learning-benchmark.md`, `curriculum-sources.md`, `in-browser-models.md` (cited below as R1–R4).
**Audience:** the builders. Where this document and a builder's preference disagree, this document wins; where this document and `decisions.md` disagree, `decisions.md` wins and the architect must be told.

---

## 1. Locked decisions inherited (not re-opened here)

| Decision | Source |
|---|---|
| New repo `GenAI-quest`; no existing repo extended | R1, decisions.md |
| Simulation-default labs; real model is opt-in only | R4, decisions.md |
| Only real model in v1: `all-MiniLM-L6-v2` q8 (~23 MB), lazy, Web Worker, dynamic `import()` | R4 |
| Transformers.js **v4** pinned; WebLLM deferred to a possible World 6 desktop-only bonus, never a pass condition | R4 |
| Boss **pass** (not XP) unlocks the next world; bosses are planted-fault scenarios | R2 |
| Grade artefacts/state, not recall; quizzes only in placement + low-XP warm-ups | R2 |
| Forgiving streaks: freezes earned, never sold; no hearts/energy/attempt caps | R2 |
| iOS storage eviction is a **core** design constraint: install prompt + `storage.persist()` + JSON export/import are launch features | R4 |
| MCP taught pinned to spec revision **2025-06-18**; World 5 claims date-stamped; 4 UNCONFIRMED R3 sources blocked from publish until fact-checker re-verifies | R3 |
| **Push rule (Jagadeesh, 2026-12-06):** no incremental pushes. Many small local commits, **one commit-set push at the very end**, after all reviewer + creative feedback is incorporated, the pre-push gate (§13) has Jagadeesh's approval, and the ship gate is green | Orchestrator update |
| Review loop has **five** reviewers: code, fact-check, learner tester, accessibility, **creative** (visual identity, game feel, learner delight) | Orchestrator update |

---

## 2. System overview

GenAI Quest is a fully static PWA. There is no server in v1. Everything a learner does — reading, labs, grading, XP, streaks — runs in the browser; content ships as validated JSON in the build artifact.

```mermaid
flowchart LR
  subgraph Build["Build time (CI / local)"]
    C["content/worlds/**/*.json"] --> V["validate-content<br/>(JSON Schema + custom rules)"]
    V --> B["Vite build<br/>base /GenAI-quest/"]
    B --> S["size-limit gate<br/>entry ≤ 200 KB gz"]
  end
  subgraph Runtime["Runtime (learner's browser)"]
    SW["Service Worker<br/>precache: app shell only"] --> APP["React app<br/>BrowserRouter + 404 fallback"]
    APP --> ENG["Game engine (pure TS)<br/>XP · unlock · streak · badges"]
    APP --> GRD["Graders (pure TS)<br/>deterministic, offline"]
    APP --> LAB["Labs<br/>simulated default (Tier C)"]
    LAB -. "opt-in, dynamic import" .-> WRK["Web Worker<br/>Transformers.js v4 · MiniLM q8"]
    ENG <--> STO["storage/progress.ts<br/>ONLY localStorage accessor"]
    STO <--> LS[("localStorage<br/>genai-quest.progress.*")]
  end
  B -->|artifact| GH["GitHub Pages<br/>actions/deploy-pages"]
  GH --> Runtime
  APP -. "optional, memory-only key,<br/>direct browser→provider" .-> LLM["Learner's chosen LLM provider"]
```

Design principles, in priority order: (1) every level completable offline, with no key, on a low-end phone (Tier C); (2) no code change to add a level; (3) no number a learner sees is invented — simulated data is labelled simulated, prices carry a `verifiedOn` date; (4) progress survives refresh, browser restart, and — via export — even iOS storage eviction.

---

## 3. Routing decision

**Decision: `BrowserRouter` + the rafgraph SPA-for-GitHub-Pages 404 pattern. Not HashRouter.**

| | BrowserRouter + 404 pattern (chosen) | HashRouter (rejected) |
|---|---|---|
| URLs | Clean, shareable: `/GenAI-quest/world/3/level/rag-pipeline` — the shareable completion card and "challenge the boss" links can deep-link a world/level | `/#/world/3/...` — fragment URLs are uglier, break naive link sharing, and read as a demo |
| Pages support | GitHub officially supports a custom `404.html` at the publishing root (R4 §9). Pattern is small, well-known, and testable | Zero server cooperation needed |
| Risk | The encode/decode pair must be exactly right, and the service worker's `navigateFallback` must not fight it | None for routing itself |
| Offline/PWA | Works once the shell is cached; deep-link-after-eviction goes through 404 → decode → app | Works |

Justification (from R4 §9): R4 recommends rafgraph as the primary pattern and reserves HashRouter as a fallback "if this proves flaky in Playwright; decide in M1, not later." This document makes that M1 decision up front so builders do not build against two routers: **the fallback is exercised only if the M1 Playwright deep-link suite (§12) fails against a `vite preview` build served under `/GenAI-quest/`** — in that case the routing task owner files the failure, and the orchestrator, not the builder, decides the switch.

Mechanics (all four must agree, or offline deep links break — R4 §9):

1. Vite `base: '/GenAI-quest/'` — **case-sensitive**, capital `G`, `A`, `I`. Lowercase `/genai-quest/` is a different path on Pages and will 404 assets.
2. React Router `basename="/GenAI-quest/"`.
3. `public/404.html`: rafgraph script with `pathSegmentsToKeep = 1` (project site: exactly one path segment — `GenAI-quest` — is the base), encoding the requested path into `?/…`.
4. `index.html`: the matching decode script in `<head>`, **before** the module script, using `history.replaceState` so the back button is not polluted.
5. PWA manifest `start_url` and `scope` = `/GenAI-quest/`; Workbox `navigateFallback: '/GenAI-quest/index.html'` with a denylist for `/404.html`, model/CDN URLs, and file-extension requests.

Route table (all routes relative to basename):

| Route | Screen | Code-split chunk |
|---|---|---|
| `/` | World map (home = syllabus = save file) | entry |
| `/world/:worldId` | World intro, level list, boss card | per-world lazy |
| `/world/:worldId/level/:levelId` | Level player (lesson → lab → challenge) | per-world lazy |
| `/world/:worldId/boss` | Boss scenario (same player, `type:"boss"` content) | per-world lazy |
| `/placement` | Placement quiz | lazy |
| `/profile` | Rank, XP, badges, skill tree, streak, export/import, model cache, BYO-key settings | lazy |
| `/review` | Leitner review queue (M2) | lazy |
| `/card` | Shareable completion card generator | lazy |

Unknown routes render an in-app 404 with a link to the map — never a dead end.

---

## 4. Folder layout

```
GenAI-quest/
├─ .github/
│  ├─ workflows/ci.yml            # §11
│  ├─ ISSUE_TEMPLATE/             # bug, content-error, level-proposal
│  └─ PULL_REQUEST_TEMPLATE.md
├─ content/                       # ★ data, not code — adding a level = adding a file here
│  ├─ worlds.json                 # world index: ids, titles, order, boss ids
│  ├─ placement.json              # placement quiz items + scoring bands
│  ├─ prices.json                 # cost-lab price table, every row has verifiedOn
│  └─ worlds/
│     ├─ world-01-foundations/    # 01-what-a-language-model-is.json … 08-*.json, boss.json
│     ├─ world-02-prompting/      # …
│     ├─ world-03-rag/
│     ├─ world-04-agents/
│     ├─ world-05-production/
│     └─ world-06-advanced/
├─ schemas/
│  └─ level.schema.json           # JSON Schema (draft 2020-12) — §5
├─ scripts/
│  ├─ validate-content.mjs        # schema + cross-file rules — §5.4
│  └─ check-links.mjs             # goDeeper + prices link/date check (CI)
├─ public/
│  ├─ 404.html                    # rafgraph encode (§3)
│  ├─ icons/                      # PWA icons (192/512/maskable)
│  └─ tokenizer/                   # bundled tokenizer.json files for the tokenizer lab
├─ src/
│  ├─ main.tsx                    # entry: decode script is in index.html, router mount here
│  ├─ App.tsx                     # shell, theme provider, SW update prompt
│  ├─ routes/                     # route components only; lazy() boundaries per world
│  ├─ storage/
│  │  └─ progress.ts              # ★ THE storage module (§6) — no other file touches localStorage
│  ├─ engine/                     # pure TS, zero React, zero DOM
│  │  ├─ xp.ts  ranks.ts  unlock.ts  streak.ts  badges.ts  hints.ts  leitner.ts
│  │  └─ index.ts
│  ├─ graders/
│  │  ├─ types.ts                 # GraderSpec union, GradeResult
│  │  └─ grade.ts                 # one pure function per GraderSpec kind
│  ├─ content/
│  │  └─ loader.ts                # import.meta.glob over content/worlds/**, typed, sorted
│  ├─ labs/
│  │  ├─ registry.ts              # labType → lazy component
│  │  ├─ shared/                  # LabShell, capability probe, tier banner
│  │  ├─ tokenizer/  sampling/  embedding-map/  chunking-retrieval/
│  │  ├─ attention-heatmap/  agent-stepper/  injection-game/  cost-calculator/
│  │  └─ prompt-builder/  pipeline-debug/   # M2/M3 additions
│  ├─ models/
│  │  ├─ embedding.worker.ts      # Transformers.js v4, MiniLM q8 (Tier A/B)
│  │  └─ embeddingClient.ts       # probe → consent → worker RPC → Tier C fallback
│  ├─ features/
│  │  ├─ map/                     # world map + skill tree
│  │  ├─ level/                   # level player, concept renderer, hint UI
│  │  ├─ placement/               # placement quiz UI
│  │  ├─ profile/                 # profile, export/import, settings, BYOK
│  │  └─ card/                    # completion card (SVG → PNG download / Web Share)
│  ├─ components/                 # shared UI primitives (Button, Card, Slider, Heatmap…)
│  └─ styles/                     # theme tokens (CSS vars), light/dark, reduced-motion
├─ tests/
│  ├─ unit/                       # Vitest: engine, graders, storage, content invariants
│  └─ e2e/                        # Playwright (§12)
├─ docs/
│  ├─ architecture.md             # this file
│  ├─ backend-options.md          # optional future backend — design only
│  ├─ authoring.md                # content authoring guide (how to add a level)
│  ├─ decisions.md  profile-audit.md  research/  retro/  reviews/
│  └─ …
├─ index.html                     # decode script (§3) + root div
├─ vite.config.ts                 # base, PWA plugin, manualChunks (§9)
├─ package.json                   # scripts, dependencies, performance budget (§9)
├─ tsconfig*.json  eslint.config.js  sonar-project.properties
├─ README.md  LICENSE (MIT)        # CONTRIBUTING.md is in .github/
```

Ownership rule that makes the layout worktree-safe: **a directory is owned by exactly one task at a time** (§16). Shared seams (`graders/types.ts`, `labs/registry.ts`, `content/loader.ts`, `engine/index.ts`) are frozen by their owning task before dependent tasks start; dependents import, never edit.

---

## 5. Content system

### 5.1 Shape

One JSON file per level (and per boss). `content/worlds.json` is the index; the loader discovers level files by glob, so **adding a level = adding one JSON file + one line in no other file** (world membership is the folder; order is the `order` field). Content is validated at build time (§5.4); an invalid file fails the build, locally and in CI.

Levels are **JSON, not MDX** (see Conflict C2, §15). Rich lesson text is a list of typed concept blocks (§5.3), which keeps content schema-checkable, grader-linkable, and renderable without a compiler in the bundle.

### 5.2 Level schema — full field spec

Top-level fields (★ = required):

| Field | Type | Notes |
|---|---|---|
| ★ `schemaVersion` | `1` (const) | Content schema version; loader rejects unknown majors |
| ★ `id` | string, pattern `^w[1-6]-(l[1-8]\|boss)$` | e.g. `w1-l2`, `w3-boss`. Globally unique (validated) |
| ★ `worldId` | enum `world-01`…`world-06` | Must match containing folder (validated) |
| ★ `slug` | string, kebab-case | URL segment under the world route |
| ★ `order` | integer ≥ 1 | Order inside the world; boss is always the max order (validated) |
| ★ `type` | enum `level` \| `boss` | Bosses use the same file shape; `challenge.kind` differs (§5.3) |
| ★ `title` | string ≤ 80 chars | |
| ★ `subtitle` | string ≤ 140 chars | One line, shown on map/list |
| ★ `estimatedMinutes` | integer 3–15 | Lessons target 3–5 min reading + lab; bosses 10–15 |
| ★ `difficulty` | enum `beginner` \| `intermediate` \| `advanced` \| `expert` | Must be non-decreasing across a world's order, and World 6 ≥ `advanced` (validated — depth must increase for real) |
| ★ `xpReward` | integer | Level 40–80; boss 200. World totals validated against §7 table |
| ★ `prerequisites` | string[] of level ids | Acyclic (validated). Within a world, default = previous level; boss prereq = all levels in its world |
| ★ `learningObjectives` | string[1..4] | Verb-first, testable ("Compute…", "Diagnose…") — from R3 outlines |
| ★ `concept` | object (§5.3) | The 3–5 min lesson |
| ★ `lab` | object (§5.3) | Interactive lab config |
| ★ `challenge` | object (§5.3) | Pass condition + grader spec |
| ★ `hints` | array of 3 hint objects | Tiered (§7.4); exactly 3 for levels, 3–5 for bosses |
| ★ `goDeeper` | array of 1–4 source objects | Primary sources only (§5.3) |
| ★ `concepts` | string[] of concept tags | Feeds the Leitner review queue (R2 takeaway 9), e.g. `["tokens","bpe"]` |
| ★ `status` | enum `published` \| `outline` | `outline` = M3 stub: title/objectives/sources present, lesson/lab may be placeholders; outlines are **not** rendered as playable and **not** counted in world totals. Only `published` ships as a level |
| ★ `contentVersion` | integer ≥ 1 | Bump on any edit; used to re-grade / migrate saved per-level state |
| ★ `factCheck` | object | `{ status: "pending"\|"signed-off", reviewer: string\|null, date: string\|null }` — build **fails** if a `published` level is not `signed-off` at release build (waivable in dev via env flag, never in CI release job) |

### 5.3 Sub-schemas

**`concept`** — `{ minutes: number, blocks: ConceptBlock[] }`. `ConceptBlock` is a discriminated union on `kind`:

| `kind` | Fields | Use |
|---|---|---|
| `paragraph` | `text` (markdown-lite: bold, `code`, links to goDeeper by index only) | Default prose. Original writing only |
| `callout` | `variant: "key"\|"warning"\|"myth"`, `text` | `myth` blocks map to the R3 fact-check watchlist |
| `formula` | `latex` (string, rendered by KaTeX — lazy, level chunk only), `caption` | e.g. `softmax(QKᵀ/√d_k)V` |
| `code` | `language`, `code`, `caption` | Short, vendor-neutral first; provider syntax goes in `comparison` |
| `comparison` | `columns: string[2..3]`, `rows: {label, cells[] }[]` | "In the wild": same concept in 2–3 providers' syntax (R2 takeaway 8) |
| `figure` | `figureId`, `alt` (required, non-empty), `caption` | Figures are React components keyed by `figureId`, never image files — keeps content self-contained and accessible |
| `tryIt` | `labAnchor` (string) | Deep-link from lesson into a lab state ("move the temperature slider to 2.0") — lab-first rule, R2 takeaway 1 |

**`lab`** — `{ labType, title, instructions, config, completableOffline: true (const) }`.

`labType` enum (extensible by schema minor bump, each value = one folder under `src/labs/`):

`tokenizer` · `sampling-visualizer` · `embedding-map` · `chunking-retrieval` · `attention-heatmap` · `agent-stepper` · `injection-game` · `cost-calculator` · `prompt-builder` · `pipeline-debug` · `generic-quiz` (placement/warm-ups only; **forbidden** as a level's main lab in Worlds 3–6 — validated).

`config` is per-`labType` free-form JSON validated a second time by the lab's own Zod schema at load (the JSON Schema validates shape-of-the-envelope; the lab validates its own config). Every lab config must declare `simulatedDataLabel: string` — the exact honesty label the UI shows when running Tier C data (e.g. `"Precomputed from all-MiniLM-L6-v2 — not a live model run"`).

**`challenge`** — `{ prompt, grader: GraderSpec, passXp: integer, artefactLabel: string }`. `passXp` + lab-completion XP = `xpReward` (validated).

`GraderSpec` — discriminated union on `kind`. **All graders are pure, deterministic, client-side functions `(submission, spec) → GradeResult { pass, score01, feedback[] }`. No grader calls a model, a network, or `Date.now()`/`Math.random()` except through a seeded RNG whose seed is in the spec.**

| `kind` | Spec fields | Grades |
|---|---|---|
| `state-predicate` | `checks: { path, op (eq/gte/lte/in/approx), value, tolerance?, message }[]` | Lab/pipeline final state (chunk size chosen, reranker on, budget met…) — the boss workhorse |
| `set-match` | `expected: string[]`, `allowExtras: boolean`, `minRecall` | Retrieval sets, fault-finding (found faults ⊇ planted faults) |
| `sequence-match` | `expected: string[]`, `allowSubstitutions` | Agent traces (Thought/Action/Observation order), pipeline stage order |
| `numeric` | `target`, `tolerancePct`, `unit` | Cost estimates, LoRA parameter counts, INT4 memory maths |
| `multiple-choice` | `options`, `correctIndex`, `explanation` | Placement + warm-ups only; XP capped by schema (≤ 15) |
| `structured-output` | `jsonSchema` (embedded), `semanticChecks: {path, op, value}[]` | World 2 schema challenges: output must parse, validate, and satisfy semantic checks |

**Bosses** use `challenge.grader.kind = "state-predicate"` and/or `"set-match"` over a `pipeline-debug` lab with 3–5 planted faults listed in `config.faults[]` (each: `id`, `description` shown only after pass, `sourceLevel` — the level in the same world that taught it; validated: every fault's `sourceLevel` ∈ same world). A boss fault report also offers wrong options: ids labelled in the `set-match` grader's `labels` but absent from `expected`. The picker lists every labelled id, validation requires at least one wrong option, and with `allowExtras: false` selecting one fails the report.

**`hints[]`** — `{ tier: 1|2|3, costXp: integer, text }`. Tier 1 = nudge, 2 = worked similar example, 3 = reveal the step (R2 §4). Costs fixed by §7.4, validated.

**`goDeeper[]`** — `{ title, authorsOrOrg, year, type: "paper"\|"official-doc"\|"official-course"\|"spec", url, note, verifiedOn: date, status: "verified"\|"unconfirmed" }`. Rules: primary sources only, no blogs; `status:"unconfirmed"` in a `published` level **fails the build** (this is how the 4 R3 UNCONFIRMED items — HyDE, AutoGen, OTel GenAI URL, Schaeffer — are mechanically blocked); World 5 entries additionally require `verifiedOn` within 12 months of the release build (fast-changing docs, R3).

### 5.4 Validation (build-time, `scripts/validate-content.mjs`)

Two layers, both run in `npm run validate` and CI, and as a prebuild hook:

1. **AJV** against `schemas/level.schema.json` (+ `worlds.json`, `placement.json`, `prices.json` schemas).
2. **Custom cross-file rules:** unique ids/slugs; folder ↔ `worldId`; prerequisite graph acyclic and same-or-earlier-world only (except boss-skip, which is an engine rule, not a content edge); boss is max `order` per world; every boss fault's `sourceLevel` in-world; `difficulty` non-decreasing per world; XP totals per §7; `goDeeper` status/date rules above; `factCheck.status` gate for release builds; every `labType` has a registered lab component (checked against `src/labs/registry.ts` export list); every `figureId` exists. Failures print `file → field → rule` and exit non-zero.

Vitest also runs a content-invariant suite over the real content (same rules, as tests) so `npm test` alone catches content breakage.

### 5.5 The syllabus (from R3 — content owners build exactly this)

48 level outlines (8 per world) + 6 bosses = 54 content files at full build-out. Per-world level lists, objectives, boss scenarios ("The Broken Chatbot Budget", "Rescue the Invoice Extractor", "Fix This Failing RAG Pipeline", "The Runaway Research Agent", "Ship It Under Budget", "The Expert Review") and primary sources are specified in `docs/research/curriculum-sources.md` and are not repeated here — content tasks cite it as their spec. Milestone scoping of `published` vs `outline` is in §16.

> ⚠️ **Count discrepancy flagged as Conflict C1 (§14):** the orchestrator brief says "44 levels"; R3 enumerates 48 (8 × 6). This architecture plans for **48 + 6 bosses** and the task breakdown counts files accordingly.


---

## 6. Storage module design

**One module: `src/storage/progress.ts`. It is the only file in the codebase allowed to import or reference `localStorage`** (enforced by an ESLint `no-restricted-globals`/import rule and a grep check in CI). Everything else calls its typed API.

### 6.1 Keys

| Key | Contents |
|---|---|
| `genai-quest.progress.v1` | Current save (JSON, shape §6.2). The `.v1` suffix is the **storage major version** |
| `genai-quest.progress.backup` | Previous good save, written before every migration and before import-overwrite |
| `genai-quest.progress.corrupt.<ISO timestamp>` | Quarantined unparseable save (written once, never auto-deleted) — a corrupt save must never silently zero a learner's progress |
| *(legacy keys)* | Any future `…progress.v0` etc. discovered by prefix scan `genai-quest.progress.` at boot |

The BYO API key is **never** a key here, nor anywhere in storage (§10).

### 6.2 Save shape (storage version 1)

```ts
interface ProgressV1 {
  version: 1;
  createdAt: string;            // ISO
  updatedAt: string;            // ISO, rewritten on every save
  xp: number;                   // spendable + lifetime tracked separately below
  lifetimeXp: number;           // never decreases; rank derives from this (§7)
  levels: Record<LevelId, LevelState>;
  bossesPassed: WorldId[];      // the unlock source of truth (§7.2)
  placement: { takenAt: string; recommendedWorld: WorldId; skippedViaBoss: WorldId[] } | null;
  streak: {
    lastActivityDate: string;   // local date YYYY-MM-DD (learner's timezone, not UTC)
    current: number; longest: number;
    freezesBanked: number;      // max 2 (§7.3)
    freezesUsed: string[];      // dates a freeze auto-covered
  };
  badges: Record<BadgeId, string>;   // badgeId → earnedAt ISO
  hintsUsed: Record<LevelId, number[]>;  // tiers purchased per level (persisted: re-entering must not re-charge)
  leitner: Record<ConceptTag, { box: 1|2|3|4|5; dueOn: string }>;  // M2 review queue
  settings: { theme: "light"|"dark"|"system"; reducedMotion: boolean|null; realModelOptIn: boolean };
  modelCache: { embedding: "none"|"cached"; sizeBytes: number|null; cachedAt: string|null }; // mirrors Transformers.js cache for UI; the bytes live in Cache API, not here
  lastExportAt: string | null;  // drives the export reminder (§8.3)
}
interface LevelState {
  status: "locked"|"available"|"in-progress"|"completed";
  labCompleted: boolean;
  challengePassed: boolean;
  bestScore01: number;
  attempts: number;
  completedAt: string | null;
  contentVersion: number;       // version the pass was earned against (§6.4)
}
```

Rank is **derived, never stored** (`ranks.ts` maps `lifetimeXp` → rank), so an XP-rule change can never strand a save.

### 6.3 API

```ts
loadProgress(): ProgressV1            // boot: discover → parse → migrate → validate; never throws
saveProgress(p: ProgressV1): SaveResult  // debounced 250 ms; returns {ok} | {ok:false, reason:"quota"|"unavailable"}
recordActivity(p, kind): ProgressV1   // pure-ish helper used by engine for streak updates
exportProgress(): string              // envelope (§6.5)
importProgress(json: string): ImportResult  // validates envelope + runs migrations; backs up current save first
resetProgress(): void                 // settings UI only, behind confirm; writes backup first
isPersistenceDurable(): Promise<boolean>     // navigator.storage.persisted()
requestPersistence(): Promise<boolean>       // navigator.storage.persist() — called on first boss pass and from Profile
```

Failure posture: storage unavailable (private mode, quota, eviction mid-session) → the app runs on an in-memory copy, shows a non-blocking "progress can't be saved in this browser session — export to keep it" banner, and **never blocks a level**. Every write is wrapped; no storage exception may crash the app.

### 6.4 Migrations

- Migrations are a registry in `progress.ts`: `migrations: Record<number, (old:any)=>any>` keyed by **from**-version (`0 → 1`, `1 → 2`, …), applied in sequence at load. Each migration is a pure function, unit-tested with a fixture save per version pair (fixtures live in `tests/unit/storage/fixtures/`).
- Adding a field with a default is **not** a migration (loader fills defaults); changing meaning, renaming, or restructuring is.
- Before any migration runs, the pre-migration save is copied to the backup key. If a migrated save fails shape validation, the app falls back to the backup, then to a fresh save — in that order — and logs the fallback to the in-app diagnostics line in Profile (no telemetry exists to send it to).
- `contentVersion` per level: if a level's content is edited after a learner passed it (`contentVersion` in the file > in the save), the pass **stands** (never revoke earned progress for an editorial fix), but a "content updated" dot appears and the level may be replayed for no additional XP (anti-farming, §7.1).

### 6.5 Export / import envelope

```json
{ "app": "genai-quest", "kind": "progress-export", "exportedAt": "2026-…Z",
  "storageVersion": 1, "contentVersionMax": 3, "data": { …ProgressV1… } }
```

Export = download `genai-quest-progress.json` from Profile (and prompted at the moments in §8.3). Import validates `app`/`kind`, runs the migration chain on `data`, backs up the current save, then replaces it and reloads state. **Merge import is explicitly out of scope for v1** (conflict-prone; noted in backend-options as a backend-era feature). Import is also the recovery path for iOS eviction — Profile's import UI is reachable without any progress existing.

---

## 7. Game engine (`src/engine/` — pure TypeScript, fully unit-tested)

### 7.1 XP

| Source | XP | Anti-farming rule |
|---|---|---|
| Lab completed | 20 | Once per level per `contentVersion` |
| Challenge passed | 40–60 (`challenge.passXp`) | Once; replays give 0 XP but update `bestScore01` |
| Boss passed | 200 | Once per world |
| Placement mini-lab | 0 | Placement grants position, not XP |
| Warm-up quiz (if any) | ≤ 15 | Once per level |

Level `xpReward` = lab 20 + `passXp`. World totals: 8 levels × ~60–80 + boss 200 ≈ **680–840 XP/world**; full game ≈ 4,500 XP. Spending (hints) deducts from `xp` (spendable) but never from `lifetimeXp`, so buying a hint can delay an unlock-by-XP cosmetic but can **never demote a rank or re-lock a world**.

**Ranks** (from `lifetimeXp`): Novice 0 · Apprentice 300 · Prompt Crafter 800 · Context Engineer 1,500 · Retrieval Ranger 2,300 · Agent Wrangler 3,100 · Production Operator 3,900 · GenAI Architect 4,500 (all worlds + all bosses). Rank names are flavour; thresholds are data in `ranks.ts`, unit-tested.

### 7.2 Unlocking

- World 1 is always unlocked. Level *n+1* in a world unlocks when level *n*'s challenge passes (boss requires all levels in its world passed **or attempted-with-lab-complete** — see below).
- **World *n+1* unlocks iff world *n*'s boss is passed.** XP total is never an unlock condition (locked decision, R2).
- Boss attempt gate: a boss may be *attempted* once all its world's labs are complete (challenges may still be unpassed) — this is what makes the placement/boss-skip rule below possible without a separate code path.
- **Boss-skip (placement):** passing a world's boss cold — via placement recommendation or by navigating to it — marks that world skipped: `placement.skippedViaBoss` gains the world, its levels become available (not auto-completed, 0 XP), and the next world unlocks. The world's badge is earned only by the boss pass itself; skipped-world level badges require actually passing those levels later.
- The skill tree is a rendering of `prerequisites` + save state, not a second source of truth.

### 7.3 Streaks (forgiving, per R2)

- A streak day = a local calendar day with ≥ 1 lab attempt or challenge attempt (not a login, not a page view).
- Freeze economy: **+1 freeze per boss passed, bank max 2.** A missed single day auto-consumes a banked freeze (recorded in `freezesUsed`) and the streak survives; a miss with no freeze banked resets `current` to 0 on next activity but never touches XP, badges, or unlocks.
- No freeze is ever sold, and there is no other loss mechanic anywhere in the game.

### 7.4 Hints

Three tiers per level, purchasable in order, costs **10 / 25 / 50 XP** spendable (bosses: 10 / 25 / 50 / 75 / 100 for up to 5). Purchases persist per level (`hintsUsed`) — leaving and returning never re-charges. If spendable XP < cost, the hint is shown anyway with the cost waived and a "free — you're out of XP" note: **a broke learner is never locked out of help** (the cost is a sink for engaged learners, not a gate).

### 7.5 Badges

Defined as data in `badges.ts`: per-world completion badge (all levels + boss), per-boss badge, and cross-cutting badges tied to artefacts (e.g. *First Real Embedding* — ran Tier A/B embedding lab; *Injection Wall* — passed the defend half of the injection game; *Budget Hawk* — cost lab under budget on first attempt). Badge predicates are pure functions of `ProgressV1`, evaluated after every save; earning is idempotent.

### 7.6 Placement quiz

`content/placement.json`: 12–15 `multiple-choice` items spanning Worlds 1–5 concepts + **2 mini-lab items** (a tokenizer prediction and a sampling-distribution pick, graded by `numeric`/`state-predicate`). Scoring bands map to a recommended starting world; the result screen offers exactly two actions — *Start at World N* (levels before N available-not-completed) or *Challenge the World N−1 boss* to prove it. Placement never auto-completes levels and never awards XP or badges.

### 7.7 Shareable completion card

Client-generated SVG (worlds cleared, bosses, rank, lifetime XP, date) rendered in `features/card/`, exportable as PNG via canvas, shareable via Web Share API with a download fallback. The card links to the live URL's root (not a deep link — no per-learner server state exists to link to). No learner data leaves the device except what the learner themselves shares in the image.

### 7.8 Review queue (M2, Leitner)

Each published level's `concepts[]` tags enter a Leitner box system on first pass (box 1, due +1d → +7d → +30d progression per R2). `/review` surfaces due concepts as 60-second micro-challenges drawn from already-passed levels' graders. Wrong answer demotes a box; this never affects unlocks or XP beyond a 5 XP review bonus, once per concept per day.

---

## 8. PWA strategy, offline, and the iOS eviction problem

### 8.1 Service worker

`vite-plugin-pwa`, Workbox `generateSW`, `registerType: "prompt"` (**not** `autoUpdate` — an auto-reload mid-lab loses learner state, R4 §9). On update-available, the shell shows "New version ready — restart when you finish this level"; the learner's click calls `updateServiceWorker(true)`.

Precache: app shell only — entry JS/CSS, per-world chunks are **runtime-cached on first visit** (CacheFirst, versioned by build), plus `index.html`, manifest, icons, bundled tokenizer files, and content JSON. Hard rule (R4 §5): **model files and anything from `huggingface.co` are never in any Workbox cache list** — Transformers.js owns its Cache API entries; the app only surfaces their size and a delete button (`ModelRegistry.clear_pipeline_cache`, v4 API).

`maximumFileSizeToCacheInBytes` is set just above the largest legitimate shell chunk so an accidental large precache entry fails the build loudly. SW is disabled in dev; offline is tested only on `build` + `preview` and on the live URL (§12).

### 8.2 Offline contract

After first visit: map, all visited worlds' levels, labs (Tier C), grading, and progress work with the network off. Unvisited worlds load on first online visit (their chunks + content are in the runtime cache thereafter); the map shows an honest "downloaded ✓ / needs connection once" marker per world. The real embedding model, once downloaded, also works offline (library cache).

### 8.3 iOS storage eviction — core mitigations (R4 §5; locked in decisions.md)

Safari ITP can delete **all** script-writable storage (localStorage, IndexedDB, Cache API) after 7 days without interaction for a **non-installed** site; Home-Screen-installed PWAs are exempt. Progress loss is therefore a *when*, not an *if*, for a casual iOS Safari learner. Mitigations, all M1 (not nice-to-haves):

1. **Install prompt:** after the first level completion, a dismissible card explains the 7-day risk in one sentence and gives platform-specific install steps (iOS: Share → Add to Home Screen — there is no `beforeinstallprompt` on iOS; Android/desktop Chromium: native prompt where available). Shown once, re-shown only from Profile.
2. **`navigator.storage.persist()`:** requested on first boss pass and from a Profile toggle; Profile displays `persisted: yes/no` honestly ("Browser may still clear data — export is the real backup").
3. **Export prompts at value moments:** on every boss pass and whenever `lastExportAt` is > 7 days old at app start, a non-modal banner offers one-tap export. Export/import is presented in onboarding as "your save file", not as a settings extra.
4. **Graceful loss:** if storage is empty but a `genai-quest.progress.corrupt.*`/backup key or a previous `createdAt` is detectable as gone, first-run copy acknowledges returning learners and puts Import one tap away on the map itself. (Detection is best-effort; the copy must not claim certainty it doesn't have.)

---

## 9. Labs & in-browser model architecture

### 9.1 Capability tiers (one pattern for every lab — R4 §7)

```
probe → Tier A: WebGPU adapter non-null (+ shader-f16) → real model, device "webgpu"
      → Tier B: no WebGPU → real model, device "wasm" (embedding + tokenizer only)
      → Tier C: model declined / failed / OOM / offline-first-visit → simulated / precomputed
```

Rules: probe (`navigator.gpu` **and** `await requestAdapter()` — existence of the API is not sufficient) before any download UI; explicit consent showing the **true** size from v4 `ModelRegistry.get_file_metadata()` (never a hard-coded size in UI copy); dynamic `import()` inside a Web Worker only on lab entry; every lab completable and gradeable in Tier C — **tiers change the source of numbers, never the pass condition**; load failure degrades to Tier C with a one-line reason, never a dead end. Assume single-threaded WASM performance on Pages (COOP/COEP headers unavailable — R4 §9/§11) until measured otherwise on the live URL.

### 9.2 Per-lab real-vs-simulated (from R4 §6, binding)

| Lab | Default | Real-model path | Honesty rule |
|---|---|---|---|
| Tokenizer playground | **Real (light):** `@huggingface/tokenizers` (8.8 KB gz) + bundled GPT-2 BPE & BERT WordPiece `tokenizer.json`; JS demo tokenizer as fallback | n/a (this *is* real) | Show which tokenizer produced the split |
| Sampling visualizer | Simulated, real maths: softmax/top-k/top-p over a curated fixed logit vector, seeded RNG | none | Label logit source as curated example |
| Embedding similarity map | Simulated default: **precomputed real MiniLM embeddings** for the built-in corpus ship as JSON (KBs) | Opt-in: MiniLM q8 in worker (Tier A/B) enables free-text embedding; 2-D projection (PCA) client-side either way | Corpus vectors labelled "precomputed"; free-text labelled "your browser, your text — nothing uploaded" |
| Chunking & retrieval sim | Real chunking code + cosine search over precomputed embeddings | Same opt-in model for custom text | Deterministic corpus ⇒ deterministic grader |
| Attention heatmap | Simulated: hand-authored/precomputed matrices for 2–3 short sentences, layer/head switcher | **None in v1** (stock MiniLM exports don't expose attentions; custom fp32 export ≈ 87 MB — rejected, R4 §4) | Matrices labelled as teaching examples, never as "a live model's attention"; goDeeper links the real explainers/papers |
| Agent-loop stepper | Simulated: scripted traces, learner choices branch the trace | BYOK live mode (§10) as texture only | Trace labelled scripted; live mode labelled ungraded |
| Prompt-injection game | Simulated: rule-based fake LLM with explicit instruction hierarchy; attack half (Gandalf-shaped, escalating filters) then **defend half** (learner configures filters, scripted attacker) — R2 takeaway 4 | none | Show exactly which defence blocked which attack — that transparency *is* the lesson |
| Cost & latency calculator | Arithmetic: real tokenizer counts × editable price table from `content/prices.json` | none | Every price row shows provider + `verifiedOn`; UI says "prices change — verify" |

### 9.3 Performance budget (< 200 KB initial JS — enforced, not aspirational)

| Budget | Limit | Enforcement |
|---|---|---|
| Entry JS (gz) | **≤ 200 KB** — shell + router + map + storage + engine only | `size-limit` in CI, build fails over budget |
| Entry CSS (gz) | ≤ 30 KB | size-limit |
| Per-world chunk (gz) | ≤ 80 KB each | size-limit, warning at 64 KB |
| Any single lab chunk (gz) | ≤ 60 KB (KaTeX, heatmap etc. live here, never in entry) | size-limit |
| Transformers.js + ONNX runtime | **0 KB in entry/world chunks** — worker-only dynamic import, unbudgeted but consent-gated at download time | ESLint import restriction: `@huggingface/transformers` may be imported only by `src/models/embedding.worker.ts` |
| Fonts | System stack + one subset display font ≤ 30 KB woff2, `font-display: swap` | Build artifact review in pre-push gate |
| Images | No hero images/video; icons + card art are inline SVG | — |

Prefetch: next world's chunk on map hover/idle only, and never on a metered connection (`navigator.connection.saveData` respected).

---

## 10. BYO-key mode

Optional, off by default, configured in Profile. Constraints (R4 §8, binding):

- Key lives in a **React ref/context in memory only** — never `localStorage`/`sessionStorage`/IndexedDB/URL/logs; cleared on tab close and by an explicit "Forget key" button.
- Calls go **directly from the browser to the provider the learner picked** (no proxy exists). UI copy says so plainly, notes CORS may block some providers (per-provider browser-CORS support is UNCONFIRMED in R4 — the implementing task must verify each provider it lists, and list only verified ones), and notes the key is visible to that provider.
- BYOK output is **never graded**: challenges grade the simulated path only (determinism). BYOK appears as a "try it live" panel inside the agent-stepper and prompting labs.
- No shared/demo key ships in the repo. No key, prompt sent via BYOK, or response is ever written to progress storage.

### 10.1 Endpoint allowlist (security review M-02 — binding)

- Providers come from a **hard-coded provider table in code**: `{ id, label, httpsOrigin, path, authHeaderName }`. The request URL is assembled **only** from that table plus the learner's prompt payload — never from user input.
- **No user-editable base URL in v1.** There is no "OpenAI-compatible endpoint" field, advanced override, or imported provider config. If a future version ever adds one, it needs its own security review first: an arbitrary base URL is a key-exfiltration channel (a learner can be socially engineered into pasting an attacker's server and sending it their key).
- Requests go to the table's `httpsOrigin` only, and redirects to a different origin are rejected (no cross-origin redirect following for BYOK calls).

### 10.2 Transport hygiene (security review M-02 — binding)

- **HTTPS only**, to the fixed table origin (§10.1). No `http:` fallback, ever.
- The key travels **only in the provider's auth header** (`Authorization: Bearer …` or `x-api-key`, per the table's `authHeaderName`) — **never in the URL or query string**, where it would land in history, logs, and referrers.
- No key, prompt, or response is written to **console, error reporting, analytics, or any log sink** — including inside error objects surfaced to the UI (an upstream error body is shown sanitised, never echoed with headers attached).

### 10.3 Untrusted-response rendering (security review M-02 — binding)

- Provider output is **attacker-influenceable text** (prompt injection, a compromised provider, a malicious model). It renders as **plain text through React text nodes only**: no markdown-to-HTML, no `dangerouslySetInnerHTML`, no HTML sink of any kind.
- No automatic linkification or navigation from model output, no tool/action execution, and no download generated from raw model output without an explicit user action.

### 10.4 Key lifecycle — forget and pagehide (security review M-02 — binding)

- "Forget key" **clears the in-memory ref, aborts every in-flight BYOK request** (AbortController), **and clears rendered BYOK output** from the panels. Forgetting is total: nothing about the key or its session survives it in the page.
- A `pagehide` handler also clears the key, so it cannot linger in a bfcache / page-lifecycle snapshot restored later.
- Stated plainly for implementers: memory-only storage reduces **persistence** risk; it is **not** a boundary against same-origin XSS or a malicious browser extension — any script running on this origin can read an in-memory key. That is why §10.5 is a launch gate, not a nicety.

### 10.5 Launch gate (security review M-02 — binding)

BYOK does not ship until all of these hold, verified by the implementing task's code-review checklist (M3-T6):

- **Zero third-party runtime scripts** on the origin (no analytics, no tag managers, no externally hosted JS) and no HTML sink anywhere in the app (the tree is currently clean — it must stay that way).
- Dependency review for anything added to support BYOK (the HTTP path uses the platform `fetch`; no new dependency is expected).
- Strict Content-Security-Policy if the hosting setup allows it, or the GitHub Pages limitation documented in the release notes.
- Per-provider CORS verified against the §10.1 table (only verified providers are listed).
- A **canary-key test**: run a full BYOK session with a canary key, then grep storage, the URL, and console/error sinks for the canary — it must appear in none of them.

---

## 11. CI pipeline design (GitHub Actions)

One workflow, `.github/workflows/ci.yml`, jobs in dependency order; the deploy job runs **only** on push to `main` (which, per the push rule, happens once per milestone at the very end — §13).

| Job | Runs | Gate |
|---|---|---|
| `build` | One machine, one install: ESLint (incl. storage/import restrictions §6.1, §9.3); `tsc -b` (strict); `validate-content` + `check-links` (goDeeper URLs reachable, World 5 `verifiedOn` freshness, no `unconfirmed` sources in published levels, `factCheck` gate for release); Vitest (engine, graders, storage migrations, content invariants); then `vite build` with `base=/GenAI-quest/` + `size-limit` budget check. Each check reports even if an earlier one fails | fail = red |
| `e2e` | Playwright against `vite preview` of a fresh build (§12), one machine per device (phone, desktop); does not wait for `build` | fail = red |
| `security` | `npm audit` (high and critical) + SonarCloud scan when its token is set; does not gate the deploy | fail = red |
| `deploy` | `actions/upload-pages-artifact` + `actions/deploy-pages`; needs `build`, `e2e` and `release-gate`; `main` only | — |

Repo settings the release task must verify once Pages is enabled: Pages source = GitHub Actions; artifact root contains `index.html`, `404.html`, `sw.js`, `manifest.webmanifest`. Link-check runs against content files (not the whole web) with retries, and treats a dead goDeeper link as a content bug to fix by replacing the source, not by weakening the check.

**Local mirror rule:** because there are no incremental pushes, CI cannot be the first place a failure is seen. Every builder runs `npm run check:all` (= lint + typecheck + validate + unit + build + size-limit) before handing work to reviewers, and the release task runs the full Playwright suite locally against the preview build before the pre-push gate.

---

## 12. Testing strategy

- **Vitest (logic):** XP/rank thresholds, unlock rules incl. boss-skip, streak freeze consumption (incl. timezone-boundary dates), hint charging/waiving, every grader kind (pass, fail, boundary/tolerance cases), storage migrations per version pair + corrupt-save recovery, content invariants over real content. Engine and graders are pure functions specifically so this suite needs no DOM.
- **Playwright (smoke, against the built artifact served under `/GenAI-quest/`):**
  1. **Level 1 end-to-end** (the ship-gate test): load map → open World 1 Level 1 → interact with lab → pass challenge → XP increased → reload page → progress persisted.
  2. Deep link: direct load of a level URL (exercises the 404 decode path).
  3. Offline: load, go offline (context.setOffline), reload, complete a Tier C lab.
  4. Mobile viewport (390 × 844) + desktop (1280 × 800) variants of test 1.
  5. Reduced-motion + keyboard-only completion of Level 1's challenge.
- **Manual (reviewer tasks, §16):** learner tester plays levels at phone + desktop sizes as beginner then expert; accessibility reviewer audits WCAG 2.1 AA (keyboard order, focus visibility, contrast in both themes, heatmap/map data-table equivalents, `prefers-reduced-motion` honoured plus the in-app setting); creative reviewer judges visual identity/game feel/delight. Reviewers report, they do not fix.

---

## 13. Ship gate & push rule (per milestone)

All must hold, in this order:

1. All five reviewer reports filed; **no open critical or high findings** (fix loop ≤ 3 rounds; remainder → GitHub issues with acceptance criteria).
2. Local `check:all` + full Playwright suite green on the exact artifact to be pushed.
3. Fact-checker has signed off every `published` lesson in the milestone (`factCheck.status = "signed-off"` in content).
4. **Pre-push review gate (§16, task M1-GATE and its M2/M3 equivalents):** screenshot set + preview build delivered to Jagadeesh; **his explicit approval recorded in `docs/decisions.md`. No approval, no push.**
5. Orchestrator personally completes Level 1 (M1) / the milestone's first new level (M2, M3) on the preview build, then — after the push deploys — again on the **live** URL.
6. Single push of the milestone's local commits to `main`; CI green on that push; live-URL smoke test passes; release notes + `docs/retro/<milestone>.md` written.


---

## 14. Spec conflicts flagged (not silently resolved)

| # | Conflict | Resolution adopted here / action needed |
|---|---|---|
| C1 | **Level count:** orchestrator brief says the syllabus is "44 levels"; R3 enumerates **48** (8 levels × 6 worlds, each listed individually) + 6 bosses | Architecture and task counts plan for **48 + 6**. Orchestrator to confirm; if 44 was intended, 4 levels must be named for cutting before M2 content starts |
| C2 | **Content format:** master spec says "MDX or JSON"; the architect brief says "content as JSON data files" | **JSON chosen** (§5.1): MDX would need a compiler in the bundle (budget risk, §9) and defeats schema validation. Concept blocks cover the needed richness. Flagged for orchestrator awareness; no action needed unless MDX is specifically wanted |
| C3 | **Commit cadence:** master spec says "small, descriptive commits; PRs for changes"; the 2026-12-06 push rule says one push at the very end | Reconciled as: many small descriptive **local** commits, a **single push** per milestone after the gate. PRs are impossible without pushes, so in-repo review happens via the five reviewer reports instead; PR flow resumes for post-M3 maintenance. Orchestrator to confirm this reading at M1-GATE |
| C4 | **Repo name casing in early docs:** decisions.md and R4 were written against `genai-quest` / `/genai-quest/`; the actual repo is `GenAI-quest` | This architecture uses `/GenAI-quest/` everywhere (§3). Research docs were **not** edited (not the architect's files); builders must treat any lowercase base path in research as superseded |
| C5 | **Leaderboard:** R2 discusses leaderboards as a mechanic; the spec's backend section makes them a later, optional upgrade | No leaderboard in M1–M3. Relative/artefact-based design parked in `backend-options.md` §2 Phase B |
| C6 | **Transformers.js v4 stability:** R4 notes a third-party report of v4-preview WebGPU breakage on some pipelines (UNCONFIRMED for embeddings) | Mitigated, not resolved: exact version pinned in `package-lock.json`, WASM is the correctness baseline, and M2-T4's acceptance requires testing the exact embedding pipeline on Chrome + Safari + WASM before the milestone can pass its gate |

---

## 15. Backend options

The optional future backend (serverless proxy + auth + progress sync + opt-in leaderboard) is designed in **[`docs/backend-options.md`](backend-options.md)** — triggers for building it, phased design, data model, security requirements, and the migration path from localStorage saves. **Nothing in it is built in M1–M3**, and nothing in this architecture may depend on it.
## 16. Task breakdown — M1 / M2 / M3 (final section)

**How to read this:** each task has exactly one owner role, an **exclusive** file set (worktree-safe: no two concurrent tasks in the same milestone write the same file or directory), dependencies, and acceptance criteria. A builder who needs a file outside their set stops and asks the orchestrator — they do not edit it. Reviewers are read-only on all source/content files; their only write is their own report file. Cross-task seams are the frozen interfaces named in §4.

### M1 — Vertical slice: shell, engine, World 1 complete, live on Pages

World 1 = 8 levels + boss from R3 (`w1-l1`…`w1-l8`, `w1-boss`), all `status:"published"`.

| ID | Owner | Exclusive files | Depends on | Acceptance criteria |
|---|---|---|---|---|
| M1-T1 Scaffold, build & CI | Builder A (platform) | `package.json`, `package-lock.json`, `vite.config.ts`, `tsconfig*.json`, `eslint.config.*`, `.size-limit.json`, `index.html`, `public/**`, `.github/**`, `.gitignore` | — | `npm run dev` serves under `/GenAI-quest/`; `npm run build` emits `404.html`, `sw.js`, manifest at artifact root with correct casing everywhere; CI workflow (§11) runs lint/typecheck on a local-equivalent command; rafgraph encode in `public/404.html` + decode in `index.html` (§3) |
| M1-T2 Storage module | Builder B (core) | `src/storage/**`, `tests/unit/storage/**` | T1 (tooling) | API of §6.3 implemented; migration registry + v0→v1 fixture test; corrupt-save quarantine + backup fallback tested; ESLint rule proves no other file touches `localStorage`; quota/private-mode failure returns `SaveResult`, never throws |
| M1-T3 Game engine | Builder B (core) | `src/engine/**`, `tests/unit/engine/**` | T2 (save shape) | XP/ranks/unlock/streak-freeze/hints/badges per §7, all pure + unit-tested incl. boss-skip, freeze boundary dates, hint XP-waiver; rank derived from `lifetimeXp` only |
| M1-T4 Graders | Builder C (core) | `src/graders/**`, `tests/unit/graders/**` | — (spec §5.3) | All 6 `GraderSpec` kinds implemented as pure functions; pass/fail/tolerance/boundary tests per kind; seeded-RNG only; no network/model imports (lint-enforced) |
| M1-T5 Content schema & validation | Builder C (content infra) | `schemas/**`, `scripts/**`, `src/content/**`, `content/worlds.json`, `content/prices.json` (seed), `tests/unit/content/**` | T4 (grader kinds frozen) | `npm run validate` passes valid fixtures and fails each §5.4 rule with a targeted negative fixture; loader returns levels sorted by world/order; `unconfirmed` goDeeper in a published level fails validation |
| M1-T6 World 1 content | Content builder W1 | `content/worlds/world-01-foundations/**`, `content/placement.json` | T5 (schema frozen) | 8 levels + boss, all `published`, objectives/claims from R3 World 1; lab-first structure (a `tryIt` block in the first 3 blocks of every level); boss = "The Broken Chatbot Budget", 3 planted faults each mapped to a `sourceLevel` in-world; validation green; `factCheck.status` honestly `pending` until R-Fact signs off |
| M1-T7 App shell, routing, theme, PWA UI | Builder A (shell) | `src/main.tsx`, `src/App.tsx`, `src/routes/**`, `src/styles/**`, `src/components/**` | T1, T3 | All §3 routes render (level routes may stub to T8's player); light/dark/system themes via CSS vars; SW update **prompt** (not auto) wired; install-prompt card (§8.3.1) present; reduced-motion honoured from OS + setting; entry chunk ≤ 200 KB gz |
| M1-T8 Level player & map | Builder D (features) | `src/features/level/**`, `src/features/map/**` | T3, T5, T7 (shell seams) | Map renders 6 worlds (2–6 locked with boss-unlock explanation), skill-tree edges from `prerequisites`; player renders all concept block kinds, hint purchase flow (§7.4), challenge submit → grader → engine → storage end-to-end for a fixture level; keyboard-navigable, focus visible |
| M1-T9 Labs: framework, tokenizer, sampling | Builder E (labs) | `src/labs/registry.ts`, `src/labs/shared/**`, `src/labs/tokenizer/**`, `src/labs/sampling/**` | T4, T5 | Tier probe + Tier C banner + simulated-data label from lab config; tokenizer lab uses real `@huggingface/tokenizers` with bundled GPT-2/BERT files (fallback demo tokenizer labelled); sampling lab does real softmax/top-k/top-p maths with seeded RNG; both labs completable offline and gradeable via T4 graders |
| M1-T10 Profile, placement UI, completion card | Builder D (features) | `src/features/profile/**`, `src/features/placement/**`, `src/features/card/**` | T2, T3, T8 | Profile shows rank/XP/badges/streak/persistence status; export downloads the §6.5 envelope, import round-trips it (fixture test), reset writes a backup first; placement flow (§7.6) incl. boss-challenge offer; card renders SVG → PNG download + Web Share fallback |
| M1-T11 Playwright suite | Tester (build role) | `playwright.config.ts`, `tests/e2e/**` | T7–T10 | All §12 Playwright tests pass against `vite preview` of the built artifact under `/GenAI-quest/`: Level 1 E2E + persistence-after-reload, deep link, offline Tier C, mobile + desktop, keyboard/reduced-motion |
| M1-T12 Project docs | Builder A (docs) | `README.md`, `CONTRIBUTING.md`, `LICENSE`, `docs/authoring.md`, `.github/ISSUE_TEMPLATE/**` | T5 (authoring describes the real schema) | README has live URL, screenshots placeholder marked TODO until gate, architecture summary + diagram, authoring quickstart ("add one JSON file"); MIT LICENSE present; no invented claims/stats |
| M1-R1 Code review | Reviewer — Code | read-only; writes only `docs/reviews/m1-code.md` | T1–T12 | Findings ranked critical/high/medium/low with file:line; covers correctness, security (BYOK/storage), performance vs §9 budgets, maintainability |
| M1-R2 Fact-check | Reviewer — Fact | read-only; writes only `docs/reviews/m1-fact.md` | T6 | Every technical claim in World 1 lessons checked against R3 primary sources; wrong/outdated/unsourced flagged with the correct source; sign-off flips each level's `factCheck` (via orchestrator, not by editing content) — **release blocked without this sign-off** |
| M1-R3 Learner test | Reviewer — Learner | read-only; writes only `docs/reviews/m1-learner.md` | T11 | Plays Level 1 + one later level + boss in a real browser at phone and desktop sizes, first as beginner, then as expert; reports confusion, bugs, dull moments, difficulty jumps, ranked by severity |
| M1-R4 Accessibility review | Reviewer — A11y | read-only; writes only `docs/reviews/m1-a11y.md` | T11 | WCAG 2.1 AA audit: keyboard order, focus, contrast both themes, motion, lab data-table equivalents, screen-reader pass on Level 1; findings ranked with file:line |
| M1-R5 Creative review | Reviewer — Creative | read-only; writes only `docs/reviews/m1-creative.md` | T11 | Visual identity (distinctive, not template), game feel (map, unlock moments, boss framing), learner delight; findings ranked by severity like the other reviewers; explicitly judges against R2's anti-pointsification failure modes |
| M1-FIX Fix loop | Original task owners, per finding | Each owner: only their original task's files | R1–R5 | ≤ 3 rounds; re-review only of changed files by the reviewer who raised the finding; unresolved after round 3 → GitHub issue with acceptance criteria, milestone ships without it only if below critical/high |
| **M1-GATE Pre-push review gate** | **Orchestrator** | writes only `docs/reviews/pre-push-m1/**` (screenshots + notes) and, on approval, an entry in `docs/decisions.md` | FIX complete, §13 items 1–3 green | **Deliverables: screenshot set — phone (390×844) + desktop (1280×800), light + dark, of map / Level 1 / lab / boss / profile — plus a runnable preview build of the exact artifact to be pushed, delivered to Jagadeesh for personal review. Acceptance: Jagadeesh's explicit approval recorded in `docs/decisions.md`; any change he requests returns to M1-FIX, and the gate re-runs. No approval ⇒ no push, no exceptions** |
| M1-REL Release | Release agent | git operations only; writes `docs/retro/m1.md` + release notes | GATE approved | Single push of all local commits to `main` (push rule, §1); CI green on that push; live URL https://jthiruveedula.github.io/GenAI-quest/ smoke-tested; orchestrator personally completes Level 1 on the live site; retro written |

### M2 — Worlds 2–3 complete

All levels `published`: World 2 (8 + boss, "Rescue the Invoice Extractor"), World 3 (8 + boss, "Fix This Failing RAG Pipeline").

| ID | Owner | Exclusive files | Depends on | Acceptance criteria |
|---|---|---|---|---|
| M2-T1 World 2 content | Content builder W2 | `content/worlds/world-02-prompting/**` | M1 schema | As M1-T6, per R3 World 2; structured-output challenges use the `structured-output` grader; no `generic-quiz` as a main lab |
| M2-T2 World 3 content | Content builder W3 | `content/worlds/world-03-rag/**` | M1 schema | As M1-T6, per R3 World 3; HyDE source stays `unconfirmed`-blocked until fact-checker verifies it (R3) — the level must be publishable without it; boss has 4 planted faults across chunking/index/rerank/grounding |
| M2-T3 Prompt-builder lab | Builder E (labs) | `src/labs/prompt-builder/**` | M1 lab framework | Few-shot/schema prompt construction graded by `structured-output` + `state-predicate`; Tier C only (no model needed); completable offline |
| M2-T4 Embedding & retrieval labs + real model | Builder E (labs) | `src/labs/embedding-map/**`, `src/labs/chunking-retrieval/**`, `src/models/**` | M1-T9 tiers | Precomputed corpus embeddings ship as data; opt-in MiniLM q8 flow per §9.1 (probe → true-size consent → worker → Tier C fallback) verified on Chrome + Safari + WASM-only; model never in any bundle chunk or Workbox list; delete-cache UI works; *First Real Embedding* badge fires |
| M2-T5 Pipeline-debug lab (boss engine) | Builder C (labs) | `src/labs/pipeline-debug/**` | M1-T4 | Generic planted-fault scenario runner driven entirely by boss `config.faults[]`; Worlds 1–3 bosses all run on it (W1 boss content migrated by W1 owner as content-only change); fault feedback reveals `sourceLevel` lesson links after pass |
| M2-T6 Review queue (Leitner) | Builder D (features) | `src/features/review/**`, `src/engine/leitner.ts` *(engine seam: this task owns that one new engine file)*, `src/routes/review.tsx` | M1 engine | §7.8 behaviour; due-concept calculation unit-tested; review never affects unlocks |
| M2-T7 Attention heatmap lab | Builder E (labs) | `src/labs/attention-heatmap/**` | M1 framework | §9.2 honesty labelling; layer/head switcher; full data-table equivalent for accessibility; World 1 L4 content hook verified with W1 owner (content change is theirs) |
| M2-R1…R5 Reviews | Five reviewers (as M1) | read-only; write only `docs/reviews/m2-{code,fact,learner,a11y,creative}.md` | M2 builds | Same charters as M1-R1…R5, scoped to Worlds 2–3 + new labs; fact-check sign-off required for every M2 published lesson |
| M2-FIX / M2-GATE / M2-REL | As M1 | As M1 (gate writes `docs/reviews/pre-push-m2/**`) | — | Identical gate: screenshot set (new worlds, phone+desktop, light+dark) + preview build → **Jagadeesh's recorded approval before the single M2 push**; orchestrator completes World 2 Level 1 on the live site post-deploy |

### M3 — Worlds 4–6: full outlines, ≥ 2 finished levels each, rest as issues

Per world: all 8 levels + boss present as content files; **≥ 2 levels + the boss fully `published`**; the rest `status:"outline"` (title, objectives, goDeeper, boss-fault mapping) and filed as GitHub issues at release.

| ID | Owner | Exclusive files | Depends on | Acceptance criteria |
|---|---|---|---|---|
| M3-T1 World 4 content | Content builder W4 | `content/worlds/world-04-agents/**` | M1 schema | MCP level pins spec revision 2025-06-18 in text + goDeeper; AutoGen source blocked until verified (R3); published: L2 Function Calling, L5 MCP, boss "The Runaway Research Agent" (caps/allow-list/approval-gate faults) |
| M3-T2 World 5 content | Content builder W5 | `content/worlds/world-05-production/**` | M1 schema | Every price/operational claim date-stamped; OTel GenAI source blocked until its URL is verified (R3); published: L1 Evals First, L5 Cost Engineering, boss "Ship It Under Budget" |
| M3-T3 World 6 content | Content builder W6 | `content/worlds/world-06-advanced/**` | M1 schema | Depth bar: published levels must challenge a working ML engineer (creative + learner reviewers judge this explicitly); Schaeffer source blocked until verified (R3); published: L2 LoRA & PEFT, L7 Prompt-Injection Defense, boss "The Expert Review" (5 planted errors from R3) |
| M3-T4 Agent-stepper + injection labs | Builder E (labs) | `src/labs/agent-stepper/**`, `src/labs/injection-game/**` | M1 framework | §9.2 designs; injection game has both attack and defend halves; traces/hierarchy labelled as simulated; both gradeable Tier C |
| M3-T5 Cost calculator lab | Builder C (labs) | `src/labs/cost-calculator/**` | `content/prices.json` (T5/M1 owner updates data) | Uses real tokenizer counts; price rows render provider + `verifiedOn`; relative-comparison default view, no vendor recommendation copy |
| M3-T6 BYOK live mode | Builder A (features) | `src/features/profile/byok/**`, `src/labs/shared/byokPanel.tsx` | M1-T10 profile | §10 constraints verified by code review checklist: memory-only storage, forget button, direct provider calls, ungraded, only CORS-verified providers listed |
| M3-T7 Completion & polish | Builder D (features) | `src/features/card/**` (final pass only — M1-T10 seam frozen until M3) | All worlds' bosses exist | Card reflects all 6 worlds; full-game completion state (all bosses) produces the Architect-rank card variant |
| M3-R1…R5 Reviews | Five reviewers (as M1) | read-only; write only `docs/reviews/m3-{code,fact,learner,a11y,creative}.md` | M3 builds | Same charters; fact-check sign-off for every M3 published lesson; learner tester plays as an **expert** first for World 6 (depth check) |
| M3-FIX / M3-GATE / M3-REL | As M1 | As M1 (gate writes `docs/reviews/pre-push-m3/**`) | — | Identical gate incl. recorded approval before the single M3 push; at release, one GitHub issue per `outline` level with its R3 objective, sources, and this schema's acceptance criteria; retro `docs/retro/m3.md` |

### Standing tasks (every milestone)

| ID | Owner | Files | Acceptance |
|---|---|---|---|
| S-1 Decisions log | Orchestrator | `docs/decisions.md` | Every scope/routing/content decision + every gate approval recorded the day it happens |
| S-2 Backend options | Architect (done at M0) | `docs/backend-options.md` | Design only; revisited only if a §1 trigger in that document fires |
| S-3 Profile-audit follow-through | Orchestrator | outside this repo | GenAI Quest linked from profile README / portfolio per Phase 2 of the master brief — tracked there, not in this repo's milestones |

---

