# Creative Panel Round 2 — Orchestrator Synthesis (2026-12-06)

Personas: Cinematic Director (10 findings), Game Feel & Systems (10), Narrative & Level Design (8 + W2–W6 episode skeletons), Sound & Motion Craft (8). Orchestrator rulings below; ADOPT-M1 items are dispatched as fix waves before the shell/labs waves so polish is built in, not bolted on.

## Verified bugs found by the panel (fix immediately, no debate)
1. **Boss pass wall (Game Designer #1):** boss set-match defaults minRecall=1 + allowExtras:false → perfect play required, contradicting the boss's own mastery note (C=3/5). `passBoss()` force-stamps bestScore01=1; S-grade not computable (no extras tracking); fail feedback leaks raw fault IDs; boss hint tier 5 purchasable with NO content. FIX: boss config minRecall 0.8; engine records real score + extrasBanked; hint tables aligned to existing tiers; feedback uses fault labels, never IDs.
2. **Rank thresholds vs XP supply (Game Designer #2):** W1 supply is exactly 780 XP; Surveyor at 800 is unreachable on a clean full clear. FIX: Wayfinder 300→290, Surveyor 800→780; validator assertion: each world's cumulative supply must reach its rank threshold.
3. **Fork broke the opener graph (Game Designer #3):** L4←L3, L7←L6, L8←L7 openers quiz material not yet charted under any-order fork unlock. FIX: validator rule (opener source ∈ transitive prereqs or pre-fork spine), re-source the 3 openers to the L1/L2 pool, runtime skip-guard for uncharted sources.
4. **Sampling lab violates M1-18 (Sound & Motion #1):** width/left animations with ease-out = the banned slot-machine lie. FIX: named motion vocabulary (Settle / Trace / Honest Draw linear 180ms / The Press / The Hand) + CI grep gate banning layout-property animation in labs.
5. **Wrong spring (Sound & Motion #2):** Header spring 320/17 (ζ≈0.47, boingy) vs ruled 380/26. FIX: ruled spring + per-world damping ladder W1 22 → W6 37.
6. **L2 tolerance secretly exact (Game Designer #10):** 6% of 16 = ±0.96 → only exact 16 passes. FIX: 7%.

## ADOPT-M1 (creative, dispatched now)
- Cinematic F1: header gets view-transition-name — the frame holds, only the scene cuts (0 KB).
- Cinematic F2: directional cuts — forward rises, return settles −6px, via data-nav attribute.
- Cinematic F3: boss cold open — the machine runs one visibly faulty cycle before any symptom text.
- Narrative #1: Expedition Brief (3 lines) + one survey question per world + departureLine closing every level (paste-ready copy in the review).
- Narrative #2: boss epilogue + nextWorldTeaser fields, W1 copy supplied.
- Narrative #3: territoryName in worlds.json (Token Coast, Script Terraces…) — the map renders places, not syllabus labels; L1 lab misnamed "Sorting Machine" corrected (that is L2's machine); hint voice aligned to previous-cartographer framing.
- Sound: exactly 3 synthesised sounds (Seal Set / waypoint pencil-tick / fault pencil-scratch), one ~1.2KB WebAudio module, OFF by default, gesture-unlocked; haptics vibrate(25) at seal set where supported.
- Game Designer minors: streak freeze covers gap===2 only → widen per review; due-count visible at session start; Leitner activity feeds streak; fork doors get difficulty signals; pass moment gets a forward hook (no map round-trip tax); calibration strip ships with Predict-Then-Play (pulls FULL-6 forward in strip form only); sampling ghosts view-layer fix (M1-18 completion).

## ADOPT-FULL
- Episode skeletons for Worlds 2–6 (Narrative) — binding for M2 content authoring.
- Reserved 4th sound slot (Sound & Motion) — unassigned until a moment earns it.
- Cinematic ADOPT-FULL item per review (trailer direction beats) — binds the Remotion work at M1-T12/full phase.

## REJECT / risks (per persona registers, upheld)
- Mascots, lore dumps, branching story routes (Narrative register).
- Any sound beyond the 3 ruled moments in M1; autoplay anything.
- Slot-machine easing anywhere, forever (grep-gated).
