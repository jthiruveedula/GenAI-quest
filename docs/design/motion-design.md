# Motion Design — GenAI Quest

**Owner:** Creative Design Lead · **Companion:** `design-system.md` (identity), `ux-flows.md` (where each moment fires)
**Budget law:** initial JS <200 KB total for the app. Motion must be nearly free: **CSS transitions/animations + WAAPI (`element.animate`) only in the core bundle. No spring/physics library in M1.** Heavy or decorative motion is code-split per world or pre-rendered by Remotion (see `remotion-plan.md`). If a motion idea needs a library, it waits or it ships as video.

---

## 1. Principles

1. **Motion is cartography happening.** Things don't bounce for cuteness; they *draw, ink, stamp, route, and survey*. The signature verb of this product is **a line being drawn** (route inking, contour tracing, trace lines). Every animation should be describable as something a cartographer or an instrument does.
2. **Motion explains state change, or it doesn't ship.** XP gain, unlock, pass/fail, retrieval hit, attention shift — motion is the explanation. Purely decorative loops are banned except the two ambient moments explicitly listed (M-09, M-10), both pausable and reduced-motion-off.
3. **Fast and interruptible.** UI motion ≤560 ms, most ≤320 ms. Every animation can be interrupted by the next tap — no input lockouts, no unskippable celebrations. A learner who taps through fast gets instant states, never a queue of animations.
4. **The learner's hand is the cause.** Lab motion is *driven* (slider → distribution reshapes in the same frame), not *played at* the learner. Cause-effect latency for direct manipulation: 0 ms — readouts update synchronously with input; animation only smooths between states.
5. **Forgiving tone, in motion too.** Failure never shakes, flashes red, or drops things. A failed challenge *un-inks one segment and annotates the fault* (see M-07). The product's motion language has no punishment gestures — matching the no-hearts/no-caps economy (R2).
6. **Reduced motion is a first-class rendering, not a disabled afterthought.** Every entry below names its reduced-motion equivalent; under `prefers-reduced-motion`, the rule is: **instant state change + a text/aria-live confirmation of what changed.** Nothing essential is ever conveyed by movement alone.

## 2. Tokens

```css
/* durations */
--dur-instant: 0ms;      /* reduced-motion default for everything */
--dur-fast: 120ms;       /* hover/press feedback, theme surfaces */
--dur-base: 200ms;       /* sheets, toggles, node state changes */
--dur-draw: 320ms;       /* route inking, bar fills, stamp presses */
--dur-scene: 560ms;      /* world transitions, boss gate opening */
/* easing — one family, named by cartographic action */
--ease-ink: cubic-bezier(.22,.8,.24,1);     /* drawing/settling: fast start, long settle */
--ease-stamp: cubic-bezier(.2,1.4,.3,1);    /* stamp press: slight overshoot, used ONLY on seals/stamps */
--ease-route: cubic-bezier(.45,0,.15,1);    /* route tracing: even, deliberate */
```
Springs: where a spring *feel* is wanted (stamp, node pulse settle), approximate with `--ease-stamp` overshoot in CSS/WAAPI keyframes. **Trade-off named:** a real spring lib (Motion/Framer Motion ≈ 30–50 KB gz, React Spring larger) would give better interruptible physics, but it would consume ~25% of the entire JS budget for feel that keyframed overshoot approximates at 0 KB. Revisit only if M2 learner testing shows celebrations feel dead — and then it loads code-split inside the celebration chunk, never in the shell.

**Performance rules (non-negotiable):**
- Animate `transform` and `opacity` only. Route inking uses SVG `stroke-dashoffset` (compositor-friendly on the paths we use, small path counts). **Never** animate width/height/top/left/margin on layout elements — the XP bar fill is a `transform: scaleX` on a full-width track, origin left, not a width animation.
- No `background-position` pans, no blur filters on moving elements, no box-shadow animation. Contour texture never moves.
- Canvas labs (embedding map) render on demand (input change → one frame), no perpetual `requestAnimationFrame` loops except during an active transition (≤560 ms), and pause when the tab/panel is off-screen (`IntersectionObserver`).
- Respect a hard frame budget on low-end Android: if a draw animation would animate >60 path segments, batch into one path. **VERIFY-ON-DEVICE:** route-ink + node pulse on a ~$150 Android (Moto G class) at 60 Hz — if it janks, M-02 degrades to a 200 ms opacity fill on that tier (detect via dropped frames is over-engineering; gate on `navigator.hardwareConcurrency <= 4` + no WebGPU as a coarse low-tier signal, and always honour reduced-motion first).

