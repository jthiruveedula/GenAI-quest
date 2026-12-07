# Creative Panel Round 3 — The Built Product

**Reviewers:** Cinematic Director (Persona A) · Game Feel & Systems Designer (Persona B)
**Read:** the shipped code, not the design docs — `src/pages/LevelPlayerPage.tsx`, `src/pages/BossPlayerPage.tsx`, `src/components/player/*` (PressYourSeal, BossArtefact, PlateFrame, HintSheet, OpenerSlot), `src/styles/tokens.css`, `src/routes/MapHome.tsx` / `WorldPage.tsx`, `src/sound/sound.ts` call sites, `src/engine/ranks.ts` + `hints.ts`, and all 9 World 1 content JSONs (XP figures below are computed from the files, not the docs).
**Scope note:** the known P0 render-loop at the player/lab seam is being fixed in parallel and is excluded from judgement, per the brief — everything below is design intent and shipped behaviour.

---

## Persona A — Cinematic Director

### What landed (the direction survived contact with the build)

- **F1 — the header holds the frame.** `tokens.css` gives the header `view-transition-name: gq-header` with `animation: none` on both snapshots. The desk stays; only the scene cuts. Exactly as directed, 0 KB.
- **F2 — cuts have direction.** `gq-vt-in` (rise) vs `gq-vt-in-back` (settle from −6 px) selected by `html[data-nav="back"]`, including the popstate path. Forward and return journeys now read differently.
- **F3 — the boss cold open exists and is staged correctly.** `BossArtefact` runs the faulty cycle *before* any brief text (`phase: "cycle" | "brief"`, brief gated on `onColdOpenDone`), it is skippable, and under reduced motion the machine is shown mid-fault statically — the evidence survives, the performance doesn't.
- **The seal is shot as directed.** `PressYourSeal`: 400 ms hold, descent tracking the pointer 1:1 (The Hand, no easing), per-world Press spring on set, Still Ink stepped-quarter ring under reduced motion, sound + haptics fired from the set handler only. The sound module's three recipes are wired at exactly the three ruled moments (seal set, waypoint charted, fault annotated) and nowhere else.

### Findings

