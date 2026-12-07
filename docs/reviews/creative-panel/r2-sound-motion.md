# Creative Panel R2 — Sound & Motion Craft Review

**Reviewer:** Sound & Motion Craft (sound designer + interaction-motion specialist)
**Read:** `docs/design/motion-design.md` (full catalogue M-01…M-20), `docs/reviews/creative-panel/motion-designer.md` + `SYNTHESIS.md` (round 1 rulings M1-8/M1-9/M1-10/M1-18), and the **built code**: `src/styles/tokens.css`, `src/styles/index.css`, `src/components/Header.tsx`, `src/components/XpBar.tsx`, `src/labs/sampling/SamplingLab.tsx`, `src/storage/progress.ts`. Code claims below are file-and-line checkable.
**Verdict in one line:** The motion *documents* are excellent and the motion *code* is already drifting from them in three checkable places; the product currently has **zero sound and zero haptics** — and the one moment that most needs both is Press Your Seal, a 400 ms press-and-hold whose "set" confirmation is currently visual-only.

**The sensory thesis:** this product has exactly one instrument — paper, wood, and ink. One spring, one sound palette, one haptic grammar, across all six worlds. Sensory identity comes from *restraint repeated*, not variety. Everything below is costed against the ≤200 KB gz entry budget: the entire sound system is **~1.2 KB gz of code and zero audio assets**.

---

## Finding 1 — ADOPT-M1 · The motion vocabulary exists in prose but not in code; two live violations are already shipped in the sampling lab

Round 1 named the grammar; nobody made it the *only legal set of values*, so the first lab built already broke it twice, in `src/labs/sampling/SamplingLab.tsx`:

- **Bars animate `width`** with a hardcoded `transition: "width 160ms ease-out"` (line ~239) — violates the motion doc's own performance law (transform/opacity only; width forces layout every frame on exactly the low-end Android tier the doc worries about) *and* uses `ease-out`, the curve M1-18 banned by name ("ease-out is the slot-machine lie").
- **The sample marker sweep animates `left`** (a layout property) over **240 ms with `easing: "ease-out"`** (lines ~156–167) — M1-18 ruled this exact animation: constant velocity, `linear`, 180 ms, because a decelerating sweep teaches that sampling is fate narrowing. The shipped code is the pre-ruling version, decelerating onto the token like a roulette wheel. In a product whose signature claim is "motion must not teach a wrong model," this is the single most wrong animation currently in the build.

**Fix — publish the vocabulary as five named, exhaustive patterns; anything not in this table does not ship:**

| Name | Value | Used for |
|---|---|---|
| **Settle** | `cubic-bezier(.22,.8,.24,1)` (`--ease-ink`), 200/320 ms | state changes, bar morphs (as `scaleY`/`scaleX` transforms) |
| **Trace** | `cubic-bezier(.45,0,.15,1)` (`--ease-route`), 320/560 ms | route ink, draws, underlines |
| **The Honest Draw** | `linear`, 180 ms | the sampling sweep — constant velocity, no ease, ever |
| **The Press** | Motion spring `stiffness 380, damping 26, mass 0.9` (Finding 2) | seals/stamps only |
| **The Hand** | no easing — 1:1 pointer tracking | Press Your Seal descent; the learner's finger *is* the curve |

