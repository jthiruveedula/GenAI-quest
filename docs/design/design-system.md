# Design System — GenAI Quest

**Owner:** Creative Design Lead · **Status:** M1 build direction (locked unless a reviewer finding overrides)
**Companions:** `motion-design.md` (how it moves), `remotion-plan.md` (pre-rendered video), `ux-flows.md` (screens & the pre-push preview package)
**Hard constraints inherited:** <200 KB initial JS · WCAG 2.1 AA · mobile-first · light + dark · every animation has a reduced-motion equivalent · simulation-default labs (R4) · lab-first, grade-artefacts, boss-pass unlocks, forgiving streaks (R2 locks in `docs/decisions.md`)
**Revised 2026-12-06 (Creative Skills Orchestrator findings, `docs/research/creative-skills-deep-search.md`):** §1A makes Jagadeesh's own **Anatomy grammar** (`local-anatomy-teaching` skill) the visual system itself; §11 adopts the **anthropics/skills `frontend-design`** two-pass anti-template process. Credits for adopted patterns go in the repo `NOTICE` file (Anatomy: wheresryan22, MIT; frontend-design: Anthropic, Apache-2.0 per skill folder).

---

## 1. Identity concept — **THE LATENT ATLAS**

> **You are a cartographer charting the hidden geography inside a language model.**
> Every learner is drawing a map of territory no one can see directly — tokens, vectors, attention, agents — and each world charts one region of it.

Why this metaphor, and why it is ownable:

- **It is literally what the curriculum does.** Embeddings *are* a space; the embedding lab *is* a map. Attention is routes between tokens. RAG is retrieval from an archive-island. The metaphor is not decoration pasted on — it is the subject matter, visualised. That is the anti-pointsification move R2 demands: the game layer and the concept layer are the same object.
- **Nobody in the benchmark owns it.** Vendor academies use corporate illustration; Cloud Quest uses a generic 3D city; Duolingo uses a path. "A living atlas of latent space" — part star-chart, part explorer's field journal, part circuit diagram — is a distinct, defensible visual territory.
- **It scales from World 1 to World 6.** Early worlds are hand-drawn, warm, paper-chart territory (beginner = coastline, mostly empty map). Later worlds become dense, technical, instrument-panel cartography (expert = surveyed deep territory). *The map literally fills in as you learn* — the completion state of the atlas is the learner's progress, which makes the world map home, syllabus, and save file in one view (R2 takeaway 9).
- **It gives every mechanic a native name** (see §2) instead of generic RPG chrome.

**Visual signature (the three things a screenshot must show to be recognisably ours):**
1. **Contour-line terrain** — thin topographic contour strokes (SVG paths, 1.5 px, low-opacity ink) under every surface, denser in later worlds. This is our texture; no competitor uses it, it costs ~0 bytes (one reusable inline SVG pattern per world, CSS-masked), and it prints beautifully in screenshots and the completion card.
2. **Waypoint nodes on a drawn route** — levels are survey waypoints joined by a hand-tensioned route line (dashed when locked, solid ink when charted), never a grid of identical cards.
3. **Instrument typography** — display type is a grotesque with cartographic character; all lab data, coordinates, token counts and scores are set in mono, like instrument readouts stamped on the chart. Numbers always look *measured*, which reinforces "grade artefacts, not vibes."

**Voice in UI copy:** field-journal, not hype. Short, precise, second person, no exclamation inflation. "Waypoint 3 of 7 — uncharted." not "Awesome job!!! 🎉". XP and scores are reported like survey data.

---

## 2. Native vocabulary (use these words in UI, never the generic ones)

| Generic | GenAI Quest term | Why |
|---|---|---|
| Level | **Waypoint** | A surveyed point on the route |
| World | **Territory** (UI label stays "World N — name" for clarity) | Charted region |
| XP | **XP** (kept — universally understood) but visually rendered as **survey progress / ink filling the route** | Don't invent a currency name learners must decode; R2 warns XP must *do* something — ours visibly inks the map |
| Boss | **The Gatekeeper Survey** (UI: "Boss — Gatekeeper") | The final survey that proves the territory is charted |
| Hint | **Field note** (costs XP) | A margin note from a previous cartographer; tiered: nudge → worked example → reveal |
| Streak | **Expedition log** (day marks stamped on a log strip) | Freezes = "weather days" — earned, never sold |
| Badge | **Survey seal** | A stamped seal on the atlas page for that world |
| Rank | **Cartographer rank** (see §7) | Progression identity |
| Skill tree | **The Atlas Index** | A chart's index of surveyed techniques |
| Completion card | **The Chart** ("Your chart of latent space") | The shareable artefact is literally your finished map |

