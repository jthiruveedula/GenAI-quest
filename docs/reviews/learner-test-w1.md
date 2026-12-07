# Learner Playtest — World 1 (The Token Coast)

**Tester persona:** bright beginner. No prior ML knowledge beyond what this world teaches.
**Method:** for every level, in play order, I read the lesson cold, attempted the prediction, opener, lab and challenge using *only* what the lesson (and earlier levels) taught, then audited the hints tier by tier. Every grader target was recomputed by hand. Play order followed the route as a real learner meets it: L1 → L2 → fork choice (L3/L7/L8) interleaved with the spine L4 → L5 → L6 → boss, then the placement trials.

**Headline:** World 1 is completable end-to-end with zero hard blockers — every challenge is passable from taught material plus hints. But the flagship prediction in L6 demands maths the lesson never teaches, the L2 lesson body prints its own challenge answer, L4 tests an exact sequence it never lists, and one placement gate contradicts L6's teaching. Details and ranked fixes below.

---

## Per-level log

### L1 — What a Language Model Actually Is (spine, ~5 min)

- **Prediction:** "which candidate does the model rate MOST likely?" — fair. The lab distribution is visible (sat 0.42) and the lesson taught "most likely ≠ certain". A novice can answer from the lesson alone.
- **Challenge:** P(' sat down') = 0.50 × 0.20 = 0.10, ±5%. **Taught** — the chain rule is stated in prose and as a formula, and learning objective 2 names exactly this skill. Clean first challenge.
- **Ambiguity (minor):** the lab's dial says P(' sat') = 0.42 after 'The cat', but the challenge says "a model assigns P(' sat') = 0.50". A novice *will* hunt the lab for the 0.50 and wonder if they're misreading the dial. One clause ("a different model run…") would kill the confusion.
- **Hints:** Tier 1 points at the rule. Tier 2 is a proper faded worked example (0.4 × 0.5 = ⟦ ___ ⟧). Tier 3 hands over both numbers with only the final product blanked — generous but consistent with the faded design. No verbatim leak of the answer 0.10 anywhere.
- **Quit risk:** very low. Good on-ramp. The notation P(x_t | x_<t) looks scary for ~10 seconds but is immediately glossed in plain words.

### L2 — Tokens & Tokenizers (spine, ~5 min)