Sampling lab corrections: bars → `transform: scaleY` with Settle; marker → WAAPI on `transform: translateX` (precompute px or % of track width), `easing: "linear"`, `duration: 180`. Add a cheap CI grep gate so this cannot regress silently: fail on `ease-out`, `transition:[^;]*width`, or `.animate(` keyframes touching `left/top` inside `src/labs/**` and `src/components/**`. **Cost: S** (two component edits + one grep script; lands in Builder E's labs wave).

## Finding 2 — ADOPT-M1 · The "one true spring" ruling is already violated — in the only spring that exists

Synthesis M1-10 specified the stamp spring numerically (Motion `stiffness 380, damping 26, mass 0.9` at the W3 reference, per-world damping ladder) and ruled `--ease-stamp` survives only as a documented no-JS fallback. The built code, `src/components/Header.tsx` line ~52: `transition={{ type: "spring", stiffness: 320, damping: 17 }}` — no mass (defaults to 1). Damping ratio ζ ≈ 17 / (2√320) ≈ **0.47**: visibly underdamped, the seal will oscillate two-three times before settling. That is the exact failure the motion doc's VERIFY note feared — "if it reads playful rather than official" — except it isn't a risk anymore, it's the shipped value. A rank seal that boings is a toy stamp, not a surveyor's seal.

**Fix, exact numbers:** one exported constant, e.g. `SEAL_SPRING` in a shared motion module, consumed by Header now and Press Your Seal next:

- Reference (W3/W4): `stiffness 380, damping 26, mass 0.9`
- W1: damping **22** (fullest overshoot — playful, forgiving) · W2: **24** · W5: **30** · W6: **37** — at stiffness 380 / mass 0.9, critical damping is 2√(380×0.9) ≈ 37, so W6's seal arrives and *stops dead*, zero overshoot, exactly as §2.7 ruled. One ladder, feelable in a single frame, no duration ever changes.
- Delete `--ease-stamp` and the `gq-stamp-in` keyframe from `tokens.css`/`index.css` as *live* tokens (keep a comment naming them the historical no-JS fallback), and delete the unused `--animate-stamp-in` token — dead motion tokens are how Finding 1 happens.

**Cost: S** (one constant + token cleanup; Builder A shell wave).

## Finding 3 — ADOPT-M1 · Still Ink's one permitted motion is currently impossible — the kill-switch kills it

M1-10's Still Ink grants reduced-motion learners exactly one motion: a **120 ms opacity crossfade** on state swap, chosen deliberately because instant cuts are disorienting in their own way. The built kill-switch in `tokens.css` (both the `@media (prefers-reduced-motion: reduce)` block and the `[data-motion="reduced"]` block) sets `transition-duration: 0.01ms !important` on `*, *::before, *::after` — which flattens that crossfade too. As built, reduced motion gets the hard cut Still Ink was designed to replace; the V6 preview pass would check "nothing moves" and pass a rendering the panel explicitly ruled undignified.

**Fix:** one carve-out class, e.g. `.still-ink-fade { transition: opacity 120ms cubic-bezier(.4,0,.6,1) !important; }`, declared *after* both kill-switch blocks (equal-or-higher specificity + source order), applied only to opacity swaps of state-bearing surfaces (XP value text, node state, gate state). Nothing else is exempt — transforms stay at 0.01 ms. This also gives the in-app reduced-motion setting (the `data-motion` path) parity with the OS path, which it currently only pretends to have. **Cost: S** (one CSS block + class application at the M-01/M-02/M-03/M-05/M-11/M-20 surfaces as they land).

## Finding 4 — ADOPT-M1 · Sound earns its place at exactly three moments — with recipes, not vibes

**The argument:** Press Your Seal is a 400 ms press-and-hold. During the hold, the learner's eyes are on their own finger; at the set, the confirmation channel that lands fastest and feels most physical is *sound + touch*, not a scale settle they half-cover with their thumb. A stamp with no thock is a button. But the Atlas's instrument is paper and wood — every sound below is a *material* sound (paper contact, pencil, wood knock), synthesised, never a bleep, chime, or arpeggio. Hard cap: **three sounds in M1, one reserved.** Any future sound must retire one of these.

All recipes: one shared `AudioContext`, one generated 1 s white-noise buffer reused by every noise sound, master `GainNode` at **0.4**, no single sound peaking above ≈ −12 dBFS. Total module ≈ **1.2 KB gz**, zero assets, zero imports beyond the platform.

- **S1 · "Seal Set"** — fires at the instant a Press Your Seal hold completes (boss pass + rank promotion; the *only* full-volume sound). Two layers, ~150 ms total: (a) sine oscillator, frequency exponential-ramp 120 Hz → 52 Hz over 120 ms, gain 0 → 0.5 in 4 ms then exponential decay to 0.001 by 150 ms (the wooden thump); (b) noise burst through a 700 Hz lowpass, gain 0.25 decaying over 70 ms (paper contact). This is the product's signature sound; it is also the Remotion trailer's scene-6 press (Finding 8).
- **S2 · "Waypoint Charted"** — level/challenge pass. A check mark drawn in two strokes: two noise ticks through a 2400 Hz bandpass (Q 6), 25 ms each, at t = 0 and t = 65 ms, gains 0.18 / 0.14. Total span ~140 ms, quiet, papery. Deliberately *smaller* than S1 — the hierarchy of moments must be audible.
- **S3 · "Fault Annotated"** — challenge fail. **Not a buzzer, not a descending tone** — failure in this product is a margin note, so it sounds like one: noise through a bandpass sweeping 1400 Hz → 700 Hz over 120 ms, gain 0.10, 15 ms soft attack. A pencil scratch. If a learner can't tell S3 from an error sound in a lesser app, we've failed; this one should read as "someone just wrote something helpful in your margin."
- **S4 · "Gate Opens" — RESERVED, ADOPT-FULL** (boss entry, first entry only): two wood knocks (sine thumps as S1a, 98 Hz, gains 0.35 / 0.25) at t = 0 and t = 280 ms, synchronised to the M-11 gate-border draw; under the second knock, a triangle open fifth (196 Hz + 294 Hz) at gain 0.08 decaying 400 ms — the gatekeeper's hall, barely there. Re-entries: silent (ceremony is for first encounters).

**Cost: S–M** (one `src/sound/` module + three call sites; S4 lands with the boss runner).

## Finding 5 — ADOPT-M1 · The etiquette contract — the rules that make Finding 4 shippable instead of annoying

Sound in a learning product is one bad default away from being the reason someone mutes the tab forever. These rules are the feature:

1. **Off by default.** `settings.sound: "off" | "on"` — an additive `ProgressV1.settings` field with normaliser backfill (the surveyKit/Leitner precedent: no version bump). Toggle lives in Settings/Profile; it is *never* introduced by a modal, banner, or first-run prompt. The seal press works silently forever for learners who never find the toggle, and loses nothing.
2. **Gesture-unlocked, always.** The `AudioContext` is created/resumed only inside a pointer or key handler (browser autoplay policy makes this mandatory, not polite). Press Your Seal's `pointerdown` is the natural unlock — by the time S1 can fire, the context is legally live. No context is ever created on page load or route change.
3. **Event-handler-fired only, never effect-fired.** Sounds fire from the code path that *caused* the event (the grade handler, the seal-set handler) — never from a React effect watching state. This is a real trap in the current shell: the Header seal re-mounts by `key={rank.name}`, and any mount-keyed sound would replay on reloads and re-renders. One sound per event, no layering (S1's two layers are one sound), no repeats on replay/re-render.
4. **Independent axes, both respected.** Sound opt-in and reduced-motion are separate settings; neither implies the other. A reduced-motion learner who opts into sound gets the full S1/S2/S3 set — for many of them sound *is* the celebration channel Still Ink can't be.
5. **Nothing ambient, ever.** No loops, no background bed, no sound on route change, hover, slider drag, or XP gain (XP has the ink fill; it does not need a noise). See Finding 8.

**Cost: S** (one settings field + toggle row + the module's internal guards).

## Finding 6 — ADOPT-M1 · Haptics: two pulses, and say the iOS truth out loud

`navigator.vibrate` works on Android Chrome/Firefox and **does not exist in iOS Safari** — there is no web haptics API on iPhone, full stop. Any design that *depends* on a buzz is designing for half the audience; haptics here are pure garnish on moments already confirmed visually and (if opted in) audibly. Exactly two patterns:

- **Seal set:** `vibrate(25)` — one firm 25 ms tap, fired in the same handler, same instant as S1 and the visual set. Tri-modal confirmation of the product's signature act.
- **Boss gate open (first entry):** `vibrate([20, 60, 20])` — knock … knock, matching S4.

**Never** on failure (a buzz on S3's moment would turn the margin note into a scolding — the forgiving tone is a cross-modal rule, not a visual one), never on waypoint chart (S2 stays audio-only; a buzz per level pass trains learners to dread completion), never longer than two pulses. Gating: haptics ride their own `settings.haptics` toggle, **also default off** — nothing sensory in this product is on by default — feature-detected (`"vibrate" in navigator`), wrapped so unsupported platforms silently skip. Haptics are *not* suppressed by reduced-motion (they are a confirmation channel, not movement; for some learners they are the most accessible channel of the three). **Cost: S** (~15 lines + one settings field).

## Finding 7 — ADOPT-M1 (tokens) / ADOPT-FULL (rollout) · Continuity: name the stagger scale, and let the ink continue across the route change

The map → level → lab → seal chain currently has three unrelated timing dialects: Tailwind defaults in components, the doc's per-moment numbers, and inline magic values (160 ms, 240 ms) in labs. Two cheap unifications:

- **A three-value stagger scale, tokenised:** `--stagger-micro: 12ms` (repeating small elements — tokenizer tiles, M-12), `--stagger-item: 40ms` (list-scale reveals — retrieval hits, M-14), `--stagger-ceremony: 120ms` (seals on the Chart, M-20). No other stagger value may be introduced; a stagger that isn't one of these three is a bug, not a choice.
- **The ink continues.** M-09's crossfade (240 ms, `gq-vt-in`) is fine but weightless — the learner teleports. The cheapest continuity device in the catalogue: on level-page mount, the level header's rule draws once with **Trace** (320 ms, `--ease-route`, a `scaleX` on a 2 px rule — no SVG measuring, no layout animation), the same curve and duration as the map's route ink (M-02). The eye reads *the line I was following continued into this page*. Same device, reversed, on return to the map. And M1-9's ink-ring spread during the seal hold should reuse Trace's curve family for its progress ring, so the seal's ink behaves like all other ink. The `layoutId` disc carry (M-09 ruling) remains the FULL-strength version of this idea when Builder D builds the map — this rule-draw is its M1 down payment, not a substitute.

**Cost: S** for tokens + W1 surfaces (Builder A/D waves); **M** to roll across M-12…M-19 as labs land.

## Finding 8 — REJECT-risk · Three sensory ideas that will be proposed and must not ship (+ the trailer stays silent)

1. **Background music / a "focus soundscape."** REJECT. A synthesised loop cheapens within a minute, a licensed track is a cost and a rights surface, autoplay policies make it startle-or-nothing, and the field-journal voice is *quiet* — the Remotion plan already rules the trailer "silent by design"; extend that ruling to the whole product. Silence is this product's audio identity everywhere except the three material sounds.
2. **Per-world sound themes / six world jingles.** REJECT. Sensory identity creep: one instrument (paper/wood/ink) across all worlds is the identity, exactly as there is one spring with a damping ladder rather than six springs. Worlds differ by *degree* (W6's seal stops dead; if anything, W6's S1 could drop the noise layer — same sound, more machined), never by instrument.
3. **Event-inflation sounds** — XP-gain blips, slider ticks, hover ticks, streak chimes. REJECT. Every added sound devalues S1; a sound on XP (the most frequent event in the game) would make the signature moment unremarkable within one session. The three-sound budget in Finding 4 is a hard cap with a one-in-one-out rule.
4. **Trailer exception, ADOPT-FULL:** social platforms autoplay muted, so the Remotion trailer stays silent as specced — but produce **one sound-on variant** for the release post where S1's thock (rendered once to WAV from the Finding 4 recipe, living only in the Remotion workspace, never in the shipped app) lands on the scene-6 seal press. The film should sound like the product at exactly one moment: the press.

**Cost: zero** (rejections) / **S** (the WAV render + variant comp).

---

*— Sound & Motion Craft, Creative Panel Round 2. Will re-check at the preview gate: the sampling sweep running linear at 180 ms on transforms; the Header/Seal spring measured against 380/26/0.9 (and W6's dead stop); Still Ink's 120 ms crossfade visibly present under reduced motion; S1+S2+S3 fired from handlers with sound off by default; the 25 ms seal buzz on Android, and its graceful absence on iPhone.*