---

## 3. Per-world visual themes

One shared system (same type, spacing, contour texture, node grammar) + one accent hue + one terrain character + one motif per world. A learner should name the world from a cropped screenshot by colour and motif alone.

| # | World | Territory name (flavour) | Terrain character | Motif (drawn, SVG) | Accent (see §4) |
|---|---|---|---|---|---|
| 1 | Foundations | **The Token Coast** | Gentle coastline, wide empty chart, sparse contours | Token tiles washing ashore; a compass rose whose needle is a cursor | Ember |
| 2 | Prompting | **The Script Terraces** | Terraced fields — structure made visible as steps | Speech-scroll / structured blocks stacked like terrace walls; margin annotations | Indigo ink |
| 3 | Embeddings & RAG | **The Vector Archipelago** | Islands in a gridded sea; distance = meaning | Islands clustered by similarity; dotted retrieval routes between them; a lighthouse (the reranker) | Teal |
| 4 | Agents & Tools | **The Toolworks Highlands** | Survey routes that branch, loop, and return | Route-loops with tool-stations; signal flags at decision points | Violet |
| 5 | Production | **The Observatory Plateau** | Instrument country — dials, sight-lines, weather | Telescope/signal-tower; gauge dials; trace lines like sight-lines across the chart | Steel blue |
| 6 | Advanced | **The Deep Latent** | Dense, dark, high-contour deep territory; the chart's edge ("here be dragons" is earned here) | Layered strata (LoRA/quantization), folded maps (distillation), twin charts (multimodal) | Magenta-plum |

**Difficulty is drawn, not just numbered:** contour density, route complexity, and motif density increase per world. World 1's map is 60% empty paper; World 6's is dense instrument chart. A beginner is never frightened by World 6's look because locked worlds render as *fogged* (see §8, boss gate) — visible, intriguing, clearly not yet theirs.

**Trade-off named:** six accent hues + six motif sets cost design/build time and ~6 small inline SVG motif definitions (est. <6 KB total, inlined once, reused via `<use>`). Bought deliberately: per-world identity is what makes screenshots, stingers, and the completion card shareable and recognisable. What we did *not* buy: per-world fonts, per-world layouts, or photographic/illustrated backgrounds (all byte- and consistency-expensive).

---

## 4. Colour system

### 4.1 Neutrals & brand (both themes)