## 3. The motion catalogue

Format per moment: **Trigger → Motion → Tech → Reduced-motion equivalent.** Screen locations are in `ux-flows.md`.

### Core game moments

**M-01 · XP gain (the ink fill)**
Trigger: any XP award (lab complete, challenge pass, boss pass).
Motion: XP bar's gold route-segment inks left→right to the new value (`scaleX`, `--dur-draw`, `--ease-ink`); the gained amount (`+40 XP`) rises in mono from the bar and fades (translateY −8 px + opacity, 320 ms); if a rank threshold is crossed, M-05 fires after.
Tech: CSS transform + one WAAPI float for the `+N` label (needs dynamic creation). 0 KB lib.
Reduced: bar jumps to final value; `+N XP` appears as static text beside the bar for 2 s and is announced via `aria-live="polite"` ("+40 XP. 340 of 500 to Surveyor.").

**M-02 · Route inking on the Atlas (signature moment)**
Trigger: returning to the map after completing a waypoint; first map load with saved progress.
Motion: the route segment from the last charted waypoint to the newly charted one draws itself (`stroke-dashoffset`, `--dur-draw` per segment, `--ease-route`), the new node fills with world accent and stamps its ✓. On first load, already-charted route is simply *drawn* (no replay — replaying history is vanity motion).
Tech: SVG path + CSS transition; path lengths precomputed at build/content time, not measured per frame.
Reduced: segment appears solid instantly; node state changes; screen-reader text "Waypoint charted" is in the DOM regardless.

**M-03 · Waypoint unlock (next world / next level)**
Trigger: boss pass unlocks a territory; waypoint completion unlocks the next waypoint.
Motion: fog over the newly unlocked node/territory lifts (opacity 1→0 on the fog layer, `--dur-scene`), the route's dashed segment ahead solidifies, the node ring draws closed. Territory unlock adds: the territory's motif traces itself once (single SVG draw, ≤560 ms).
Tech: CSS opacity + SVG dashoffset. Fog is a dedicated layer so content beneath is never blurred (no `backdrop-filter` — paint cost + Safari quirks).
Reduced: fog removed instantly; an "Unlocked: World 3 — The Vector Archipelago" banner appears and is announced.

**M-04 · Field note (hint) purchase**
Trigger: learner buys a hint tier.
Motion: XP bar inks *backwards* by the cost (scaleX decrease, 200 ms, `--ease-ink`) with a `−15 XP` mono label sinking (opposite of M-01 — the economy reads visually in both directions); the sheet's next tier unfolds (max-height avoided — use grid-template-rows 0fr→1fr transition or WAAPI on transform of a clipped wrapper; pick grid-rows technique, pure CSS).
Tech: CSS only.
Reduced: values change instantly; sheet content appears; aria-live announces "Field note opened. 15 XP spent. 325 XP remaining."

**M-05 · Rank promotion (the stamp)**
Trigger: XP crosses a rank threshold.
Motion: the new rank seal presses onto the header atlas plate: scale 1.6→1 with `--ease-stamp` overshoot + opacity, 320 ms, with a one-ring ink ripple (scale + fade on a border ring, transform/opacity only). This is the *only* overshoot in the product — stamps earn it.
Tech: WAAPI (sequenced after M-01 completes; if interrupted, jump to end state).
Reduced: seal appears; text banner "Rank: Surveyor" + aria-live.

**M-06 · Expedition log (streak) stamp**
Trigger: first lab activity of a new day.
Motion: today's log stamp presses in (same stamp grammar as M-05, smaller, 200 ms). A weather-day (freeze) auto-applied after a missed day appears as its distinct glyph stamping in with a caption "Weather day used — log intact." No chain-breaking animation exists in this product.
Tech: CSS keyframes, shared stamp class with M-05.
Reduced: stamp present on load; caption text present.

