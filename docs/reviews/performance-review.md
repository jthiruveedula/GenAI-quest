# Performance Review — GenAI Quest (M1, 2026-12-06)

Reviewer: Performance Reviewer (read-only audit; no source files changed).
Method: fresh production build measured directly. `npm run build` currently
stops at `tsc -b` on a transient implicit-`any` in `src/pages/LevelPlayerPage.tsx`
from the in-flight P0 lab-emission wave, so all numbers below are from
`npx vite build` on the same working tree (which includes that wave's
uncommitted emit-guard work). Entry composition was attributed per-module
from the build's source maps (411,282 of 413,360 entry chars attributed).

## The numbers (real build output)

| Asset | Raw | Gzip | Notes |
|---|---|---|---|
| Entry JS `index-C534_s7S.js` | 413.36 KB | **136.91 KB** | Budget 200 KB gz → **63.09 KB headroom** |
| Entry CSS `index-i0KuQ_7g.css` | 29.98 KB | 6.95 KB | Budget 30 KB gz — comfortable |
| `LevelPage-*.js` (largest route chunk) | 37.07 KB | 10.39 KB | 100% own code (see below) |
| `ProfilePage-*.js` | 17.06 KB | 4.87 KB | lazy |
| `CardPage-*.js` | 15.75 KB | 6.00 KB | lazy |
| `PlacementPage-*.js` | 13.33 KB | 4.41 KB | lazy |
| `TokenizerLab-*.js` / `SamplingLab-*.js` | 9.92 / 9.83 KB | 4.18 / 3.62 KB | lazy via lab registry |
| `tokenizers-*.js` (@huggingface/tokenizers) | 36.95 KB | 11.64 KB | lazy, dynamic `import()` in `tokenizerEngine.ts` |
| World 1 content chunks (8 levels + boss) | 5.97–11.87 KB each | 2.76–4.96 KB each | one chunk per level file |
| `LevelZero-*.js` | 5.05 KB | 2.31 KB | lazy inside MapHome |
| `workbox-window.prod.es5-*.js` | 5.75 KB | 2.36 KB | lazy (SW update prompt) |
| Fonts (3 × Space Grotesk Variable woff2) | 47.94 KB total | — | only the latin subset (22.29 KB) downloads for English content |
| Icons (192 + 512 + maskable) | 4.31 KB total | — | the only raster images in the product |
| **Service-worker precache** | **2,217.74 KiB / 13 entries** | — | **82% of it is tokenizer JSON (Finding 1)** |
| `public/tokenizer/gpt2-tokenizer.json` | 1,355,256 B | ~544 KB transfer | precached |
| `public/tokenizer/bert-tokenizer.json` | 466,062 B | ~189 KB transfer | precached |

First-visit home-route transfer (fresh mobile visitor, before any lab
interaction): HTML 0.77 KB gz + entry JS 136.91 KB gz + CSS 6.95 KB gz +
latin font 22.29 KB ≈ **167 KB gz**, then the Level 0 cascade in Finding 2.

## Entry chunk composition (source-map attribution, minified chars)

| Bucket | Minified | Share |
|---|---|---|
| react-dom | 206.5 KB | 50.2% |
| **Motion family (motion-dom 78.2 + framer-motion 13.1 + motion 9.5 + motion-utils 1.7)** | **102.5 KB** | **24.9%** |
| react-router | 39.1 KB | 9.5% |
| react + scheduler | 12.9 KB | 3.1% |
| Own code (storage 10.1, components 7.6, MapHome 7.5, engine 5.9, loader 3.1, App 2.4, sound 2.3, misc) | ~45 KB | ~11% |
| @vite-plugin-pwa register | 1.4 KB | 0.3% |

Own code is 11% of the entry. The entry is a library-runtime bundle with a
small app inside it — which is normal for React, and it means entry growth
risk comes from library choices, not from app features.

## Findings, by impact

### 1. HIGH — The precache is 82% tokenizer data; every install pays for a file most learners never fetch

The precache totals **2,217.74 KiB**, of which the two tokenizer JSONs are
**1,821,318 B (82%)**: GPT-2 1,355,256 B + BERT 466,062 B. They are in
`workbox.globPatterns` (`tokenizer/*.json` in `vite.config.ts`), so the
service worker downloads and stores both during install on first visit.

But the app itself never fetches them eagerly: `loadRealTokenizer(kind)` in
`src/labs/tokenizer/tokenizerEngine.ts` fetches per-kind, on demand, and
caches the promise. GPT-2 is the lab default; **BERT is fetched only if a
learner explicitly toggles "BERT · WordPiece" inside one lab (W1-L2/L3
family)**. Precaching BERT therefore buys exactly one scenario — a learner
whose *first-ever* BERT toggle happens offline — at a cost of 466 KB stored
(~189 KB gz transfer) on **every** install. The lab already degrades
honestly to a labelled demo tokenizer when a fetch fails, so the offline
story survives without the precache entry.