| Token | Light | Dark | Role |
|---|---|---|---|
| `--bg` | `#FBFAF6` (chart paper) | `#0D0E15` (deep chart) | Page background |
| `--surface` | `#FFFFFF` | `#171924` | Cards, sheets, lab panels |
| `--ink` | `#191A24` | `#F4F2EA` | Primary text |
| `--ink-muted` | `#4B4F5E` | `#B9BBC9` | Secondary text |
| `--brand` | `#4B2FBF` | `#B7A6FF` | Primary actions, links, focus-visible ring (paired with 2 px offset) |
| `--xp` | `#FFC94D` fill w/ ink text | `#FFC94D` fill w/ ink text | XP bar fill, streak stamps (same both themes — it's a "gold ink" material colour) |
| `--success` | `#1E6B34` | `#6FE08C` | Pass states — **always paired with a ✓ glyph + word "Passed"**, never colour alone |
| `--danger` | `#B3261E` | `#FF9D94` | Fault states — always paired with ⚠ glyph + text label |

### 4.2 Per-world accents (text-safe "ink" variants)

Each world has one accent used at **text weight** (labels, node numbers, route ink) and the same hue at material weight (fills, chart areas). The values below are the text-weight variants; fills may use the brighter dark-theme value on light surfaces only behind ink-coloured text (verified pairs in §4.3).

| World | Light accent-ink | Dark accent | 
|---|---|---|
| 1 Foundations — Ember | `#96460A` | `#FFB35C` |
| 2 Prompting — Indigo | `#35459E` | `#A3B1FF` |
| 3 Embeddings & RAG — Teal | `#0A6653` | `#4FE0C3` |
| 4 Agents — Violet | `#6A2FBF` | `#CDA6FF` |
| 5 Production — Steel | `#1D5C86` | `#84CCF5` |
| 6 Advanced — Magenta | `#9C1568` | `#FF8FC7` |

### 4.3 Verified contrast (WCAG 2.1 AA — computed with the standard relative-luminance formula, 2026-12-06)

All pairs below were **arithmetically verified by script**, not eyeballed. AA requires ≥4.5:1 for normal text, ≥3:1 for large text / UI components.

| Pair | Ratio | Verdict |
|---|---|---|
| Ink `#191A24` on light bg `#FBFAF6` | 16.55:1 | ✅ AA text |
| Ink `#191A24` on light surface `#FFFFFF` | 17.29:1 | ✅ AA text |
| Muted `#4B4F5E` on light bg | 7.80:1 | ✅ AA text |
| Paper `#F4F2EA` on dark bg `#0D0E15` | 17.18:1 | ✅ AA text |
| Paper `#F4F2EA` on dark surface `#171924` | 15.60:1 | ✅ AA text |
| Muted `#B9BBC9` on dark bg | 10.10:1 | ✅ AA text |
| Brand `#4B2FBF` on light bg | 8.18:1 | ✅ AA text |
| Brand `#B7A6FF` on dark bg | 9.09:1 | ✅ AA text |
| W1 Ember `#96460A` on light bg | 6.33:1 | ✅ AA text |
| W1 Ember `#FFB35C` on dark bg | 10.87:1 | ✅ AA text |
| W2 Indigo `#35459E` on light bg | 8.05:1 | ✅ AA text |
| W2 Indigo `#A3B1FF` on dark bg | 9.43:1 | ✅ AA text |
| W3 Teal `#0A6653` on light bg | 6.62:1 | ✅ AA text |
| W3 Teal `#4FE0C3` on dark bg | 11.72:1 | ✅ AA text |
| W4 Violet `#6A2FBF` on light bg | 7.25:1 | ✅ AA text |
| W4 Violet `#CDA6FF` on dark bg | 9.62:1 | ✅ AA text |
| W5 Steel `#1D5C86` on light bg | 6.87:1 | ✅ AA text |
| W5 Steel `#84CCF5` on dark bg | 10.94:1 | ✅ AA text |
| W6 Magenta `#9C1568` on light bg | 7.39:1 | ✅ AA text |
| W6 Magenta `#FF8FC7` on dark bg | 9.17:1 | ✅ AA text |
| Success light `#1E6B34` / dark `#6FE08C` on respective bg | 6.27:1 / 11.66:1 | ✅ AA text |
| Danger light `#B3261E` / dark `#FF9D94` on respective bg | 6.26:1 / 9.63:1 | ✅ AA text |
| White `#FFFFFF` on brand fill `#4B2FBF` (primary button) | 8.54:1 | ✅ AA text |
| Ink `#191A24` on XP gold fill `#FFC94D` | 11.29:1 | ✅ AA text |
| Ink `#191A24` on W1 ember fill `#FFB35C` | 9.76:1 | ✅ AA text |
| White `#FFFFFF` on W3 teal fill `#0A6653` | 6.91:1 | ✅ AA text |

**Rules that keep this true in build:**
- World accent at text size always uses the accent-ink variant for the active theme — never the other theme's value.
- Contour lines, route dashes for *locked* nodes, and fog are **decorative** and exempt from contrast minimums — but locked state is never communicated by the dash alone: locked nodes also carry a lock glyph + "Locked — pass World N boss" text (see §8).
- Charts (embedding map, attention heatmap) never encode meaning by hue alone: every colour encoding is paired with position, label, or a numeric readout in mono (see component notes §8).
- **VERIFY-ON-DEVICE:** dark-theme accent glow/halation on low-end Android OLED at minimum brightness; light-theme paper `#FBFAF6` vs pure-white lab panels under bright sunlight (glare) — check Level 1 outdoors on a real phone before push.

### 4.4 Theme behaviour
- Default: follow `prefers-color-scheme`; manual toggle persists in the same versioned storage module as progress (one storage module rule — no second store).
- Theme switch is instant (no cross-fade on the whole page — a fade is a motion cost with no information; a 120 ms opacity ease on surfaces only, removed entirely under reduced motion).

---

## 5. Typography

| Role | Stack | Notes / trade-off |
|---|---|---|
| Display (world names, rank, big numbers) | **"Space Grotesk"**, subsetted woff2, `font-display: swap` | The one paid-for font: its technical/grotesque character *is* the cartographic-instrument voice. Subset to Latin + punctuation + digits, self-hosted (no Google Fonts request — privacy + offline PWA). Est. 15–25 KB woff2 — a font cost, **not** JS; it does not touch the 200 KB JS budget, but it is named here as a real byte trade-off. Fallback stack must be metrically safe: `system-ui, sans-serif`. |
| Body / UI | System stack (`system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`) | Zero bytes, fastest first paint, native feel on every phone. Deliberately *not* a second webfont. |
| Mono (all lab data, token counts, coordinates, scores, code) | `ui-monospace, "SF Mono", "Cascadia Mono", Menlo, Consolas, monospace` | Zero bytes (system mono). Mono is a *meaning* signal in this design: if it's mono, it's measured data. |

**Scale** (1.25 modular, rem; mobile-first, display sizes step up ≥720 px):

| Token | Size / line-height | Use |
|---|---|---|
| `display` | 2.0 rem / 1.1 (2.75 rem desktop) | World name on map, completion card headline |
| `h1` | 1.6 rem / 1.15 | Level title |
| `h2` | 1.3 rem / 1.2 | Lab / challenge section titles |
| `h3` | 1.1 rem / 1.3 | Card titles |
| `body` | 1.0 rem / 1.55 | Lesson text (lesson measure capped at 65 ch) |
| `small` | 0.875 rem / 1.45 | Captions, go-deeper links |
| `micro` | 0.75 rem / 1.4, letter-spacing 0.04 em, uppercase | Chart annotations, node coordinates, stamps |
| `data` | 0.95 rem mono / 1.5 | Lab readouts, token counts |

Minimum tap target 44×44 px everywhere (WCAG 2.5.8 AA in 2.2; adopted here as house rule), including map nodes and skill-tree nodes — nodes are drawn ≥44 px even when the visual glyph is smaller (padding carries the target).

---

## 6. Spacing, radius, elevation

- **Spacing:** 4 px base — 4 / 8 / 12 / 16 / 24 / 32 / 48 / 64. Screen gutter 16 px phone, 24 px ≥720 px, content max-width 1120 px (map), 720 px (lesson column).
- **Radius:** the atlas is *paper and instruments*, not soft-consumer: `4 px` on lab panels/instrument readouts (drawn, technical), `10 px` on cards/sheets, `999 px` only on the XP bar, node discs, and seals (stamps are round — that's the one playful shape). Mixed radius is a deliberate identity cue: round = progress/stamp, square-ish = instrument/data.
- **Elevation:** flat by default; one shadow level for sheets/modals only (`0 8px 28px rgb(0 0 0 / .18)` dark-adjusted). Borders do the separation work (1 px `--ink` at 12% opacity) — cheaper to render, prints better in screenshots, no shadow-animation cost ever.
- **Contour texture:** one SVG contour pattern per world, inlined as a CSS mask at 5–8% ink opacity. Never animated as a background-position pan on large surfaces (paint cost) — motion lives in foreground elements only (see motion doc).

---

## 7. Ranks, badges, seals

**Cartographer ranks** (XP thresholds are the game engine's to tune; names/visuals are design's):
Novice Mapper → Wayfinder → Surveyor → Chartwright → Atlas Keeper → **Grand Cartographer of the Latent Atlas**.
Rank is shown as a stamped seal-ring next to the learner's mark, filling with ink per rank — same stamp grammar as world seals, so the whole identity system is one visual family.

**Survey seals (badges):** one per world (motif inside a double-ring stamp, world accent-ink) + special seals: *First Boss Cleared*, *Placement Skip — "Challenged the Gatekeeper"*, *7-Day Expedition*, *Faultless Survey* (boss passed with no field notes used), *Defender* (World 6 defend lab). Seals render in accent-ink when earned, 25% opacity outline + "Not yet surveyed" label when not — never grey-only (state also in text).

---

## 8. Component inventory (M1 must ship 1–7; 8–10 by M2/M3)

1. **World map (The Atlas)** — single scrollable chart, six territories stacked as one continuous landmass (not six separate pages). Route line threads through all waypoints in order; locked territories under "fog" (contour-only, low opacity + lock labels). Sticky mini-header: rank seal, XP bar, streak log strip. Map is home, syllabus, save file.
2. **Waypoint (level node)** — disc ≥44 px: number in display type, state ring (charted = solid accent + ✓; current = double ring + pulse — see motion doc; locked = dashed + lock glyph + text label in the adjacent caption). Caption always present in text: level title + state. Never colour-only state.
3. **XP bar** — gold fill, ink text showing `current / next-rank` in mono; fill is the route-ink metaphor (bar is drawn as a route segment being inked). Animates on gain (motion doc M-01).
4. **Level screen scaffold** — lab-first per R2: manipulable lab is the first interactive element (within first viewport on phone, after a ≤2-line framing), then concept lesson (3–5 min), then challenge, then "Go deeper" primary sources. Progress within level shown as survey steps (Lab → Lesson → Challenge → Charted).
5. **Lab panel** — instrument styling: 4 px radius, mono readouts, world-accent controls. Every lab ships Tier C simulated first (R4); real-model opt-in is a clearly-labelled button inside the panel, never a gate. Panels state their tier honestly ("Simulated data" / "Real model · MiniLM · 23 MB") in micro type — honesty is a design element, per R4.
6. **Boss gate (Gatekeeper)** — a full-width "survey gate" at each territory's end: heavy double-rule border, gatekeeper motif, planted-fault scenario summary, entry requirements in plain text ("Pass to chart the next territory. XP alone does not open this gate."). Locked/unlocked/passed states all text-labelled.
7. **Completion card (The Chart)** — the shareable artefact: a miniature of the learner's actual atlas (their route, inked to their progress), rank seal, worlds charted, boss seals, three best lab artefacts (e.g. "RAG pipeline: recall 0.92"), date. Static PNG export + animated version per `remotion-plan.md`. Designed at 1080×1350 (4:5, feed-friendly) with a 1080×1080 crop-safe variant.
8. **Atlas Index (skill tree)** — techniques as index entries grouped by territory, lines connecting prerequisites; mastered = inked + seal dot; available = outline; locked = fogged + prerequisite named in text.
9. **Expedition log (streak strip)** — 7 day-stamps, filled = surveyed that day, weather-day (freeze) shown as a distinct stamp glyph, never a broken-chain punishment graphic. No red, no loss framing.
10. **Field-note (hint) sheet** — bottom sheet: three tiers with XP prices in mono, content revealed progressively; buying is one tap, price is deducted with the XP-bar animation reversed (motion doc M-04).

**Iconography direction:** one hand-tuned line-icon set, 1.5 px stroke, drawn on a 24 px grid, cartographic/instrument subjects (compass, waypoint flag, seal stamp, telescope, lighthouse, strata, loop-arrow) — **inline SVG only, no icon font, no emoji anywhere in UI** (emoji render inconsistently across phones and break the instrument voice; the one exception is none). Icons are decorative duplicates of adjacent text labels except state glyphs (✓ / ⚠ / lock), which are always paired with text.

---

## 9. Accessibility commitments baked into the system (not a later pass)

- All contrast pairs verified (§4.3); state never by colour alone; focus-visible ring = 2 px brand outline + 2 px offset, visible on every interactive element in both themes.
- Map is fully operable without the visual map: waypoints are a real list of links/buttons in DOM order (the drawn route is presentational SVG, `aria-hidden`), so keyboard and screen-reader users get the same syllabus in the same order.
- Every motion in `motion-design.md` lists its reduced-motion equivalent; `prefers-reduced-motion` collapses to instant state change + text confirmation.
- **VERIFY-ON-DEVICE:** contour texture at 5% opacity must not reduce lesson-text readability on low-contrast Android panels; XP gold `#FFC94D` shimmer (motion doc) must not trigger photosensitivity patterns — no flashing >3×/second anywhere, ever (WCAG 2.3.1).

## 10. What this system deliberately refuses

Default-template tells, banned by name: purple-blue gradient hero, glassmorphism cards, generic 3D mascot, stock "AI brain" imagery, emoji bullets, identical card grids for levels, confetti as the only celebration language (we have a better one — the route inking itself, see motion doc). If a screenshot could be mistaken for another product's, it fails review.
