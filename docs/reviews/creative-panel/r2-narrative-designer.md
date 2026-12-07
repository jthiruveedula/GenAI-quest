# Creative Panel R2 — Narrative & Level Design Review

**Persona:** Narrative & Level Designer (story-driven learning worlds — Monument Valley / Gorogoa school: place *is* the story, told by arrival, not exposition)
**Lens only:** story and place. Through-line, arrival, boss-as-climax, the map as a changing place, episode structure, naming/voice, the emotional arc beginner → Grand Cartographer.
**Read for this review:** `docs/design/` (design-system, ux-flows, motion-design), all 9 World 1 JSONs in `content/worlds/world-01-foundations/`, `content/worlds.json`, round-1 panel + `SYNTHESIS.md`, and the 48-level arc in `docs/research/curriculum-sources.md`.
**Verdict in one line:** the Atlas is a beautiful *map* with no *journey* yet — the geography, machines, and stamp grammar are all story-ready, but nothing in the shipped content ever tells the learner why they are travelling, what changed while they were gone, or what waits over the next ridge. Every fix below is copy and data, not systems.

---

## (a) Findings

### F1 · ADOPT-M1 — The expedition never departs: no through-line is ever stated

World 1 Level 1 opens mid-textbook: *"A language model does one thing, over and over: it reads the text so far and outputs a probability for every token that could come next."* Accurate, well-written — and it could be page one of any course. The design-system promises a cartographer charting hidden geography; the learner is never told that, never given a destination, and no level ever points at the next one. A through-line a learner *feels* needs exactly three cheap things, all content-only:

1. **An Expedition Brief** on the first-run/map (3 lines, shown once, living thereafter as the map header's subtitle):
   > "Someone built a machine that talks. No one has a complete map of how it works — the territory is real, but most of it is uncharted.
   > You're the cartographer. Six territories, one route: chart each machine as you find it, prove each survey at its Gatekeeper, and ink the atlas yourself.
   > Every Grand Cartographer started as a Novice Mapper with an empty chart. This one is yours."
2. **One survey question per world**, rendered on the territory header — the question the whole world answers. W1: *"What is this thing, really?"* (Skeletons in part (b) carry the other five.)
3. **A `departureLine`** — one sentence at the end of every level that names what the next waypoint *is for*. Pattern + W1 examples (authors write the rest to this pattern):
   - L1 → L2: "The dial weighs *pieces* of text. Next survey: what the pieces are."
   - L5 → L6: "The bench decides what the machine can see. The dial decides what it says. Next: how the choosing works."
   - Fork levels depart sideways, honestly: "Side survey complete. The coast road is still there — the chart is wider now."

*Accept:* W1 ships with the brief, the W1 survey question, and 9 departure lines; `departureLine` is an optional level field (no engine change — the player renders it if present); W2–6 authoring checklist requires all three.

### F2 · ADOPT-M1 — The territory names — the product's best place-writing — never reach the learner

`design-system.md` §3 names six places a learner could love: **The Token Coast, The Script Terraces, The Vector Archipelago, The Toolworks Highlands, The Observatory Plateau, The Deep Latent**. `content/worlds.json` — the data the app actually renders — calls them "Foundations", "Prompting", "Embeddings & RAG", with subtitles that are topic lists ("LLMs, Tokens, Context, Sampling"). The flavour was designed, locked, and then dropped at the data layer. A cropped screenshot should name the world (M1-19's postcard test); right now the *text* can't.

*Fix (one data field, zero design work):* add `territoryName` to each world in `worlds.json`, values copied verbatim from design-system §3. Render order flips: territory name is the header, the syllabus title becomes the subtitle — "The Token Coast — Foundations". Same fix for boss screens: the Gatekeeper is always *of* somewhere ("Gatekeeper of the Token Coast").

### F3 · ADOPT-M1 — Three voices compete; the journal voice was promised, the textbook voice shipped

The design-system (§1) locks the voice: "field-journal, not hype. Short, precise, second person." What shipped is three different registers:

- **Concept blocks** = good textbook (third-person, expository). Fine prose, wrong narrator — nobody is *there*.
- **The boss** suddenly re-casts the learner: *"Work like a diagnostician."* A diagnostician is a different profession from the cartographer the learner has been for eight levels, at the exact moment identity should pay off.
- **Field notes (hints)** are defined in design-system §2 as *"a margin note from a previous cartographer"* — the product's one built-in companion character — but the actual W1 hint copy is anonymous tutor voice ("Count pieces, not words."). The previous cartographer never speaks.

Concrete rewrites (facts unchanged in all three):

**L1 opening block** — current: *"A language model does one thing, over and over: it reads the text so far and outputs a probability for every token that could come next."*
→ *"First survey note. The machine in front of you does exactly one thing, over and over: it reads the text so far, and puts a probability on every token that could come next. Everything in this atlas — all six territories — is built on that one motion. Learn to read the dial, and the territory starts to make sense."*

**Boss method line** — current: *"Work like a diagnostician: check the dials…, check the bench…, check the wrapper…, check the ledger…"*
→ *"Survey it like a chart that's wrong. Walk the dials (how the next token is chosen), the bench (what's stuffed into the window, and what's pinned to it), the wrapper (what a retry re-sends), and the ledger (how the bill was counted). Four grounds, five faults — and one fault only exists where two grounds collide."*

**Hint-sheet frame** (one UI string above every field note; no hint rewrites needed — this also carries M1-14's required honesty sentence):
→ *"Field notes — margin notes left by the cartographer who surveyed this route before you. They cost XP. They never lower your rank."*

**One naming fault inside F3:** L1's lab is titled **"The Sorting Machine — First Look"**, but the Sorting Machine is the *tokenizer's* machine (cast sheet, design-system §1A) and belongs to L2. L1's lab shows next-token probabilities — a different instrument, currently unnamed, so the learner meets the wrong machine first and the right one twice. Rename L1's lab **"The Next-Token Dial — First Look"** and add the Dial to the cast sheet as the prologue instrument (it is what L6's Roulette Wheel spins — say so in L6's framing, one line, and two labs become one remembered place).

### F4 · ADOPT-M1 — The boss is the best story in World 1, and it has no ending

HelpDesk-1 is the only place W1 becomes a *story*: a named machine, three complainants (customers, agents, finance), a mystery with a misleading dashboard. The five-fault design (incl. the combination fault and the symptom-only stale-policy fault) is a genuine climax. Then the learner finds all five faults — and gets a seal and a fog lift. The bot's fate is never reported. A climax without a resolution beat teaches the learner that bosses are exams, not rescues. Cheapest payoff in the whole product: two short fields on every boss.

**`epilogue`** (what changed in the world because you came) — W1 copy, ready to ship:
> "HelpDesk-1, one week later. Answers quote Policy v2.3 — the current one. The busy-day bill spikes are gone; the ledger counts tokens, not characters. The bot didn't get smarter. Its chart got corrected."

**`nextWorldTeaser`** (the cliff edge — one line, always a *place and a rumour*, never a syllabus):
> "Word comes down the coast road: in the Script Terraces, people steer machines like this one with nothing but well-built instructions. Next survey: how."

*Accept:* W1 boss carries both fields; both are **required fields in the boss authoring checklist for W2–6** (recommend the validator grow a warning for a boss missing either — enforcement belongs to the validation owner, the requirement is recorded here).

### F5 · ADOPT-M1 (callout text) / ADOPT-FULL (marginalia) — Fork levels read as optional homework, and their machines repeat

The fork structure (M1-16) is mechanically sound, but narratively the fork levels (L3 Embeddings, L7 Three Stages, L7/L8's labs) *recycle the Sorting Machine/tokenizer* and are framed as content you may skip. In a survey story, a fork should feel like a **side survey that widens the chart** — and the uncharted third fork level should whisper, not disappear.

- **M1, text only:** rewrite the three W1 fork callouts to survey language. Pattern: *"Side survey — the coast road reaches the Gatekeeper without it. Chart it and the map is wider here; skip it and the route still runs."*
- **FULL:** give each fork level a **margin note** — one line of chart marginalia earned on completion ("From the Three Stages survey: a bot quotes last month's policy because behaviour is laid down in layers — and old layers show through."). Margin notes collect on The Chart as a **Marginalia** strip (extends M1-11's generative card with the learner's *route choices*, not just their lab data) and the boss epilogue may quote one if charted. Nothing gates on them; they are the collectible reason the third fork level exists. This is also the honest answer to "why chart 8 of 8 when 7 opens the gate."

### F6 · ADOPT-FULL — The map records state, not journey

The Atlas shows charted / current / locked — a syllabus with good manners. But a place becomes *yours* by the marks you left in it. M1-11 already makes The Chart generative from real lab artefacts; extend the same principle *mid-journey*: each waypoint's detail sheet carries one **field mark** — the artefact the learner actually made there (their strangest token split from L2, their L6 "You vs. The Model" bet and its outcome, their L5 bench load). One artefact per level, chosen from data the graders already produce; no new screens (node detail + Chart marginalia only). A returning learner should be able to re-read their own expedition from the map alone. Without this, the map is a progress bar with terrain; with it, it's a journal.

### F7 · REJECT-risk — Three temptations to refuse while authoring Worlds 2–6

1. **A named companion/mascot guide.** The obvious patch for "no through-line" — and banned by design-system §10 (generic mascot) and by the Anatomy grammar (words stay out of the drawing). It is also unnecessary: F3's previous-cartographer margin voice *is* the companion — present everywhere, never drawn, never cute. Do not let any world introduce a character who explains things.
2. **Lore-dump cold opens.** FULL-10's episode format will tempt authors to open worlds with plot. The synthesis already ruled stingers play *after* the first lab interaction (§2.4), and lab-first is a hard lock: the Story episode is defined as *"what just happened to you"* — the machine's behaviour retold — not backstory, factions, or history of the territory. Cap for authors: if a Story episode introduces a proper noun that isn't a machine, a place, or the learner, cut it.
3. **Branching narrative choices** (pick a faction, choose an ending, reorder the route by story decision). They break the fork-quota engine, deterministic grading, placement bands, and the map-as-save-file — four systems — to buy a story shape this product doesn't need. Narrative choice in GenAI Quest lives *inside labs* (which artefact you build, which bet you place), never in route structure.

### F8 · ADOPT-FULL — The arc's last beat: the finished atlas needs an ending, and the ending is re-surveying

The emotional arc is well-shaped until its final metre: W6's boss makes the learner a peer (judging someone else's chart — see skeleton), the Gauntlet (FULL-1) earns Grand Cartographer, the Chart completes. Then — nothing says what it *means*. W6's motion identity is zero-overshoot precision (synthesis §2.7); its copy should match: no fanfare, one true sentence. Post-Gauntlet final Chart state carries the closing line:

> "The map is finished. The territory isn't — the machine will change, and this atlas will go out of date.
> That's the job. Grand Cartographers aren't the ones who finished the map. They're the ones who keep re-surveying it."

This also resolves the one identity wobble in the ladder: the learner is addressed as a cartographer from screen one but holds the rank "Novice Mapper" — F1's brief already stitches it ("Every Grand Cartographer started as a Novice Mapper"), so the ladder reads as grades of one profession. Do not rename ranks (locked, synthesis §2.1); the stitch is copy, and F1 carries it.

---

## (b) Episode skeletons — Worlds 2–6

*Format per FULL-10: every level = Lab episode (ends on a discovery) → Story episode ("what just happened to you") → Challenge episode. Each skeleton gives authors: the world's survey question, the cold open (first lab, first discovery), the turn (where the world complicates), the boss as climax, and the cliff edge (the boss's `nextWorldTeaser`, per F4). Authoring caps from F7 apply throughout: no new proper nouns, Story episodes retell behaviour only.*

### World 2 — Prompting · **The Script Terraces**
- **Survey question:** *"If the machine only follows the text it's given — who is actually steering?"*
- **Cold open (L1, Anatomy of a Prompt):** the learner hands the terrace machine a scroll where instructions and data are tangled; it obediently follows the *wrong* lines. Discovery: the machine can't tell your orders from your paperwork — the terraces exist to separate them.
- **Turn (L4–L5, CoT → Self-Consistency):** one instruction becomes many paths. The learner watches the machine show its work, then vote against itself — the terraces fork, and the lesson lands: a prompt is not a spell, it's an experiment you design.
- **Boss climax — Rescue the Invoice Extractor:** a clerk-machine failing at a real job, in public, with numbers that don't add up. The learner rebuilds its instructions into a tested specification (few-shot + schema + decomposition + validation loop) — the first boss whose victory is *a document that holds*.
- **Cliff edge:** "Your instructions work — on documents you've already seen. Down in the Archipelago, the answers aren't in the prompt at all. They have to be *fetched*."

### World 3 — Embeddings & RAG · **The Vector Archipelago**
- **Survey question:** *"How does a machine keep a library it can actually find things in?"*
- **Cold open (L1, What an Embedding Is):** first touch of the Star Plotter — the learner pins words and watches meaning become *distance*. Discovery: the machine's geography is real, measurable, and not ours — near means *similar*, never *true*.
- **Turn (L4 Chunking → L7 Reranking/HyDE):** the archive fights back. The right island exists, but the Guillotine cut the scroll through its table, and the Crane lifts the wrong pile; the learner draws a *fake* map (HyDE) to find a real island, and the Lighthouse learns to say which scrolls earn their place.
- **Boss climax — Fix This Failing RAG Pipeline:** the coupled boss (FULL-3): recall, grounding, and cost-per-query must all hold *at once* on a held-out set — no single dial saves it. Victory state is a lighthouse that either cites its scroll or stays silent.
- **Cliff edge:** "The archive answers well when asked one question at a time. In the Highlands, nobody asks once — the machine keeps going, and acts on what it finds."

### World 4 — Agents & Tools · **The Toolworks Highlands**
- **Survey question:** *"What changes when the machine can act while you're not watching?"*
- **Cold open (L1, The Loop):** the learner starts the Workshop Loop and watches the workpiece travel bench to bench — Plan, Tool, Observation — and come around again. Discovery: everything before this world answered; this one *does*.
- **Turn (L4 Reflexion → L6 Memory):** the loop fails, writes itself a note, and does better — moving. Then memory makes it personal: what it keeps, what it silently drops (summarisation is lossy), and who decided. The Highlands are where the atlas stops being safe.
- **Boss climax — The Runaway Research Agent:** the only boss where the machine is *moving during the survey* — 40 paid tool calls, an unapproved email. The learner doesn't fix answers; they install the gates (step/cost caps, allow-list, approval) and the loop completes *inside* them. Control, not correctness, is the climax.
- **Cliff edge:** "One agent, tamed. Now picture ten thousand, answering everyone at once, all day. Who watches the dials?"

### World 5 — Production · **The Observatory Plateau**
- **Survey question:** *"How do you know it's working — really, at scale, on a Tuesday?"*
- **Cold open (L1, Evals First):** the learner builds a 30-case golden set and runs a demo that 'works' — and watches it fail. Discovery: on the Plateau, *seems fine* is not a measurement, and every later level is an instrument for replacing it.
- **Turn (L2 LLM-as-Judge → L5/L6 Cost & Latency):** the instruments disagree. The judge is biased toward long answers; the Toll Meter's drum spins; the second hand lags. The learner learns the Plateau's real skill: never trust a single dial — calibrate, cross-check, date-stamp.
- **Boss climax — Ship It Under Budget:** three dials traded at once (cost 8× over, p95 14 s, evals dropped after a model swap). The artefact the learner submits is a *trade-off table they must defend* — the first boss whose product is a decision, which is what production work actually is.
- **Cliff edge:** "The Observatory keeps the machine honest from the outside. But the machine itself can be rebuilt — smaller, sharper, stranger. The Deep Latent is where cartographers open the casing."

### World 6 — Advanced · **The Deep Latent**
- **Survey question:** *"When you can rebuild the machine itself — what should you change, and what will it cost you?"*
- **Cold open (L1, Fine-Tuning vs Prompting vs RAG):** the learner is handed three levers and one problem each lever fails at. Discovery: there is no best tool — only the right *layer* (instructions, knowledge, behaviour), and choosing wrong is the expensive mistake this whole atlas has been training them not to make.
- **Turn (L3 Quantization → L4 Attention Internals):** the survey goes *inside* the W1 machines — the Switchboard returns, opened up (MHA/MQA/GQA, FlashAttention); the map folds into strata and compressed charts. W1's coastline was the surface; this is the same territory, surveyed at depth. (Authors: call the Switchboard by name — the callback is the payoff for six worlds of place-memory.)
- **Boss climax — The Expert Review:** a peer's production design doc, five confident errors planted (LoRA math, INT4 memory, "FlashAttention is approximate", "fine-tune to add facts", "delimiters stop injection"). The learner no longer fixes a machine — they *judge a chart*, citing sources. The rank is made visible: this is what a Grand Cartographer does.
- **Cliff edge (the map's edge — points off the atlas, per F8):** "Beyond this line the chart is blank, because the territory is still being made. The Gauntlet is open. The re-surveying starts whenever you do."

---

## Cheap-now checklist for World 1 (all copy/data, no systems)

1. Expedition Brief + W1 survey question on the map/first run (F1).
2. `territoryName` in `worlds.json`, header render order flipped (F2).
3. L1 opening-block rewrite; boss method-line rewrite; hint-sheet frame string (F3).
4. L1 lab renamed "The Next-Token Dial — First Look"; cast sheet gains the Dial (F3).
5. Boss `epilogue` + `nextWorldTeaser` — copy supplied in F4, paste-ready.
6. Three fork callouts reworded to the side-survey pattern (F5).

*— Narrative & Level Design, Creative Panel Round 2. My lens was story and place only; economy, motion, and pedagogy questions in these findings defer to their owning personas.*
