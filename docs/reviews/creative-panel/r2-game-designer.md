# Creative Panel R2 — Game Feel & Systems Design Review: GenAI Quest

**Reviewer lens:** Game feel (juice), moment-to-moment loop, progression systems. Nothing else — pedagogy, art, and code quality are other personas' turf.
**Method:** Mental playtest against the shipped artefacts, not the intentions: `src/engine/` (xp, ranks, unlock, leitner, streak, hints, grades), `src/graders/grade.ts`, `src/labs/` (LabShell, SamplingLab), and every World 1 content JSON (`content/worlds/world-01-foundations/`). Every number below is computed from those files.
**Verdict in one line:** The reward *beats* are well designed and then mis-tuned by small margins — the boss demands a perfect run its own grade ladder says shouldn't be required, the world's final rank sits 20 XP past the world's entire XP supply, and the fork's freedom quietly breaks the opener graph. All fixable with data changes and one-line engine guards. None require new systems.

**Reference numbers used throughout (verified):** W1 XP supply = 780 total (8 levels × 20 lab XP = 160; challenge passXp 50+55+50+55+50+55+50+55 = 420; boss 20 lab + 180 passXp = 200). Opener bonus pool = 7 openers × 5 XP = 35 max. Rank thresholds: Wayfinder 300 · Surveyor 800 · Chartwright 1500 · Atlas Keeper 2300 · Grand Cartographer 3100. Hint costs 10/25/50 (levels), engine boss table 10/25/50/75/100.

---

## Finding 1 — ADOPT-M1 · The W1 boss is a perfect-play wall wearing a graded ladder

**The system:** `boss.json` grades by `set-match` with `allowExtras: false` and **no `minRecall`** — so `gradeSetMatch` defaults `minRecall` to 1. Pass = find **all 5 faults and select zero extras**. One of the five is the symptom-only fault whose surface cue is *designed to mislead* (`fault-pinned-stale-policy`, "Policy v2.3 loaded ✓"). The boss is the sole gate to World 2.

**The problem:** Three contradictions stack at the game's biggest moment.
- The boss's own mastery note promises "C = 3 of 5, B = 4 of 5, A = all 5" — but `gradeForLevel` returns null until the challenge passes, and a pass requires recall 1.0. **C and B are unreachable; every passer is an A.** The ladder that was supposed to separate a scraped pass from a clean survey (R1 Risk 3's whole repair) does not exist at the one encounter where it matters most.
- S is defined as "all 5 with no false selections banked across attempts (the engine reads attempt history)" — the engine stores only an attempt *count* and a max-only `bestScore01`. It cannot read that history. Worse, `passBoss()` force-stamps `bestScore01 = max(state, 1)` on pass, erasing the passing attempt's real score.
- The fail feedback leaks the answer in code-speak: `gradeSetMatch` emits `Missing: fault-pinned-stale-policy.` — a raw internal ID. Rendered as-is, the boss's M-07 annotation moment tells the learner the fault's *name* in developer vocabulary: immersion broken and the hunt short-circuited in one line.
- Bonus defect, same encounter: content authors **4** boss hint tiers; `BOSS_HINT_COSTS` has **5** (10/25/50/75/100). Tier 5 is purchasable for 100 XP and renders nothing — a stuck player pays the game's largest hint price for a blank sheet.

**The fix (parameters):**
1. `boss.json`: add `"minRecall": 0.8` to the boss grader — pass = 4 of 5 faults, zero extras. The one fault of slack is deliberately the symptom-only one: its designed deception should cost grade, not the world unlock.
2. Boss mastery thresholds become `{ B: 0.8, A: 1.0, S: 1.0 }` with A/S separated by extras (below), not recall. Delete the unreachable C band from the boss note.
3. Add one boolean to `LevelState`: `extrasBanked`, set true whenever a graded submission's extras check fails. S = passing attempt at recall 1.0 **and** `extrasBanked === false`. One field, one check in the grade derivation — makes the S promise computable and true.
4. `passBoss()` must record the passing attempt's actual `score01` (remove the force-to-1 stamp) so any future pass-bar change doesn't silently mint A grades.
5. Player rule (boss UI): set-match feedback renders symptom/subsystem language from content, never raw fault IDs; the grader's `Missing: <id>` string is a debug artefact, not UI copy.
6. Align the hint tables: `BOSS_HINT_COSTS = [10, 25, 50, 75]` to match the 4 authored tiers, and add a validator assertion `hints.length === hintCosts(isBoss).length` for every level so the tables can never drift again.

