# Creative Panel — Game Designer Review: GenAI Quest

**Reviewer lens:** Game loop, risk/reward, boss design, unlock pacing.
**Verdict in one line:** The Latent Atlas is a strong *theme* wrapped around a linear syllabus. Right now the map is a menu, XP is a score, and too many bosses are a checklist. All three are fixable without breaking a single hard constraint — and with the full-game build target (48 levels + 6 bosses, 8 labs, Remotion), there is no cost excuse for shipping the timid version.

I am not here to praise the contour lines. I am here to ask: *what does the player decide, what do they risk, and what changes because they played well instead of merely playing?* On the current design, the honest answers are: almost nothing, nothing, and a bar fills.

---

## (1) TOP 5 IDEAS

### 1. The Survey Kit — make XP buy a real, exclusive pre-boss decision

**What:** Before each Gatekeeper Survey, the learner assembles a **Survey Kit: pick 2 of 5 instruments** for that boss, paid for in spendable XP. Each instrument is a real tool inside the boss scenario, not a buff in a tooltip:

- *W3 example:* Reranker Lens (rerank stage is inspectable), Chunk Ruler (boundaries visible numerically), Citation Tracer (grounding links highlighted), Recall Probe (one free recall measurement), Budget Ledger (live token/cost readout).
- You cannot bring all five. Bringing the Lens means *not* bringing the Tracer. That is a decision. That is a game.
- Kit costs scale per world (e.g. 30 XP/instrument in W1, 80 in W6). Unspent XP stays banked. Field notes (hints) remain a separate, competing sink — now XP has *two* real uses pulling against each other, which is what an economy is.

**Where it lands:** New engine work in **T3 (`src/engine/`)** — kit state per boss attempt in `ProgressV1`; **T7 shell / T8 level player** for the pre-boss loadout screen; **T6 content** (and every later world's content task) to declare each boss's 5 instruments in its `config`; **M2-T5 pipeline-debug lab** as the first consumer, then generalised to all 6 bosses in the full build.

**Why it makes the product better:** It kills the #1 disease in this design (see Risk 1). Today XP buys only hints, and hints are *waived free if you're broke* (architecture §7.4) — so XP buys nothing, decides nothing, and cannot even be run out of. The Kit gives XP opportunity cost, gives experts a way to express a read on the scenario ("this failure smells like retrieval, I bring the Probe"), and gives replays a new variable to experiment with. It respects the locks: boss **pass** still unlocks the next world, kit is never required to pass, no attempt caps — a kit-less pass is possible and earns its own respect (see Idea 4).

**Cost: L** — new screen, new save field, per-boss instrument wiring in the lab framework. Worth every hour. This is the economy.

---

### 2. Fork the route — a map with choices, or stop calling it a map

**What:** Break the strict `n → n+1` chain (§7.2) inside each world:

- **Spine + fork pairs:** Of each world's 8 waypoints, 5 are spine (required for boss attempt) and 3 form **fork pairs/triples: chart any 2 of 3 to satisfy the boss gate's lab-complete condition**. The third remains playable, pays XP, and counts toward the world seal — but a learner who already gets embeddings can skip the third chunking variant and *feel* their own competence in the structure.
- **Surveyor's Shortcut:** One waypoint per world gets a second, harder challenge variant on the same lab (tighter deterministic tolerances: e.g. recall ≥ 0.90 *and* cost under a cap, not just "a passing artefact"). Same XP (no farming incentive), but it stamps that waypoint in accent-ink, feeds the mastery grade (Idea 4), and is the *only* way to earn that world's *Faultless/Deep Survey* seal variant.
- The Atlas Index (§8.8) stops being a rendering of a straight line and becomes what the design claims it is: a prerequisite DAG the player actually navigates.

**Where it lands:** **T6 content** for all 6 worlds (fork groupings + shortcut variant per world, declared in content JSON — the schema's `prerequisites` already supports a DAG, the *content* just doesn't use it); **T3 engine** unlock logic (boss gate = spine + fork quota met, not "all labs"); **T8 map** to draw forks as forks.

**Why it makes the product better:** A route you cannot choose is a progress bar with scenery. Forks create the cheapest form of agency in game design — *order and omission* — and they fix pacing for the bimodal audience the benchmark (§6.6) identifies: beginners take the gentle fork, engineers take the shortcut, and neither is forced through the other's game. Placement already respects experts at the world level; this respects them at the level level.

**Cost: L** at full-game scope (48 levels re-authored for fork structure + 6 shortcut variants), **M** for the engine/map change alone. Do the engine change in M1 even if only W1 ships forked — retrofitting unlock logic after W3 content exists will hurt.

---

### 3. Bosses as coupled systems, not fault treasure-hunts

**What:** Keep the planted-fault scenario — it is the best idea in the design (benchmark takeaway 3, Gandalf + Cloud Quest) — but stop grading most bosses as `0/4 faults found`, a counter that invites process-of-elimination clicking. For at least W3, W5, and W6, grade the boss as a **coupled system under simultaneous constraints**:

- **W3 "Fix This Failing RAG Pipeline":** Pass = recall ≥ threshold **and** citation-grounding = 100% **and** cost/query ≤ cap, *simultaneously, on the held-out query set*. Enlarging chunks fixes recall and breaks cost. Aggressive rerank fixes grounding order and breaks latency. There is no sequence of isolated "found it!" moments — there is a system state, and the player tunes it.
- **W5 "Ship It Under Budget":** Same grammar with the Toll Meter machine: cost, TTFT, and eval score as three dials that trade against each other; the pass state is a region, not a checklist.
- **W6 "The Expert Review":** Currently the most quiz-in-a-costume boss on the roster (5 planted errors to spot). Rebuild it as W3/W5's grammar at expert density: a live pipeline artefact the player must *operate and re-configure*, where the 5 errors manifest as coupled symptoms — not a spot-the-mistake worksheet.
- Fault-finding bosses remain right for W1 (3 faults, teaching scale) and W4 (Runaway Agent: cap / allow-list / approval-gate is inherently a coupled safety system — grade it as "agent completes the task *without* any policy breach across the full trace," not fault-by-fault).

**Where it lands:** **T9 labs / the pipeline-debug lab (M2-T5 generalised)** — the scenario runner must support multi-metric deterministic state predicates, not only per-fault booleans; **T6 content** and each world's boss content (metric thresholds are content data, seeded and unit-testable per §7/§12's grader discipline).