Fixes, in order of preference:
- **Drop `tokenizer/*.json` from `globPatterns`; add a CacheFirst
  `runtimeCaching` route for `/GenAI-quest/tokenizer/`** (mirroring the
  existing chunks route). First toggle online caches it forever after;
  precache drops to ~**396 KiB**. Total first-visit saving ≈ 733 KB gz of
  background transfer and 1.78 MB of device storage.
- Or, if the Level 0 / L2 offline promise must hold from a cold install:
  keep GPT-2 precached, drop only BERT → precache ~**1,752 KiB**, saving
  466 KB stored / ~189 KB gz on every install.

Related sloppiness, near-zero cost: the generated `precacheAndRoute` list
contains duplicates (each icon, `index.html`, and the manifest appear
twice — glob output plus the plugin's own injection). Workbox dedupes at
install, but the manifest should be cleaned so the 13 entries are 9 unique
URLs. Also `maskable-512.png` is byte-identical to `icon-512.png` (same
revision hash, 1,881 B each) — a maskable icon needs safe-zone padding, not
the same artwork; that's a correctness nit, not a size one.

### 2. HIGH — Level 0 makes the home route fetch and parse 1.36 MB for exactly the visitors LCP matters most for

`MapHome` renders `LevelZero` for fresh visitors (`fresh &&` gate,
`src/routes/MapHome.tsx`). Level 0 mounts the real TokenizerLab via
`LazyLab`, and `TokenizerLab` tokenizes on mount
(`useEffect(..., [text, kind])` → `tokenizeText` → `loadRealTokenizer("gpt2")`).
So a first-time mobile visitor's home route triggers, unprompted:

- chunk cascade: LevelZero 2.31 KB gz + TokenizerLab 4.18 KB gz +
  tokenizers lib 11.64 KB gz (all small — not the problem), then
- **`gpt2-tokenizer.json`: 1,355,256 B over the wire (~544 KB gz) +
  `JSON.parse` of 1.36 MB + Tokenizer construction on the main thread.**

The lab sits below the expedition brief, so the LCP element (header/brief
text) can still win — but on a low-end phone this fetch+parse competes for
the same bandwidth and main thread during the LCP/INP window, and it is
spent even if the visitor never scrolls to or touches the lab.

Fix: **gate the real-tokenizer load on intent** — first focus/keystroke in
the lab, or an `IntersectionObserver` on the lab container — and render the
labelled demo tokenizer until then (the fallback already exists and is
honest). Alternatively defer the LevelZero mount to
`requestIdleCallback` after first paint. Either keeps the "playable
landing" intact and removes ~544 KB gz + a 1.36 MB parse from the critical
window.

### 3. MEDIUM — Motion is ~25% of the entry chunk, for three importers; the "4.6 KB gz" claim in the code is stale

Motion-family code is **102.5 KB of 411.3 KB attributed minified chars
(~25%, roughly 34 KB of the 136.91 KB gz)**. Only three files import
`motion/react`: `src/App.tsx` (LazyMotion + `domAnimation`),
`src/components/Header.tsx` (the rank-seal spring), and
`src/components/player/PressYourSeal.tsx` — and because the first two are
entry-resident, the whole runtime lands in the entry chunk even though the
signature spring (Press Your Seal) lives in the lazy LevelPage chunk.

`Header.tsx`'s comment says LazyMotion "keeps this at ~4.6 KB gz" — that
figure describes the LazyMotion feature stub, not the runtime the `m`
components actually pull (motion-dom's VisualElement, animation state,
WAAPI transforms, etc. are all in the entry per the source map). The
comment should be corrected before it misleads a future budget decision.

Options, judgment call for the orchestrator — not a slam dunk either way:
- **Accept it.** Springs are the product's signature feel (Press Your
  Seal, the seal in the header), 63 KB gz of headroom exists, and Motion
  in lazy chunks would not reduce total bytes for a learner who plays a
  level — it would only speed up the map for visitors who never play.
- **Or split it:** move the Header seal spring to WAAPI/CSS (the ruled
  spring values already exist as data in `src/labs/motion.ts`), keep
  Motion only where PressYourSeal imports it → it code-splits into the
  LevelPage chunk, cutting an estimated ~30 KB gz from entry. Cost: two
  animation systems in the shell, against the motion-design "one system"
  rule.

Recommendation: accept for M1, correct the comment, and re-measure if the
entry ever crosses ~170 KB gz.

### 4. LOW — Display font has no preload; hero text is the LCP candidate and will swap

