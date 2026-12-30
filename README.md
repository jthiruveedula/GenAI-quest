# GenAI Quest

**A game-based guide to generative AI — from absolute beginner to very advanced, learned by operating the machines, not by watching videos about them.**

[![CI](https://github.com/jthiruveedula/GenAI-quest/actions/workflows/ci.yml/badge.svg)](https://github.com/jthiruveedula/GenAI-quest/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Live site](https://img.shields.io/badge/Live%20site-GitHub%20Pages-blue)](https://jthiruveedula.github.io/GenAI-quest/)

🔗 **Play it: [jthiruveedula.github.io/GenAI-quest](https://jthiruveedula.github.io/GenAI-quest/)** — goes live with the **v1.0.0** release. (Pushes to `main` run CI only; deployment happens exclusively from a published `v*` release tag.)

---

## Why this exists

Most GenAI courses are text and video with a quiz bolted on. You can finish them and still freeze the first time you have to set a temperature, size a chunk, or explain a runaway API bill.

GenAI Quest takes the opposite bet: **every concept is a machine you operate.** You feed text into a working tokenizer, spin a real sampling distribution, cut chunks on a bench, and diagnose bosses whose machines are visibly mis-set. Graders check the artefact you produced — the state you left the machine in — not your recall of a definition. Short lessons (3–5 minutes), an interactive lab, a graded challenge, and primary sources to go deeper. No account, no API key, no backend.

## The Latent Atlas

> You are a cartographer charting the hidden geography inside a language model.
> Each world surveys one territory of that space — tokens, prompts, vectors, agents, production, the deep internals — and the map literally fills in as you learn.
> The map is the syllabus, the save file, and, at the end, your shareable Chart.

Levels are **waypoints** on a drawn route, hints are **field notes** left by a previous cartographer, bosses are **Gatekeeper Surveys**, and your rank climbs the cartographer's ladder: Novice Mapper → Wayfinder → Surveyor → Chartwright → Atlas Keeper → **Grand Cartographer of the Latent Atlas**.

## The six worlds

| # | World | Territory | You'll survey | Gatekeeper boss |
|---|-------|-----------|---------------|-----------------|
| 1 | Foundations | The Token Coast | LLMs, Tokens, Context, Sampling | The Broken Chatbot Budget |
| 2 | Prompting | The Script Terraces | Structure, Few-Shot, Reasoning, Structured Output | Rescue the Invoice Extractor |
| 3 | Embeddings & RAG | The Vector Archipelago | Vectors, Chunking, Retrieval, Reranking, Grounding | Fix This Failing RAG Pipeline |
| 4 | Agents & Tools | The Toolworks Highlands | Function Calling, MCP, Planning, Memory, Multi-Agent | The Runaway Research Agent |
| 5 | Building for Production | The Observatory Plateau | Evals, Guardrails, Cost, Latency, Observability | Ship It Under Budget |
| 6 | Advanced | The Deep Latent | Fine-Tuning, Quantization, Attention Internals, Distillation, Multimodal, Injection Defense | The Expert Review |

**48 levels + 6 bosses in total.** Each world runs a forked route: 5 spine waypoints in sequence plus a 3-way fork of side surveys — the boss gate opens on the completed spine plus any 2 of the 3 fork waypoints, and the third stays playable afterwards.

> **Status:** World 1 (Foundations) ships complete in v1.0.0. Worlds 2–6 are in production on the same engine and content pipeline. BYO-key mode (bring your own model API key, held in memory only) and the remaining labs are on the full-build roadmap.

## How a level plays

1. **Lesson** — a 3–5 minute concept read, drawn as one machine whose working *is* the concept.
2. **Predict-Then-Play lab** — you commit a prediction before touching the machine; your calibration record keeps score. The lab runs entirely in your browser.
3. **Retrieval opener** — from Level 3 on, each level opens with a 60-second micro-challenge on an earlier concept, scheduled by a Leitner spaced-repetition engine. A miss never blocks you.
4. **Challenge** — a graded artefact with a deterministic pass condition. Stuck? Buy a **field note**: tiered hints (nudge → worked example on different numbers → your artefact nearly completed) that cost XP and never reveal a verbatim answer.
5. **Press Your Seal** — passing stamps your chart. Every pass also earns a mastery grade (C / B / A / S) from the quality of your artefact; replays can raise the grade, never the XP.
6. **Go deeper** — every level ends with primary sources (papers, official docs, specs), each link-checked and date-verified.

Worlds end with a **Gatekeeper boss**: a realistic broken system (a chatbot whose bill doubled, a failing RAG pipeline) with planted faults — including faults that only appear in combination, and one whose visible symptom points at the wrong cause. Find them, name them, fix the chart.

## Features

- **Labs that need no API key** — the tokenizer lab runs real bundled GPT-2/BERT tokenizers; the sampling lab does real softmax / top-k / top-p maths with a seeded RNG. Where data is simulated, it is labelled simulated, on screen.
- **Placement survey** — five performance mini-labs (one per world boundary) place experienced learners past what they can already prove. Multiple-choice can screen, but it can never move a placement band.
- **Leitner review** — concepts you charted resurface as retrieval openers on a 1/3/7/14/30-day box schedule; correct answers bank a small XP bonus, once per concept per day.
- **Forgiving streaks** — an expedition log with earned freeze days; a missed day doesn't zero you out.
- **Offline PWA** — installable, works offline after first load; progress lives in `localStorage` behind a single versioned storage module, with export/import so a save survives even browser storage eviction.
- **Fast by budget** — initial JS ≤ 200 KB gzipped, enforced in CI by size-limit. Content loads per world, labs load lazily.
- **Accessible** — WCAG 2.1 AA colour pairs verified as code in CI, full keyboard paths, light + dark themes, and a reduced-motion form for every animation.

## Screenshots

<!-- Captured from the live site (jthiruveedula.github.io/GenAI-quest) after the v1.0.0 deploy: fresh-profile map and Level 1, the tokenizer lab worked for real, and the Gatekeeper gate at 1-of-5 spine charted. -->

| Map — The Latent Atlas | Level 1 — The Next-Token Dial |
|---|---|
| ![World map](docs/media/map.png) | ![Level player](docs/media/level-1.png) |

| Tokenizer lab | The Gatekeeper boss |
|---|---|
| ![Tokenizer lab](docs/media/lab-tokenizer.png) | ![Boss encounter](docs/media/boss.png) |

## Tech stack

- **Vite 6 + React 19 + TypeScript** (strict), React Router with base path `/GenAI-quest/`
- **Tailwind CSS 4** for styling; **Motion** (LazyMotion) + native View Transitions for animation, with a named motion vocabulary (no layout-property animation, no `ease-out` — enforced by a CI grep gate)
- **vite-plugin-pwa / Workbox** for the offline service worker
- **@huggingface/tokenizers** for the real in-browser tokenizer lab
- **Vitest** unit tests, **size-limit** perf budget, **ESLint**, **AJV** schema validation
- One GitHub Actions workflow: lint → typecheck → content validation + link check → unit tests → build + size budget → Playwright smoke → deploy (release tags only)

## Architecture in one paragraph

Content is data, not code: every level is a JSON file under `content/worlds/`, validated at build time against the schemas in `content/schemas/` plus cross-file rules (prerequisite graph, fork structure, XP supply vs. rank thresholds, fact-check gate). The game engine (`src/engine/`) is pure functions — XP, ranks, unlocking, streaks, Leitner scheduling, mastery grades. Graders (`src/graders/`) are six deterministic kinds — `numeric`, `multiple-choice`, `sequence-match`, `set-match`, `state-predicate`, `structured-output` — behind one `grade(spec, submission)` entry point. Progress is read and written by exactly one storage module (`src/storage/`). Adding a level never requires a code change. Full detail: [`docs/architecture.md`](docs/architecture.md) and [`docs/design/`](docs/design/).

## Local development

Requires Node 22 (the version CI uses).

```bash
npm ci            # install
npm run dev       # dev server
npm run preview   # serve the production build locally
```

Quality gates (all of these run in CI):

```bash
npm run lint            # ESLint
npm run typecheck       # tsc -b
npm run validate        # content schema + cross-file validation
npm run check-links     # goDeeper / price link + freshness checks
npm run check-contrast  # WCAG pair matrix from the design tokens
npm run check-motion    # motion-vocabulary grep gate
npm run test            # Vitest unit suite
npm run build           # typecheck + production build
npm run size            # bundle budget (entry JS ≤ 200 KB gz, CSS ≤ 30 KB gz)
npm run check:all       # lint + typecheck + validate + test + build + size
```

## Contributing

Contributions are welcome — especially content corrections with a primary source attached. Read [`CONTRIBUTING.md`](.github/CONTRIBUTING.md) for the gate list and the content rules CI enforces, and [`docs/authoring-guide.md`](docs/authoring-guide.md) if you want to write a level.

## License

[MIT](LICENSE) © 2026 Jagadeesh Thiruveedula