**Why it makes the product better:** This is the difference between a boss and a quiz in a Gatekeeper costume. A checklist boss is solved by elimination and forgotten. A coupled-system boss is solved by *understanding the trade-off the world was about* — chunking *is* a recall/cost trade, production *is* a cost/latency/quality trade. The boss should be the concept, at full size. Deterministic grading is preserved (all metrics computed client-side from artefact state); no caps are introduced — you can re-tune forever, you just have to actually get all three dials in the green at once.

**Cost: L** — the scenario runner grows a real state model. This is the single most expensive idea here and the one I would cut almost anything else to protect.

---

### 4. Mastery grades — give replay a purpose that isn't XP farming

**What:** Surface and weaponise the `bestScore01` the engine already stores (§6.2) and currently shows nobody:

- Every challenge and boss gets a visible **survey grade — C / B / A / S** — computed deterministically from artefact quality metrics the graders already produce (recall, cost vs. par, faults remaining, steps used), *not* from attempts or time (no speedrun pressure, no punishment).
- Grade consequences, all cosmetic-or-elective, none gating the main path: grade feeds the **completion card's "3 best lab artefacts"** (already specced in design-system §8.7 — give it real numbers to brag with), the **Deep Survey seal variants** (Idea 2), and unlocks **elective fork content** in the *next* world for A/S surveyors (optional depth, never required depth).
- Replays pay **0 XP** (anti-farming rule in §7.1 stays untouched) but can raise a grade. That is the replay loop: not grinding currency, chasing a better survey of territory you already charted.

**Where it lands:** **T3 engine** (grade derivation from grader output, pure + unit-tested); **T6 content** (per-challenge grade thresholds as data); **T7/T8 shell** (grade shown on waypoint, boss gate, and The Chart); **T10 completion card**.

**Why it makes the product better:** Right now a pass is a pass is a pass — the learner who barely scraped the RAG challenge and the learner who nailed it get identical ink. That flattens all skill signal out of the game and gives a finished world zero pull to return to. Grades restore the signal at zero economy risk: nothing is bought with them, nothing is locked behind them on the spine, they are pure *standing*. Roguelike lesson: players replay for a better run long after they've stopped replaying for currency.