Font strategy is mostly right: body text is a system stack
(`--font-body: system-ui, …`, zero download), mono is a system stack, and
only **Space Grotesk Variable** is web-loaded, subset by unicode-range —
an English visitor downloads only the **latin woff2 (22.29 KB)**; the
vietnamese (6.71 KB) and latin-ext (18.94 KB) files ship in `dist/` but
are never fetched. `font-display: swap` is set.

The gap: no `<link rel="preload">` for the latin woff2, and MapHome's
headings/expedition brief are set in the display face — the likely LCP
element on the home route paints in system-ui, then swaps when the font
arrives, risking a later LCP timestamp and visible reflow on slow 4G.
Fix: one preload link for the latin subset in `index.html` (22.29 KB,
already cache-headers-friendly via the SW runtime cache… note fonts are
**not** covered by any runtimeCaching route — only `js|css` chunks are —
so repeat visits rely on HTTP cache; a CacheFirst route for
`/assets/*.woff2` would close that too).

### 5. Checked and dismissed — react-router's "development" chunk in the production build

The entry's router code comes from `react-router/dist/development/…`,
which looks like a dev-build leak. It isn't actionable: react-router 7's
`package.json` exports map has **no production condition for bundlers**
(`module`/`import` point at `dist/development/index.mjs` unconditionally),
and the development and production router chunks are **378,309 vs 378,310
bytes at source — a 1-byte difference**. Nothing to reclaim here.

### 6. LOW / watch items — render behaviour

- **Zero `React.memo` in `src/`**, and progress state is a single context:
  any progress write re-renders `Header` and the whole `MapHome` (all 6
  world cards, fork groups, gate states). At current scale — 6 worlds,
  ≤9 waypoints each — this is noise, not a finding. It becomes one only if
  Worlds 2–6 inflate per-world row counts or the map gains per-row
  animated components. No action for M1.
- The one historically real hot spot, the lab-state emission loop (the P0
  this build's working tree is fixing), is addressed by the new
  `useLabEmit`/`emit-guard` seam — visible in the build as two small
  shared chunks (0.21 + 1.98 KB gz). No other render loop pattern was
  found statically: list renders are small, and the large pages
  (`LevelPlayerPage.tsx` 448 lines, `BossPlayerPage.tsx` 486 lines) are
  lazy-routed.
- Inline SVG is confined to lazy chunks (labs, PlateFrame/PressYourSeal,
  the completion Chart) — no SVG weight in the entry. There are **no
  raster images** anywhere besides the 4.31 KB of PWA icons.

## What is done right (verified, not assumed)

- **Route splitting is clean**: 7 lazy routes; the largest, `LevelPage`
  (37.07 KB raw / 10.39 KB gz), attributes to 100% own code
  (LevelPlayerPage 8.7K + BossPlayerPage 9.3K + player components 14.6K
  minified) — no library bloat hiding in it.
- **Content splitting works as designed**: per-level chunks of
  2.76–4.96 KB gz; worlds 2–6 globs in `src/content/loader.ts` resolve to
  empty maps today (their folders don't exist yet), so the stubs cost
  **zero bytes** until authored. Worlds/prices/placement indexes stay
  eager, as documented, inside the loader's ~3.1 KB minified share.
- **Labs split properly**, including the `@huggingface/tokenizers` library
  (11.64 KB gz) behind a dynamic `import()` — it is not in the entry.
- MapHome in the entry chunk is a deliberate, documented choice
  (`src/App.tsx` comment) — the entry screen pays no extra fetch. Correct
  call for LCP; it costs the entry only ~7.5 KB minified.
- CSS is 6.95 KB gz against a 30 KB budget.
- The largest own-code entry resident is `src/storage/progress.ts`
  (10.1 KB minified) — the sole-accessor storage module. That is the
  architecture working as intended, not bloat.

## Headroom verdict — where the remaining 63.09 KB gz should and shouldn't go

**Should go to:** nothing by default. Hold it as insurance. The known
growth between here and the full build is almost all lazy by construction
— Worlds 2–6 content (per-level chunks), the remaining six labs (per-lab
chunks), the Leitner review page (currently a 0.35 KB gz stub on a lazy
route). None of it needs the entry. Legitimate entry spends, if they
arise: shell-level accessibility or PWA fixes, and small shell features
that every route needs.

**Should not go to:** more Motion features in entry-resident components
(the 25% share in Finding 3 is the ceiling, not a floor), any icon/chart/
animation library imported by the shell or map, eager content of any kind,
and — above all — growing the **precache**, which is where the real
weight problem lives (Finding 1). The entry budget is healthy; the
install footprint (2,217.74 KiB, 82% tokenizer JSON) is the number to
fix before v1.0.0.