- **Prediction:** 'Tokenizers do not read words.' = 7 tokens, ±10% (only the integer 7 passes). Fair — the lab teaches you to run the machine and the split is shown on reveal.
- **Challenge:** count tokens in the challenge sentence (target 16, ±7% → 15–17 pass). Taught and tool-supported ("Using the lab's GPT-2 tokenizer…"). **But see Major #2:** the lesson's own myth callout states *"The challenge sentence below has 13 words and 16 tokens."* The answer is printed in the lesson body, before the challenge. A novice who reads carefully never has to tokenize anything.
- **Surveyor's Shortcut:** exact count (18), 0% tolerance, clearly labelled optional and never required. Fair as an opt-in flex.
- **Hints:** Tier 1 fine. Tier 2's worked example uses the sentence 'The policy was buried in the middle.' and states it "splits into 8 pieces" — **that exact sentence is L5's retrieval opener, whose answer is 8** (see Minor #1). Tier 3 prints the challenge sentence's full split with only the count blanked — by design at 50 XP, but combined with the callout leak the challenge has no teeth left.
- **Quit risk:** low. Predicting splits is genuinely fun; the emoji/French examples land.

### L3 — Embeddings & Position (fork, ~5 min)

- **Opener (from L2):** 'incomprehensible' = exactly 5 tokens, **0% tolerance**. The split (in | com | pre | hens | ible) is guessable from the 'unbelievable' pattern, but "hens" inside "prehensible" is not obvious, and there is no partial credit. If the tokenizer tool is at hand during the opener this is fine; as a naked 60-second recall item it's a coin-flip. Non-blocking (5 XP bonus), so minor — but it *feels* unfair, and feel matters at level 3.
- **Prediction:** position OFF → can the input tell the two sentences apart? Directly taught ("a bag: identical tokens give identical vectors"). Fair.
- **Challenge:** state-predicate — leave the lab with position added, same token → different vectors, order swap changes input. The lesson teaches all three facts and the lab instructions name the switch to flip. Fair and satisfying: the challenge *is* the concept.
- **Ambiguity (minor):** the lab is titled "The Sorting Machine — From Pieces to Numbers" — the same machine name as L2's lab, different mode. And hint Tier 2 says "both benches hold the same three vectors" — *bench* is L5's workbench metaphor, which a fork-first learner hasn't met yet (L3 unlocks straight off L2).
- **Hints:** Tier 2's worked pair ('cat chases mouse') is a genuine isomorphic example with the last call blanked (⟦ identical / different ⟧). Tier 3 confirms two of three checks and blanks the third. Faded pattern intact, no leak.
- **Quit risk:** low. The RoPE/ALiBi warning callout is honest but is the first "the real world is messier" moment; it lands as texture, not overload.

### L4 — The Transformer Block, Gently (spine, claimed 5 min)

- **This is the world's difficulty spike and its biggest quit risk.** New vocabulary arrives in a pile: query/key/value, projected subspace, softmax saturation, √d_k, causal mask, layer normalisation. The formula is shown but a novice cannot *use* it — and doesn't need to, which raises the question of why it's load-bearing in the middle of the level.
- **Prediction:** "which stage is the ONLY one where tokens exchange information?" — taught almost verbatim. Fair.
- **Opener (from L1):** 0.30 × 0.40 = 0.12, ±5%. Taught in L1, fair retrieval.
- **Challenge (see Major #3):** order five stages exactly — token + position embedding → masked self-attention → first residual + layer norm → feed-forward network → second residual + layer norm — sequence-match, no substitutions. **The lesson never lists this order.** It says blocks do "two jobs in turn", that residuals and norm sit "around both jobs", and the learning objective recites the order — but no concept block ever presents the sequence as a sequence. A novice must assemble it from prose, then guess that "token + position embedding" is stage 1 (imported from L3) and that each wrap is "residual + layer norm" in that internal order (post-norm is assumed, never stated). Hints rescue it — Tier 2 gives the encoder skeleton, Tier 3 gives four of the five stages — but unaided this is an inference puzzle dressed as recall.
- **Hints:** good faded structure; Tier 2's "the step your order is missing sits at ⟦ the start / the end ⟧" is a fair final nudge.
- **Quit risk:** **highest in the world.** A novice who bounces off the density here hits it right after the fork, with L5/L6 still ahead. The 5-minute estimate is not honest for this level — 10–15 minutes for a true beginner.

### L5 — Context Windows & Memory (spine, ~5 min)

- **Prediction:** 4,096 − 300 − 1,200 − 2,000 = 596, ±2%. Taught (same shape as the lab), fair.
- **Opener (from L2):** 'The policy was buried in the middle.' = 8, 0% tolerance — and L2's Tier-2 hint already told me this sentence "splits into 8 pieces". Free 5 XP for anyone who bought that hint; a leak across levels (Minor #1).
- **Challenge:** 8,192 − 640 − 3,800 − 2,950 = 802, ±2%. Taught — indeed, these are the *identical numbers* to the lab's own bench, so the lab readout effectively walks you through the challenge. Acceptable teaching design (the prediction used fresh numbers), but the challenge adds nothing beyond the lab.
- **Objective mismatch (minor):** objective 2 promises "Predict lost-in-the-middle failures from the U-shaped position bias" — the concept teaches it well, and then *nothing ever asks about it*. The only graded items are two subtractions. A novice leaves able to budget a window but untested on the level's most interesting idea.
- **Hints:** clean. Tier 2 is a true faded example (1,000 − 250 − 450 = ⟦ ___ ⟧); Tier 3 writes out the full subtraction with the result blanked.
- **Quit risk:** low. The workbench metaphor carries the level.

### L6 — Sampling: Temperature, Top-k, Top-p (spine, ~5 min)

- **Opener (from L5):** 2,048 − 500 − 900 − 400 = 248, ±2%. Taught, fair.
- **Prediction — the flagship bet (see Major #1):** "A distribution at temperature 1 gives four candidates probabilities 0.50, 0.25, 0.15, 0.10. You drop the temperature to 0.5. What probability does the TOP candidate end up with?" (target 0.72, ±5%). **This is not derivable from the lesson.** The lesson teaches temperature as "divides the *logits* by T before the softmax" — a qualitative sharpen/flatten story. The prediction hands me *probabilities*, and converting them requires knowing the p^(1/T)-and-renormalise bridge (square each probability at T = 0.5, divide by the sum 0.345 → ≈ 0.72). That bridge appears nowhere in the lesson; it is only revealed *after* committing ("at T = 0.5 each probability is squared before normalising"). As a novice I guessed ~0.65 and felt cheated — the one prediction the game itself calls "the season's flagship bet" is the one it never taught me to make.
- **Challenge:** state-predicate with the pass bands printed in the prompt itself ("temperature at most 0.3… at least 0.8, top-p at least 0.9"). Fully taught, fully fair — the concept gives the reasoning, the prompt gives the thresholds.
- **Hints:** Tier 2's invoice example (temperature 0.1, top-p 0.85) is a good faded analogue. Tier 3 confirms both temperatures as "inside its band ✓" and blanks only top-p — heavy help, but that's what 50 XP is for.
- **Quit risk:** moderate, concentrated entirely in the prediction. The calibration framing ("most learners are most wrong exactly when most confident") softens it rhetorically, but being wrong because the method was withheld feels different from being wrong because your intuition was off.

### L7 — Pretraining, Fine-tuning, RLHF (fork, ~5 min)

- **Prediction:** "which artefact must already exist before PPO can begin?" → a trained reward model. Taught explicitly. Fair.
- **Opener (from L2):** 'Machines read pieces; people read words.' = exactly 9, **0% tolerance**. The split (Mach | ines | …) is a guess — "Machines" could plausibly split Mach|in|es or Machine|s to a novice eye. Same zero-tolerance-opener complaint as L3 (Minor #2).
- **Challenge:** order pretraining → SFT → reward model training → PPO. **Taught in exactly this order**, in prose, with dependencies explained. The fairest sequence challenge in the world — the contrast with L4 shows L4's problem is the lesson, not the format.
- **Lab mismatch (minor):** the tryIt anchor is named "order-the-stages" but the lab is a tokenize-three-snippets exercise; the ordering only happens in the challenge. Harmless, but the lab feels like a tokenizer rerun in a level whose idea is a pipeline.
- **Hints:** Tier 1 (dependencies) is the right nudge. Tier 2's kitchen analogy muddles it — "the icing needs a baked cake, and the cake needs batter — so batter comes first even though it is served last" — batter is not "served last", and mapping icing/cake/batter onto RM/PPO/SFT takes more work than the ordering itself. Tier 3 gives three of four steps; fine.
- **Quit risk:** low.

### L8 — Scaling Laws (fork, claimed 6 min)

- **Prediction:** 3B params × 20 tokens/param = 60B tokens, ±10%. Taught explicitly, fair.
- **Challenge:** 7 × 20 = 140B, ±10%. Also taught — but it is *the identical move the prediction just made me do* (3 × 20, then 7 × 20). The prediction gives away the challenge's entire method minutes before it; the challenge tests nothing new (Minor #3).
- **Opener (from L1):** MC on the generation loop. Taught, fair, a nice callback.
- **Objective mismatch (minor):** objective 1 is "Read a log-log loss curve" — no curve is ever read; the lab (anchor "read-the-curve", mode "data-scale") counts corpus tokens. The lab instructions also introduce C ≈ 6·N·D, which no prediction, opener or challenge ever uses. Loose ends a novice notices: "will the curve be on the test?" It isn't, anywhere.
- **Hints:** clean faded ladder (2 × 20 example, then 7 × 20 with the product blanked).
- **Quit risk:** low. The Chinchilla story is the most narratively satisfying concept in the fork.

### Boss — The Broken Chatbot Budget (claimed 12 min)

Gate: spine complete + any 2 of 3 forks. Pass: **4 of 5 faults, zero false selections** (minRecall 0.8, allowExtras false).

- **What's fair:** every fault's concept is taught on the *spine* (temperature → L6, overflow → L5, char-pricing → L2, retry storm → L6×L5, stale policy → L5), so the fork choice never gates boss knowledge. The pass bar honestly allows missing the hardest fault. The challenge prompt warns in plain language: *"Select only faults you can stand behind — a false selection fails the report."* The prediction (which area doubled the bill → billing estimator; 11,800 estimated vs 23,900 actual) is answerable from the intro plus pipeline state, and its explanation cleanly separates the doubling from the busy-day spikes.
- **The hard fault is hard for the wrong reason (Major #6):** the pinned-stale-policy fault requires inferring a *pinned cached copy at the top of the bench* — a mechanism L5 never teaches (L5 teaches bench capacity, KV cache as inference machinery, and lost-in-the-middle; it never teaches application-level pinning/caching of context content). The boss intro scaffolds it with one phrase ("what's pinned to it"), and its evidence overlaps the overflow fault's evidence — both rest on the policy sitting in "the truncated middle". A novice can plausibly read the pipeline state and see *one* bench fault where the grader wants two. Because the bar is 4-of-5, this costs the top grade rather than the pass — acceptable design, but it should be a conscious choice, not an accident.
- **Hints break the world's own rules (Major #5):** levels use faded hints throughout. The boss has *four* tiers, and Tier 3 (50 XP) simply lists faults 1–4 with checkmarks — no blanks, no worked example, the answers verbatim. Tier 4 (75 XP) then walks to the fifth ("compare two version numbers… the pinned copy is ⟦ the current policy / last month's policy ⟧"). For 125 XP of the 200 XP reward, the entire boss is solved by the hint sheet. Either the boss is a diagnosis exercise or it isn't; right now it's a diagnosis exercise with a priced answer key, unlike every level before it.
- **Ambiguity (minor):** the intro says the bill "spikes on busy days" *and* "landed at more than double the estimate" — two different phenomena pointing at two different faults. The prediction forces you to separate them before you've inspected anything. Defensible as a bet, but a novice can reasonably read the doubling as the retry storm's fault too.
- **Quit risk:** low for passing (4-of-5 with honest warnings), moderate for the all-5 grade — the fifth fault's inference gap plus zero-extras severity will make perfectionists re-submit and bleed XP on hints.

### Placement trials

Placement is for learners with prior knowledge, so gates for Worlds 3–6 legitimately test things World 1 never taught (retrieval chunk selection, agent-loop order, per-request cost maths — I verified the cost target: (1,850 × $3 + 320 × $15) / 1M × 1,000 = $10.35 ✓). Two findings still matter for a World-1 graduate using placement to skip World 2:

- **Major #4 — the sampling gate contradicts L6.** p-gate-sampling demands, for "a prompt-driven summariser that must never invent facts": temperature ≤ 0.3 **AND top-p ≥ 0.9**. L6 taught top-p as the tail fence and set top-p ≥ 0.9 as the *brainstorming* requirement ("set so the tail survives"). A learner who internalised L6 will set the summariser's top-p *low* — and fail a gate whose band demands minScore01 = 1.0 perfection. Nothing in World 1 teaches "top-p 0.9 is still conservative". The gate tests the opposite of the lesson's framing.
- **Minor:** p-gate-tokenizer requires the *exact* count (0% tolerance) for 'The chef's knife gleamed beneath café lights.' — an apostrophe name and "café", the two hardest tokenisation cases in the whole world, as the World-2 gate. Fair if the tokenizer tool is usable inside the trial (the prompt implies it is: "Using the GPT-2 tokenizer…"); brutal as naked recall.
- The six screen-only MC items are all fair and all taught (tokens, temperature-0 non-guarantee, few-shot, cosine, tool-calling, judge bias) — the last three preview later worlds honestly without gating on them.

---

## Session rhythm — could a real person finish World 1 in satisfying sittings?

Yes — in **three** sittings, not the two the estimates imply:

1. **Sitting 1 (~35 min):** L1 + L2 + one fork level. The L1→L2 arc is tight, and the fork choice right after L2 is a well-placed moment of agency.
2. **Sitting 2 (~45 min):** L4 + L5 + L6. The spine's heavy third. L4's density lands better with L5's friendlier metaphor right after it.
3. **Sitting 3 (~30 min):** remaining fork level(s) + boss. The boss deserves its own sitting and gets one naturally.

Total realistic time is **~90–120 minutes + boss**, against ~52 minutes of stated estimates. L4 (claimed 5 min) is a 10–15 minute level for a true novice; L6 and L8 (claimed 5–6) run long too. The estimates won't make anyone quit, but the gap is noticeable by L4.

Structural notes:

- The **difficulty curve spikes at L4** (intermediate, densest prose, least explicit teaching of its own challenge) between two beginner levels and a friendly L5. It's the single most likely abandonment point in the world.
- The **verbatim calibration note** ("You vs. The Model: commit your call before you touch the machine… most learners are most wrong exactly when most confident") appears word-for-word in all eight levels and the boss. By L3 it's wallpaper; by L6 it reads as filler. Shorten or vary it after its first full appearance.
- **Zero-tolerance openers** (L3, L7, boss excluded — boss's is exact subtraction, which is fine) are the only recurring "that felt rigged" moments in an otherwise fair economy. They're non-blocking, but they're also the *first* graded thing in their levels, so they set the emotional tone.
- The fork boilerplate callout is identical in L3/L7/L8 — fine once, skippable thereafter; the identical departure line on all three fork levels ("Side survey complete…") has the same effect.

---

## Ranked fix list

### Blockers (0)

None. Every level and the boss can be completed using taught material plus the hint system. The issues below cost fairness, trust, or completion *rates* — not completability.

### Major (6)

1. **L6 flagship prediction demands untaught maths.** The lesson teaches temperature on logits, qualitatively; the prediction requires renormalising probabilities by p^(1/T) (0.50² / 0.345 ≈ 0.72), a bridge that appears only in the post-commit reveal. *Fix:* teach the bridge in the concept (one worked line: "at T = 0.5, square and renormalise") or change the prediction to a qualitative call (which candidate gains most / does the top probability rise above 0.7?).
2. **L2 lesson body leaks its challenge answer.** Myth callout: *"The challenge sentence below has 13 words and 16 tokens."* — the graded answer (16), printed before the challenge. *Fix:* make the callout about a different sentence, or state the word count only.
3. **L4 challenge tests an exact 5-stage sequence the lesson never lists.** The order exists only in the learning objective; the concept blocks describe the parts without ever sequencing them, and post-norm wrap order is assumed, not stated. *Fix:* add one explicit ordered walkthrough block ("One token's journey, in order: …") to the concept — L7 proves the format works when the lesson actually teaches the order.
4. **Placement sampling gate contradicts L6's teaching.** p-gate-sampling requires top-p ≥ 0.9 for a "must never invent facts" summariser, at a perfect-score band, while L6 frames top-p ≥ 0.9 as the open/brainstorm setting. A learner applying the lesson fails the gate. *Fix:* drop the top-p check for the factual station (mirror L6's own challenge, which constrains only factual temperature), or teach the nuance in L6.
5. **Boss hints abandon the faded-hint pattern.** Tier 3 lists faults 1–4 verbatim with checkmarks; Tier 4 all but names fault 5. 125 XP buys the complete answer key, unlike every level's blanked-final-step design. *Fix:* rewrite boss Tier 3/4 in the faded style — confirm at most two faults outright and blank the decisive step on the rest.
6. **Boss fault boundaries overlap, and the fifth fault's mechanism is untaught.** Overflow and pinned-stale-policy both rest on the policy sitting in the truncated middle, and "pinning a cached copy to the bench" is a mechanism L5 never teaches (one scaffolding phrase in the boss intro only). With zero-extras grading, one ambiguous read can fail an otherwise correct report — or cost the fifth fault to a learner who merged the two bench faults into one. *Fix:* give the stale-policy fault one piece of evidence that doesn't overlap overflow (e.g. a packer config line showing the pin), and add one sentence about pinned/cached context content to L5.

### Minor (9)

1. **Cross-level leak:** L2's Tier-2 hint states 'The policy was buried in the middle.' "splits into 8 pieces" — that sentence is L5's opener, answer 8. Change the hint's example sentence.
2. **Zero-tolerance openers on unseen words** (L3 'incomprehensible' = 5; L7 'Machines read pieces; people read words.' = 9) are guesswork unless the tokenizer is usable mid-opener. Give ±1 tolerance, or guarantee tool access during openers.
3. **L8 prediction = L8 challenge.** Same computation (3 × 20, then 7 × 20). Change the prediction to a different move (e.g. read a ratio off the Gopher/Chinchilla table) so the challenge still tests something.
4. **Unassessed objectives:** L5's lost-in-the-middle objective and L8's log-log-curve objective are taught but never practised or graded; L8's lab introduces C ≈ 6·N·D and never uses it. Add one graded item each, or trim the objectives.
5. **L1 lab/challenge number mismatch:** dial shows P(' sat') = 0.42, challenge uses 0.50 with no signpost. Add "a different model" phrasing to the challenge.
6. **L3 uses L5's metaphor early:** hint Tier 2's "both benches" precedes the workbench level on the fork path; L3's lab also reuses L2's "Sorting Machine" name for a different mode. Rename one, reword the other.
7. **L7's lab doesn't do what its anchor says:** tryIt anchor "order-the-stages", actual lab = tokenize three snippets. Either rename the anchor or add a lightweight ordering interaction to the lab.
8. **L7 Tier-2 kitchen analogy muddles its point** ("batter comes first even though it is served last"). Replace with a direct dependency example in-domain.
9. **Time estimates and repeated boilerplate:** L4/L6/L8 estimates are roughly half the real novice time; the calibration note and fork callout repeat verbatim world-wide. Adjust estimates (L4 → 10–12 min) and shorten repeated text after first use.

---

## What is genuinely good (keep)

- The faded-hint system in the *levels* is the best thing here: Tier 2 is always an isomorphic worked example, Tier 3 the learner's own artefact one step from done. It teaches while rescuing.
- L7's sequence challenge is the model L4 should copy: teach the order in prose, then test the order.
- The boss gate design — spine-only knowledge, 4-of-5 bar, explicit "a false selection fails the report" warning — is honest about its own severity.
- Predictions and openers use fresh surface data almost everywhere; with the exceptions flagged above, nothing graded is a copy-paste of a lab answer.
- L2's myth callout (minus the leak), L5's workbench, and L8's Chinchilla story make abstract ideas stick. The voice is consistent and the cartography framing never gets in the way of the content.