**M-07 · Challenge fail (annotate, don't punish)**
Trigger: deterministic checker fails a submission.
Motion: the specific fault region in the artefact (the wrong chunk boundary, the invalid trace step, the over-budget line) gets a margin annotation: a hand-drawn-style underline draws under the fault (SVG dashoffset, 200 ms) in danger-ink, and the checker's note slides in beside it (opacity/translate, 200 ms). The artefact itself does not shake, flash, or clear. Retry is immediate.
Tech: SVG + CSS.
Reduced: underline present statically; note present; focus moves to the note heading for keyboard/SR users (focus management matters more than the animation).

**M-08 · Challenge / boss pass (the survey completes)**
Trigger: checker passes.
Motion: the level's route segment inks (M-02 grammar), the waypoint stamps ✓ (stamp grammar), and a one-line survey result appears in mono ("Retrieval recall 0.92 · 3 of 3 faults found"). Boss pass escalates to M-11.
Tech: CSS/WAAPI sequence, total ≤800 ms, fully skippable by tapping anywhere (tap = jump to end state).
Reduced: all end states instant; result line is text (it always was — motion never carries the result).

### Transitions

**M-09 · World → level (enter a waypoint)**
Motion: 240 ms cross-fade + 6 px rise on the level scaffold. The map does not zoom (map-zoom transitions are the #1 jank + motion-sickness source on mobile web, and they lie about spatial relationships on a single-column map).
Tech: CSS on route mount; view-transitions API only as progressive enhancement where supported, with the CSS fallback identical in timing.
Reduced: instant swap, focus to level H1.
Ambient exception: the current waypoint node on the map has a slow double-ring pulse (2.4 s, opacity only, subtle). It stops under reduced motion, stops after first tap into the level, and never runs on more than one node.

**M-10 · Territory transition (scrolling the Atlas between worlds)**
Motion: none imposed — the map is one continuous scroll; territory headers pin briefly (sticky) as they pass. Deliberate restraint: scroll-jacking and parallax are banned (vestibular risk, scroll performance).
Reduced: identical (there is nothing to reduce — that's the point).

**M-11 · Boss gate opening (the drama moment)**
Trigger: entering the Gatekeeper scenario, and again on boss pass.
Motion (entry): the gate's double-rule border draws (two SVG rects tracing, 560 ms, `--ease-route`), the gatekeeper motif fades up, scenario faults counter reads `0 / 4 faults found` in mono. Motion (pass): gate rules ink in world accent, the territory seal stamps (M-05 grammar, larger), fog over the *next* territory lifts (M-03) — chained, total ≤1.4 s, skippable, and the whole sequence is a WAAPI timeline so interruption collapses it cleanly.
Tech: WAAPI timeline + SVG. This is the one place a sequenced timeline justifies WAAPI over CSS classes.
Reduced: gate shown open/passed statically; a text summary carries everything ("Boss passed. World 4 unlocked. Seal earned: Vector Archipelago.").

### Lab-specific motion (all driven, all 0 ms cause-effect on readouts)

**M-12 · Tokenizer playground** — typing re-tokenises instantly; token tiles don't animate per keystroke (churn). On *paste or example-load only*, tiles cascade in once (stagger 12 ms/tile, opacity+translateY 3 px, capped at 24 tiles — beyond that, no stagger). Token count / cost readout counts with a 120 ms WAAPI number tween only when the change came from a discrete action (slider/example), never per keystroke. Reduced: tiles appear; numbers final.

**M-13 · Sampling visualiser (temperature / top-p)** — the distribution bars morph between states: bars are divs with `transform: scaleY` (origin bottom) transitioned 160 ms `--ease-ink` on slider input (throttled to animation frames); the sampled token is chosen with a single "draw" — a marker sweeps the cumulative top-p region and lands (WAAPI, 240 ms) on *Sample* press, because sampling is an event, unlike the slider which is a state. Reduced: bars jump; sampled token is highlighted + named in text ("Sampled: ' river' (p=0.21)").

**M-14 · Embedding similarity map** — points move to new PCA positions with a 320 ms transform transition when the corpus/query changes (positions are transforms on absolutely-positioned nodes, ≤120 points; beyond that, canvas with per-frame lerp during a 320 ms tween, then static). Retrieval hits draw dotted route lines from query to hits (SVG dashoffset, 200 ms, staggered 40 ms/hit, max 5). Reduced: final positions + lines shown; hits also listed in text with cosine scores in mono (they always are — the list is the accessible twin of the map).

**M-15 · Chunking & retrieval simulator** — changing chunk size re-flows document blocks: blocks fade/slide to new boundaries (FLIP-lite: opacity + translateY only, 200 ms; no layout-property animation). Retrieval result list re-orders with the same treatment. A chunk that splits mid-table/code gets the M-07 annotation underline. Reduced: instant re-flow.

**M-16 · Attention heatmap** — head/layer switching cross-fades the matrix (opacity 160 ms); hovering/tapping a token pair highlights its row+column (opacity masks, instant — hover must feel instant) and the weight readout updates in mono. No animated "flow" along attention arcs (it implies a temporal process that attention doesn't have — motion must not teach a wrong model). Reduced: cross-fade removed; everything else is already static.

**M-17 · Agent-loop stepper** — steps advance with a route-line draw between stations (Thought → Action → Observation) at 200 ms/step in step-mode; play-mode advances at a fixed 900 ms/step with the active station's flag raising (transform). The learner can pause/scrub — the stepper is a timeline, not a video. Reduced: step changes instant; play-mode becomes manual stepping only (auto-advance off — also an accessibility rule for any auto-moving content, WCAG 2.2.2).

**M-18 · Prompt-injection attack/defend** — attack attempts arrive as message slips sliding into the transcript (translateY+opacity, 160 ms); a blocked attack gets stamped **BLOCKED** (stamp grammar, danger-ink) at the filter that stopped it, with the filter named in text; a successful attack in attack-mode inks the secret's route *out* of the vault (route draw, danger) — the leak is drawn, not flashed. Reduced: messages appear; stamps static; outcomes always in text.

**M-19 · Cost & latency calculator** — bars (cost per 1k, TTFT, total latency) rescale with scaleX 200 ms on input; totals tween 120 ms on discrete changes only (same rule as M-12). Over-budget state annotates (M-07 grammar), never flashes. Reduced: instant values.

### Celebration moments (the full set — deliberately small)

**M-20 · World complete / completion card reveal** — on final boss pass and on opening The Chart: the learner's whole route for that territory draws once across the card (single path, 560 ms), seals stamp in sequence (120 ms apart, max 6), then stillness. The animated share version is Remotion's job (`remotion-plan.md`), not runtime code. Reduced: card shown complete; a "Download chart (PNG)" button is present regardless.

## 4. What we are NOT doing, and why (trade-offs on record)

- **No runtime spring/physics library in M1** — 0 KB beats marginal feel; overshoot keyframes cover the two stamp moments that need it.
- **No confetti / particle bursts** — wrong voice (field journal, not arcade), particle canvases cost frames on low-end phones, and flashing particle fields are a photosensitivity risk. Our celebration *is* the route inking — it's also the artefact the learner keeps.
- **No page-transition choreography beyond M-09's fade-rise** — routing motion is where PWA jank lives; restraint here buys smoothness everywhere else.
- **No animated backgrounds, parallax, or auto-playing ambient loops** beyond the single node pulse (M-09) — battery, vestibular safety, and the contour texture must stay paper-still to read as paper.
- **No motion that teaches a wrong model** — attention doesn't flow in time (M-16), sampling isn't a slot machine (M-13's sweep is a cumulative-probability marker, labelled as such), embeddings don't "fly" between meanings (M-14 lerps are labelled as projection changes).
- **VERIFY-ON-DEVICE:** M-02/M-11 SVG draw on Moto-G-class Android; M-14 with 120 points on iPhone SE (2020); stamp overshoot perceived as "bounce" vs "press" — if it reads playful rather than official, reduce overshoot to 1.15 scale and shorten to 240 ms.