---

## Finding 2 — ADOPT-M1 · Rank thresholds miss the world's reward beats by 20 XP and one lab tick

**The moment:** The boss pass — +200 XP, seal press, fog lift — is the emotional peak of World 1. It should also be the Surveyor rank-up (the design tunes "roughly one promotion per world").

**The problem:** It isn't. Full-clear W1 pays exactly **780 XP**; Surveyor sits at **800**. A player who charts every waypoint and fells the boss lands 20 XP short and gets *no stamp at the peak* — unless they also swept at least 20 of the 35 max opener XP, i.e. the rank-up at the game's biggest beat is contingent on side-quiz performance. The same misalignment repeats at the small end: on the pure spine path the cumulative runs 70 (L1) → 145 (L2) → 220 (L4) → **290** (L5 pass) → crosses 300 only on L6's **+20 lab-completion tick**. The first rank-up of the game fires attached to an automatic-feeling lab tick, mid-level, instead of on a challenge pass the player earned. Rank-ups are the only mid-session "you are becoming someone" beats the game has; both of W1's land in the wrong places.

**The fix (parameters):** Retune two numbers in `ranks.ts`: **Wayfinder 300 → 290** (fires exactly on the L5 challenge pass, spine path) and **Surveyor 800 → 780** (fires on the boss pass itself, for every completer, opener luck irrelevant — opener XP becomes head-start into W2 instead of a gate on W1's celebration). Later thresholds check out against cumulative supply and stay: Chartwright 1500 vs ~1540 after W2, Atlas Keeper 2300 vs ~2340 after W3, Grand Cartographer 3100 vs ~3120 after W4 (plus its all-bosses condition, which is correct and stays). Add a validator assertion for every future world: *cumulative max XP at each world's boss pass ≥ the threshold of the rank that world is tuned to grant* — so W2–W6 content can't repeat this miss silently.

---

## Finding 3 — ADOPT-M1 · The fork broke the opener graph: 3 of 7 openers quiz untaught material

**The system:** Retrieval openers were authored against the old linear order. The fork (M1-16) then made fork levels playable in any order and spine/fork interleavable — `isLevelUnlocked` returns true for every fork waypoint the moment the world opens. Nobody re-checked the opener sources against the new route graph. Verified from the content files:

| Level | Route | Prerequisites | Opener source | Reachable state when opener fires |
|---|---|---|---|---|
| w1-l4 | spine | w1-l2 | **w1-l3 (fork)** | Spine-only player has never seen L3 |
| w1-l7 | fork | w1-l1, w1-l2 | **w1-l6 (spine #5)** | Fork-first player is 3 spine levels away from L6 |
| w1-l8 | fork | w1-l1, w1-l2 | **w1-l7 (fork sibling)** | Any-order fork: L8 may be their first fork pick |

**The problem:** The opener is the first thing that happens in a level. A player who exercises exactly the freedom the fork advertises — "I fancy Scaling Laws first" — is greeted by a graded question on RLHF rankings from a level they haven't played. It never blocks and costs no XP, but the *felt* message at a freely chosen door is "you're behind." That's the worst possible first impression of the fork, delivered in the first 15 minutes, and it's structural: every future world authored spine+fork with linear-order openers inherits it.

**The fix (parameters):**
1. **Validator rule (static, buildable now):** `opener.sourceLevel` must be a transitive prerequisite of the level, or a spine level at-or-before the fork entry point (for W1: w1-l1/w1-l2). The three violations above fail the build until re-sourced.
2. **Re-source the three openers** to the w1-l1/w1-l2 concept pool (`llm-basics`, `next-token-prediction`, `tokens`, `bpe`) — it's deep enough for three more items, and both levels are guaranteed charted before any fork door or L4.
3. **Runtime guard (one condition in the opener slot):** if the opener's source level is not yet `labCompleted`, the opener is *skipped silently* — no question, no box change, no bonus, no "missed" annotation. Belt and braces for any content that slips past the validator in W2–W6.

---

## Finding 4 — ADOPT-M1 · The freeze bank can't cover the absence it exists for

**The system:** `earnFreeze` banks up to **2** freezes. `applyActivityToStreakState` consumes one **only when `gap === 2`** — exactly one missed day.

**The problem:** Miss Friday and Saturday, return Sunday (gap 3) with a full bank of 2 freezes — the streak resets anyway. The most common real absence pattern (a long weekend, a busy two days) defeats the exact mechanic sold as forgiveness, and the second banked freeze is nearly decorative: it only ever helps a miss–return–miss pattern. Players won't read the code; they'll learn "the weather days don't actually protect me" from one Sunday reset, and the expedition log's trust is spent. (Minor companion: at a full bank, a boss pass banks nothing — `freezeBanked: false` exists in the `passBoss` result; make sure the boss-pass UI doesn't claim a freeze it didn't bank.)

**The fix (parameters):** In `streak.ts`, generalise the covered-gap branch: for any `gap ≥ 2`, consume `k = min(gap − 1, freezesBanked)` freezes; the streak survives iff `k === gap − 1`. Each consumed freeze appends its missed date to `freezesUsed` (so M-06 stamps one weather glyph per covered day). Cap stays 2 — a 2-freeze bank now covers up to 2 missed days, which is what players already believe it does. Tests: gap 3 / bank 2 → survives, bank 0; gap 3 / bank 1 → resets; gap 4 / bank 2 → resets.

---

## Finding 5 — ADOPT-M1 · The pass moment has no forward hook, and "one more level" pays a map round-trip tax

**The moment:** Challenge passes. M-08 inks, the seal is pressed, XP lands. Then… the flow ends. M-02's route inking is triggered by *returning to the map*, and Flow 2's sequence is pass → XP → (implicit) navigate back → tap next node → level. The next waypoint is never named at the moment of triumph.

**The problem:** Two extra taps plus a route transition stand between every pass and the next lab — 8 round-trips per world — and the single most motivating piece of information ("what machine do I get to play with next?") is withheld until after the navigation. "One more level" is a decision made in the 2 seconds after a win; right now those 2 seconds contain a back-button. The map ceremony is good — it should be an *invitation*, not a corridor.

**The fix (parameters):** The Press Your Seal end-state (already the hero moment, state already saved) carries the forward pointer on the same plate:
- Spine next: `Next: The Transformer Block — the Switchboard · 5 min` with **[Next waypoint →]** (straight into its lab; the ink draws on the next map visit — M-02's first-load rule already renders charted route as drawn, so nothing is lost) and **[Chart it on the Atlas]** (map, watch the ink draw).
- Fork next: the plate names the decision instead — `Three side-surveys open — any 2 chart the way to the Gatekeeper` — with the same two exits.
Zero engine change; player/map surfacing only. The seal press stays the last *required* interaction; everything after it is one tap in either direction.

---

## Finding 6 — ADOPT-M1 · The fork door moment: 4 open doors, zero guidance, no difficulty signal

**The moment:** L2 passes (~10 minutes in). Four waypoints unlock simultaneously: L4 (spine) and L3, L7, L8 (fork, any order). This is the game's first real decision.

**The problem:** The four doors are informationally identical. `estimatedMinutes` reads 5/5/5/6; nothing marks the spine as the gating route, and nothing signals that L8 (Chinchilla, compute-optimal training) is the deep end while L3 (embeddings & position) is the shallow one. Choice without information isn't agency — it's a coin flip, and a bad first flip (L8 first: the most abstract content in the world, referencing training stages from L7 the player hasn't done) is, after the boss wall, the likeliest early quit in W1. The fork was built to make the player *feel their own competence in the structure* (R1); an unlabelled fork makes them feel the structure's indifference instead.

**The fix (parameters):** Information only — unlock rules untouched.
1. Fork waypoints render with a **suggested survey order**: small mono numerals `1 · 2 · 3` in content order (L3 → L7 → L8), captioned once, on the fork's first appearance: "Surveyor's order — or take them in any order you like."
2. Each fork node carries a **depth chip**: one short content-authored string per fork level (3 strings for W1, e.g. L3 "hands-on · vectors", L7 "story · how models are made", L8 "deep water · scaling maths") plus its `estimatedMinutes`.
3. The spine node after a fork entry carries the route marker: "Route to the Gatekeeper →" — so the gating path is always legible without the fork ever being fenced.

---

## Finding 7 — ADOPT-M1 · Predict-Then-Play has no stake and no memory in M1 — a toll booth until FULL-6

**The system:** 9 committed predictions in W1 (8 levels + boss), all graded by real graders, none paying XP (by design), and — critically — none *remembered* anywhere the player can see. The calibration record ("You called 7/12") that makes the mechanic a game is FULL-6, deferred. Note the shell side isn't built yet either: `LabShell.tsx` and the lab registry contain no prediction pre-state, so the gate lands in the T8/T9 wave — which means the tally can still land *with* it instead of a milestone later.

**The problem:** A gate that costs 10–20 seconds before every lab, whose verdict is shown once in reveal text and then forgotten, degrades from "bet" to "toll" by about L4. Players will start clicking the first plausible option to get to the machine — at which point the gate is pure friction producing garbage data for the future calibration season. The fun of a bet is the *scoreboard*; M1 ships the betting without it.

**The fix (parameters):**
1. **Ship the tally in the same wave as the gate.** Two counters in progress state (predictions committed / predictions correct — or the per-level outcome on `LevelState`), rendered as a persistent strip in the lab header: `Your calls: 3 of 4 · last: you said 0.30 — the wheel said 0.72`. Same strip feeds The Chart. No XP, no grade effect — standing, not currency, exactly like Mastery Grades.
2. **Cap the gate's interaction cost:** MC predictions (L1, L3, L4, L7, boss) are already 1 tap — keep. Numeric predictions (L2, L5, L6, L8) get a coarse-first input: a stepper/slider snapping to 0.05 steps with the exact value typeable — a commit in ≤3 interactions, ≤10 seconds.
3. The reveal stays adjacent to the first manipulation (M1-4 acceptance) — and the strip updates in the same frame as the reveal, so the consequence of the bet is felt before free play begins.

---

## Finding 8 — ADOPT-M1 · Sampling lab: the draws exist, the ghosts don't — the empirical payoff is missing

**The moment:** The Sample button in `SamplingLab.tsx` is W1's most repeatable verb. The lab already tracks `draws[]` and narrates each draw in text ("Sampled: ' river' (p=0.21) · draw 7, seeded — same settings + seed always reproduce this sequence" — good, honest, keep it).

**The problem:** Nothing accumulates *visually*. Each press highlights one token and the distribution sits unchanged; the player never sees the crowd gather on the tall bar — the single most satisfying cause-and-effect loop in World 1, and the moment the concept ("the distribution becomes real by sampling it") becomes felt instead of stated. M1-18's acceptance criterion (ghost markers at 30% opacity, cap 20, ≥10 visible clustering after 10 samples) is unmet in the shipped lab code — grep finds no ghost rendering in `src/labs/sampling/`.

**The fix (parameters):** Render each existing draw as a ghost tick on its token's bar at 30% opacity, newest at full ghost strength, cap **20** (oldest fade out beyond the cap), driven purely from the `draws[]` state the lab already keeps — view-layer only, zero new state, zero new data. Still Ink form is free: the ticks are static marks, not motion. Add a mono counter beside the button: `draws: 7 · ' river' ×3` — the empirical tally in instrument language. This is the cheapest finding in this report and the one players will physically feel first.

---

## Finding 9 — ADOPT-M1 · The return loop is wired at neither end (streak × Leitner)

**The system:** Two session-to-session mechanisms that should feed each other don't touch.
- (a) Streak activity kinds are `lab-attempt` / `challenge-attempt` only; `recordOpenerOutcome` never records activity. In M1 this is masked (openers ride inside levels), but the M2 `/review` page and FULL-9 contracts are being built on this contract *now* — the day they ship, a review-only day (the exact behaviour the Leitner loop exists to produce) will fail to stamp the expedition log, and the player who did their reviews will watch their streak reset for it.
- (b) `dueConcepts()` exists and is deterministic, but nothing surfaces it at session start. Openers appear only from L3 of whatever world the player is in — so a returning player starting a new world sees **no** Leitner pull for that world's first two levels, at precisely the session-start moment when the pull matters.

**The fix (parameters):**
1. One-line engine guard, now: opener/review completion records streak activity (map it to `lab-attempt`, or add `"review"` to `isStreakActivity`) — decide the contract before M2 builds on the wrong one.
2. Atlas header chip, surfacing only: `3 surveys due` = `dueConcepts(p, today).length`, hidden at 0, tapping through to the next opener-bearing level (or `/review` when it lands). The due queue becomes a visible reason to open the app, not a surprise ambush inside someone else's level.

---

## Finding 10 — ADOPT-M1 · L2's "6% tolerance" is secretly exact — and it undercuts the Shortcut's pitch

**The moment:** W1's second challenge (spine position 2, ~minute 10) asks for a token count, target **16**, `tolerancePct: 6`. Six percent of 16 is ±0.96 — so 15 and 17 (each 6.25% off) both fail. The stated contract ("within 6%") is, at this target size, exact-match in a trench coat.

**The problem:** Two felt dishonesties. The beginner who counts 15 by hand has *nearly* understood BPE and is told they're simply wrong, with the tolerance number implying they should have passed. And the Surveyor's Shortcut on the same level sells "zero tolerance: the exact count or nothing" as its harder variant — when the base challenge is already effectively exact, the Shortcut's headline differentiator is thinner than advertised (its real teeth are the unseen sentence and the automatic S, which are enough — but the copy shouldn't claim a gap that isn't there).

**The fix (parameters):** `02-tokens-and-tokenizers.json`: base challenge `tolerancePct: 6 → 7` (±1 token passes: 15–17; ±2 still fails). One integer. The Shortcut stays at 0 and its copy now tells the truth by contrast. General rule for content validation: warn when `tolerancePct` on a numeric target admits no integer other than the target itself (tolerance band < 1 unit) unless the level is a declared shortcut variant.

---

## REJECT-risk register (things I am explicitly NOT asking for)

- **No XP for predictions, no XP penalty for failed openers, no attempt caps anywhere.** Several fixes above would be "easier" with stakes attached to currency; the forgiving economy is a locked constraint and, on the evidence of these files, the right one. Every fix here works through *information, timing, and tuning* — never through punishment.
- **No change to fork unlock freedom.** Findings 3 and 6 add information and guards around the any-order fork; the freedom itself is the feature. Fencing fork levels behind suggested order would re-linearise the map R1 fought to open.
- **No new celebration.** Finding 5 adds a forward pointer to the existing seal plate; the ≤560 ms one-hero-moment budget from the R1 synthesis stands untouched.

*— Game Feel & Systems Designer, Creative Panel R2. The beats are good. Tune the numbers, guard the seams, and let the player feel the machine answer their hand.*