**A1 · ADOPT-M1 — F6 never landed: dark theme is still a re-palette, not a re-lighting.**
`.contour::before` in `tokens.css` is one fixed rule for both themes: the same `#888` stroke at `opacity: 0.07`. There is no `--contour-opacity` token anywhere in the shipped CSS (the shell wave's own report flagged F6 as not implemented, and the built tree confirms it). On deep chart `#0D0E15` that 7% mid-grey sits relatively brighter against its ground than on paper — the texture steps forward and the chart reads chalkboard, the exact failure F6 predicted. Fix is the one already specced: `--contour-opacity: 0.07` light / `0.045` dark, consumed by `.contour::before`, judged on the preview package's dark still. Cost: one token, one line.

**A2 · ADOPT-M1 — F4 never landed: no establishing shot on the map.**
`MapHome.tsx` contains no scroll anchoring at all (no `scrollIntoView`, no session-framing logic). A returning learner whose current waypoint sits in World 3 lands wherever browser scroll restoration leaves them — the film starts on the wrong reel. The R2 spec is unchanged and cheap: session-first mount only, anchor the current waypoint into the upper third with `behavior: "instant"`, only when restored scroll is at the top and the waypoint is off-screen; intra-session returns keep the learner's own scroll position. Cost S, no motion involved.

**A3 · ADOPT-M1 — F7 half-landed: the PlateFrame has a lower-third, but the level page never uses it for the prediction.**
The `caption` slot exists in `PlateFrame` and the boss page uses it — for the lab *title*. On `LevelPlayerPage` the lab's `PlateFrame` is rendered with **no caption at all**, and Predict-Then-Play lives inside `LabShell` as a gate panel above the machine controls: a form above the picture, which is precisely the composition F7 argued against. The documentary lower-third — prediction question in mono across the frame's bottom band, asked *over* the machine — is one prop away: pass the level's prediction prompt into the existing `caption` slot on the level page and let LabShell's gate render as the band's content. On 390 px, if the band shrinks the machine below silhouette legibility, the band sits directly under the frame, still attached — never above it.

**A4 · ADOPT-M1 — The cold open runs at the wrong tempo: 5 beats × 160 ms ≈ 800 ms.**
`BossArtefact` stages its faults at `CYCLE_BEAT_MS = 160` across ~5 beats. Two problems in opposite directions: the total (~800 ms) *exceeds* the ≤560 ms one-hero-moment budget it was supposed to inherit from the gate border, and 160 ms per beat is *too fast to read* — temperature spin, bench overflow, and the retry counter tick land faster than a first-time viewer can name any one of them, which was F3's stated legibility test. Pick one honest resolution before the preview gate: either trim to 3 beats inside 560 ms (drop the retry tick — it repeats in the brief), or formally re-budget the cold open as a *scene* rather than the hero moment (beats at 320–400 ms, ~1.6 s total) and spend the hero budget on the seal that follows. What not to do is split the difference. Judge the choice in the V2 capture: can a first-time viewer name the fault from the cycle alone?

**A5 · ADOPT-FULL — There is no stinger or trailer surface in the built product at all.**
No `remotion/` directory, no stinger component, no poster asset exists in the tree. F5's re-timed storyboard and F8's intertitle dressing therefore have nothing to attach to, and F8's in-app half (PlateFrame presentation, paper fade, poster painted before the fade) is the kind of ruling that quietly lapses if it isn't built alongside the first render. This is already ADOPT-FULL by plan — the finding is narrower: when the first stinger render lands, the F8 container work must land in the *same* wave, or the stinger will ship as an inline video in the territory header (the ad-unit look F8 rejected) and never get re-dressed.

**A6 · REJECT-risk — Do not "fix" A4 by making the cold open longer *and* mandatory.**
The tempting response to a too-fast cold open is a slower, unskippable one. Reject it in advance: the cycle's skip affordance and the reduced-motion static form are what make the scene honest. Any tempo fix keeps tap-to-skip and Still Ink exactly as shipped.

---

## Persona B — Game Feel & Systems Designer

### The simulated World 1 run (computed from the shipped content + engine)

XP supply, from the JSONs: spine L1 70 · L2 75 · L4 75 · L5 70 · L6 75 = **365**; fork L3 70 · L7 70 · L8 75 = **215**; boss **200**. Levels + boss = **780**. Openers: 7 (L3–L8 + boss) × 5 XP = **+35** ceiling → **815** maximum.

| Run | XP at boss pass | Rank event |
|---|---|---|
| Spine-first, no fork detours | L1 70 → L2 145 → L4 220 → **L5 290 = Wayfinder, exactly on the threshold** | Rank-up lands on a challenge pass, as intended |
| Minimum legal clear (spine + any 2 fork + boss) | 705–715 (+ up to 30 opener XP) | **No rank-up at the finale** — 35–75 XP short of Surveyor |
| Full clear (all 8 levels + boss) | 780 (+ openers → up to 815) | **Surveyor fires exactly on the boss pass** |

The R2 retune worked: Wayfinder lands mid-world on a real beat, Surveyor is the finale's prize, and hints are safe — purchases deduct from *spendable* XP only (`hints.ts`: "never `lifetimeXp`"), so no hint purchase can ever cost a rank. The waiver rule (broke learners get the hint free, tier still consumed) is the right kind of invisible mercy.

### Findings

**B1 · ADOPT-M1 — The minimum-route finisher ends 35–75 XP short of Surveyor with no signpost to the missing piece.**
A learner who plays the gate exactly as taught — spine + 2 of 3 fork — finishes World 1 at 705–745 lifetime XP. Surveyor (780) is one uncharted side survey away, but nothing on the boss-pass surface, the epilogue, or The Chart says so. The third fork level silently becomes the rank, and the learner has no way to know the game is asking them back. This is the cheapest high-value line in M1: on the boss-pass/epilogue surface, render the rank-progress state — "Surveyor: 745 / 780 — one side survey remains uncharted" — using the engine's existing rank data. The pull exists in the numbers; it just isn't spoken.

**B2 · ADOPT-M1 — The opener→concept mapping the Leitner loop depends on is improvised, not authored.**
Openers are the daily-return engine, but which Leitner concept an opener's outcome is recorded against is decided by a deterministic fallback in the player layer (a due source-level tag, else the first tracked tag — flagged as unspecified by the T8 builder and still unspecified in content). If the recorded concept isn't the concept the opener actually quizzed, boxes promote/demote the wrong memory and the +5 XP rhythm stays honest while the *spacing* quietly rots. Fix at the source: an authored `conceptTag` on each opener in content (one field × 7 openers in W1), a validator rule that it names a concept the source level teaches, and the player records against exactly that. Small now; a data-migration headache if Worlds 2–6 author 40 more openers without it.

**B3 · ADOPT-M1 — The seal's tap bypass makes the signature verb the optional path.**
`PressYourSeal` binds `onClick={complete}` alongside the 400 ms hold, and the copy advertises the two as equals: "Press and hold — or just tap." A plain click (and keyboard Enter, which fires click) sets the seal instantly — no descent, no ring fill, no moment. The hold is the product's signature interaction; as shipped, the fastest and most discoverable path skips it, so for most learners the ceremony will be the exception. Keep the tap for accessibility — but make it a *compressed* press, not an instant set: tap plays the descent + ring over ~150 ms and then sets, and the copy demotes to a footnote ("tap works too"). The ritual stays the default experience; the accommodation stays one gesture away.

**B4 · ADOPT-FULL — XP is a single lump at the end of each level; there is no mid-level tick.**
Every level pays its whole 70/75 on the challenge pass. The lab — where the learner actually spends most of the level's minutes — pays nothing separable: lab charting is recorded, the state feeds the challenge, and the only XP event of the level is the final one. A three-minute breeze and a twenty-minute struggle pay identically, and a learner mid-lab has had no reward signal since the previous level's seal. Splitting `xpReward` into a lab-chart tick (e.g. 15) + challenge remainder would give every level a two-beat rhythm — but it must be ADOPT-FULL, not M1: the 780 full-clear total is load-bearing (Surveyor sits exactly on it), so any split must be a pure partition of the existing numbers, re-verified against the rank-supply assertion, and that re-verification belongs with the Worlds 2–6 balancing pass, not the M1 gate.

**B5 · ADOPT-M1 — Fork choice is well-labelled and badly differentiated.**
The World page fork rows do their job on paper — minutes, XP, difficulty, subtitle all shown, gate maths stated plainly ("any 2 needed"). But the three branches pay 70 / 70 / 75, carry near-identical framing, and the one piece of content written to sell the choice — the fork callout — does not reach the row: what the learner actually compares is three subtitles. The decision the fork exists to create ("which of these do I *want*?") collapses into "which two are shortest?" Give each fork row its one-line *payoff* — what this side survey lets you do that the others don't (L3: "see inside a token"; L7: "know why the model obeys"; L8: "predict what bigger buys") — authored in content next to the existing callout, rendered as the row's second line. The numbers can stay flat; the *reasons* must differ.

**B6 · REJECT-risk — No new XP sources in World 1. None.**
With Surveyor welded to the exact 780 full-clear supply, any well-meaning addition — streak-day bonus, seal-press bonus, login XP, a +10 for the Level 0 playground — silently devalues the finale's rank or forces a threshold move, and the rank-supply validator will (correctly) make it look like a content bug. The economy's tightness is the design. New rewards in W1 must be non-XP: grades, ghosts, chart detail, the B1 signpost. Proposals that pay XP into W1 should be rejected on sight until the Worlds 2–6 balancing pass re-opens the whole ladder at once.

---

*— Creative Panel Round 3. Re-check at the preview gate: A1 in the dark still (is the texture quieter than the light frame?), A4 in the boss capture (can a first-time viewer name the fault?), B1 by playing the minimum legal route and reading the boss-pass surface (does the game ask you back?).*