**Cost: M** — the data mostly exists; the work is thresholds, UI surfacing, and seal/card wiring.

---

### 5. Placement as a playable gauntlet, and review as expedition contracts

**What:** Two linked repairs to the game's weakest loops.

**(a) Placement (§7.6):** 12–15 multiple-choice items + 2 mini-labs is a quiz with two lab-shaped garnishes, in a product whose own benchmark calls quiz-assessment the failure mode (§5.2). Invert the ratio for the full build: **placement = 3 truncated Gatekeeper scenarios** (a 2-fault mini-RAG fix, a sampling-distribution repair, an injection-defence configuration), each ~2 minutes, each graded by the real deterministic graders, plus a *small* MC tail (≤6 items) for breadth concepts with no lab. The result screen already itemises proven/not-proven — now most of it is *proven by doing*. An expert who places into W3 should have *fixed something* to get there.

**(b) Review queue (§7.8, Leitner):** As specced it is homework with a 5 XP tip. Reframe the exact same mechanics as **Expedition Contracts**: when concepts come due, the Atlas offers **a choice of 3 contracts** (different worlds/concepts, different micro-challenge shapes, one always being a cross-world contract that mixes an old concept into a current-world lab — the spaced-repetition-in-context the benchmark's takeaway 9 actually recommends). Player picks one; the others expire unpenalised. Same Leitner boxes underneath, same due dates — but the player *chooses their expedition* instead of being assigned drills.

**Where it lands:** **(a) T10 placement UI + T6 content** (`content/placement.json` restructured around scenario items reusing boss/lab components — no new lab code, this is content + plumbing); **(b) M2-T6 review queue** (`src/features/review/`, `src/engine/leitner.ts`) with the contract-choice layer in **T8**.

**Why it makes the product better:** Placement is the first impression for exactly the users most likely to bounce off a quiz — working engineers. And review is currently the only repeat-visit loop besides the streak; giving it a choice architecture turns a retention chore into the daily decision the streak merely timestamps.

**Cost: M** for (a) (reuses existing labs/graders), **M** for (b) (presentation + selection logic over an already-specced system).

---

## (2) TOP 3 RISKS / DUDS IN THE CURRENT DESIGN

### RISK 1 — CRITICAL: The XP economy is fake, and the docs can't even agree on what it's for

Architecture §7.1/§7.4, audited cold:

- XP's **only sink is hints** (10/25/50). If spendable XP < cost, **the hint is given free anyway**. A currency that cannot be refused, cannot block you, and buys one optional thing is not a currency — it's a number that goes up. That is textbook pointsification, the exact failure the benchmark (§5.1) and R2 warn against.
- **Rank is pure decoration, and it's inconsistently specced:** design-system §7 lists **6** Cartographer ranks (Novice Mapper → Grand Cartographer); architecture §7.1 lists **8 different ranks** (Novice → GenAI Architect) with thresholds to 4,500 — roughly the *entire game's* XP supply (~4,500, §7.1), meaning the top rank demands near-total collection while signifying nothing mechanically. Two documents, two rank ladders, zero decisions attached to either.
- **Streak freezes contradict themselves the same way:** design/UX flow 4 earns freezes per world charted *and* per boss; architecture §7.3 says +1 per boss, **bank max 2** — so from W3 onward, earned freezes silently evaporate, and the freeze fires *automatically*, so even this isn't a decision.

**Severity: Critical.** If this ships as-is, every reviewer and every player who thinks for ten seconds will conclude the game layer is paint. Ideas 1 and 4 are the repair. At absolute minimum, reconcile the two rank ladders and the freeze rules into one specced economy before T3 is built — engine code written against contradictory docs is how this becomes permanent.

### RISK 2 — CRITICAL: The map is a menu — a strictly linear chain wearing cartography

§7.2: level *n+1* unlocks when level *n*'s challenge passes. World *n+1* unlocks on boss pass. No branches, no order choices, no optional territory, no risk anywhere in the structure — despite design-system §1 promising a map that is "home, syllabus, and save file in one view" and §8.8 drawing a skill-tree Index with "prerequisites" (plural) that in practice form a single line.

A line of 48 locked doors is a Duolingo path with better typography. The fog, the contour density ramp, the route inking (motion M-02/M-03) are all *presentation* of progression; none of it is *play*. There is no moment in 48 levels where the player looks at the Atlas and *decides where to go* — and a cartography game in which you never choose a route has missed its own metaphor.

**Severity: Critical.** Idea 2 is the repair, and it is deliberately cheap in its minimal form (fork quota in the boss gate). Without it, expect the M1 creative/learner reviews to say "polished course, not a game" — because that will be true.

### RISK 3 — HIGH: Bosses degrade to brute-forceable checklists — unlimited retries + escalating scaffolding + a fault counter = elimination, not mastery

I support the hard constraints: **no attempt caps, no hearts, no XP loss — those stay.** But the current boss design (§7.2, UX Flow 2) combines unlimited attempts with (a) a visible `N/M faults found` counter, (b) symptom lists on failure, and (c) *scaffolding that escalates per attempt* up to a worked similar fault by attempt 3. Together those three convert every boss into a convergent search problem: try things, watch the counter, follow the hints downhill. The player who *understands* the system and the player who *grinds the counter* arrive at the same pass, the same seal, the same unlock — the design cannot tell them apart, so it teaches the second behaviour.

W1's boss (3 faults) is forgivable as a tutorial boss. W6's "Expert Review" as specced — spot 5 planted errors — is a proofreading exercise wearing the final boss's armour, in the world whose content bar is explicitly "challenge a working ML engineer" (M3-T3).

**Severity: High.** The fix is *not* punishment and *not* caps — it's structure: coupled-metric pass states (Idea 3) can't be elimination-grinded because there's no counter to grind, and mastery grades (Idea 4) finally separate the clean survey from the scraped one without ever locking the scraped player out.

---

## (3) WILD CARD — The Gatekeeper Learns: a seeded cross-world Boss Gauntlet as the true endgame

The idea I'd fight for, knowing it's the first thing a cautious roadmap cuts:

**After the W6 boss falls, unlock The Deep Survey — an endless, deterministic, seeded gauntlet in which the six Gatekeeper machines are re-wired *into each other*.**

- A seed (daily seed + free-play seed) deterministically recombines planted faults **across** worlds: the RAG pipeline (W3) is over budget (W5), its agent wrapper (W4) has a missing approval gate, and one retrieved document carries an injection (W6) — graded by the same client-side graders, pass = all coupled constraints green at once (Idea 3's grammar, composed).
- Each gauntlet run is 3 escalating stages drawn from the learner's *own weakest mastery grades* (Idea 4) — the game literally re-surveys the territory you charted worst. Clearing a daily seed stamps that date's seal on the expedition log, giving the streak a *reason* to exist after the curriculum ends.
- The Grand Cartographer rank — whichever ladder survives Risk 1's reconciliation — is earned here, not by collecting 4,500 XP: **first full gauntlet clear.** A title for doing the hardest thing, not for accumulating the most points.
- Remotion earns its keep: the completion card's animated export for a gauntlet clear renders *that run's* route across all six territories — the shareable artefact of a unique run, not a generic certificate.

**Why fight for it:** Every competitor in the benchmark ends when the content ends. GenAI Quest's content *will* end — 48 levels is a weekend-to-a-month — and a learning game with no endgame has a churn cliff built into its finest moment (the W6 pass). The gauntlet costs no new labs, no new art system, no new graders: it is *recombination of assets the full build already ships*, plus a seed system. It converts the whole game from a course you finish into a system you return to master — which is the entire difference between a game and a menu, played out at the scale of the whole product.

**Cost: L**, landing after W6 in the full build (new gauntlet runner over the existing pipeline-debug framework; content = fault-recombination tables). Constraint-clean: deterministic (seeded), no caps on the main path (the gauntlet is post-game), boss-pass unlocks untouched, all motion inherits the existing catalogue and its reduced-motion equivalents.

If the panel funds one extravagance, fund this one. A cartographer's story shouldn't end at the edge of someone else's map — it should end with the map pushing back.

---

*— Game Designer, Creative Panel. Systems first. No fake fun was spared.*
