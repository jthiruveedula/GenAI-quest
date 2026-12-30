# Authoring Guide — writing a GenAI Quest level

A level is **one JSON file**. No code changes, no build-step edits: if the file validates, the game can serve it. This guide walks the schema (`content/schemas/level.schema.json`), the house rules the validator enforces, and a minimal worked example you can copy.

## Where files live

```
content/worlds.json                                  ← world registry (route, boss id, territory)
content/worlds/world-01-foundations/
    01-what-a-language-model-is.json                 ← NN-slug.json, NN = order in world
    ...
    boss.json                                        ← exactly one per world, max order
content/placement.json                               ← placement survey (separate schema)
content/prices.json                                  ← dated price data (separate schema)
```

Register the world in `content/worlds.json` first (id, folder, boss id, territory name, survey question, and — for a forked route — `route`). Level ids are `w<world>-l<n>` (`w1-l3`); the boss is `w<world>-boss`. Slugs are kebab-case and unique across the whole game.

## Anatomy of a level

| Field | What it is |
|---|---|
| `schemaVersion` | `1`. |
| `id`, `worldId`, `slug`, `order` | Identity and position. `order` is unique per world; the boss holds the max `order`. |
| `type` | `"level"` or `"boss"`. |
| `role` | `"spine"` or `"fork"` (forked worlds only — see Forks). Bosses have no role. |
| `forkGroup` | Shared group id on the 3 fork levels of a world (e.g. `w1-fork-a`). Never on spine levels. |
| `title`, `subtitle` | The waypoint name and its one-line survey note. Field-journal voice: short, precise, no hype. |
| `departureLine` | The closing line shown after a pass — what was charted, and what the road leads to next. Fork levels use the side-survey refrain. |
| `epilogue`, `nextWorldTeaser` | Bosses only: the story beat after the seal, and the cliff edge into the next world. |
| `estimatedMinutes` | 3–5 for a level. |
| `difficulty` | `beginner` \| `intermediate` \| `advanced` \| `expert` — non-decreasing within a world. |
| `xpReward` | XP for charting the lab. Challenge pass XP is separate (`challenge.passXp`). World XP supply is checked against rank thresholds — see Validation. |
| `prerequisites` | Level ids, same or earlier world only, acyclic. Boss prerequisites list **spine levels only**. |
| `learningObjectives` | 1–3 measurable objectives ("Compute…", "Explain…", "Diagnose…"). |
| `concept` | The lesson: `{ minutes, blocks[] }` — see Concept blocks. |
| `lab` | The interactive machine: `{ labType, title, instructions, config, completableOffline }`. `labType` must exist in `src/labs/registry.ts`. |
| `challenge` | The graded artefact: `{ prompt, grader, passXp, artefactLabel }` — see Graders. |
| `hints` | The field-note table — see Hints. |
| `goDeeper` | Primary sources — see Sources. |
| `concepts` | Concept tags this level teaches; the Leitner engine schedules review by tag. |
| `status` | `"outline"` while drafting, `"published"` when it ships to learners. |
| `contentVersion` | Bump on every content change. |
| `factCheck` | `{ status: "pending" \| "signed-off", reviewer, date }`. A published level cannot ship in a release build until this is signed off. |

### Concept blocks

`concept.blocks[]` — each block has a `kind`:

- `paragraph` — `{ kind, text }`. The workhorse. Write to the machine metaphor: the concept *is* a machine the learner is about to operate.
- `tryIt` — `{ kind, labAnchor }` — drops the learner into the lab mid-lesson.
- `formula` — `{ kind, latex, caption }`.
- `callout` — `{ kind, variant, text }` — e.g. `variant: "myth"` for myth-busting.
- `code`, `comparison` — code samples and side-by-side contrasts.
- `figure` — `{ kind, figureId, alt, caption }` — `figureId` must exist in the figure registry.

### Inside `lab.config`: prediction, opener, mastery

Three ruled mechanics live in the lab config:

- **`prediction`** (Predict-Then-Play) — every lab opens with one committed prediction, graded by a normal grader spec: `{ id, prompt, grader, reveal, calibrationNote }`. The learner commits *before* the first manipulation; the reveal names what the lab readout will show against their call.
- **`opener`** (retrieval opener, Level 3 onward) — a 60-second micro-challenge on an *earlier* concept, on **new surface data** (never the same sentence/numbers the source level used): `{ id, sourceLevel, xpBonus: 5, prompt, grader, note }`. `sourceLevel` must be a transitive prerequisite or a pre-fork spine level — the validator rejects openers that quiz uncharted material. A miss never blocks the level.
- **`mastery`** — the grade ladder for this level's challenge: `{ metric: "score01", thresholds: { C, B, A, S }, note }`. Defaults when omitted: the engine ladder (S ≥ 0.95, A ≥ 0.85, B ≥ 0.70 of score). The boss pattern sets `A` and `S` equal (e.g. both 1.0) — the engine then separates them by extras: an S additionally requires no false selections banked across attempts. The `note` must say, in learner words, what the metric measures.

## Graders

`challenge.grader` (and prediction/opener graders) use one of six deterministic kinds. Graders are pure functions of the spec and the submission — if your challenge needs a judgement call, redesign it until one of these fits.

| Kind | Spec shape | Pass condition |
|---|---|---|
| `numeric` | `{ kind, target, tolerancePct, unit }` | Answer within tolerance of target. Beware fake tolerances: 6% of 16 is ±0.96 — that's exact-match in disguise. |
| `multiple-choice` | `{ kind, options, correctIndex, explanation }` | Exact option. |
| `sequence-match` | ordered expected sequence | Exact order only. |
| `set-match` | `{ kind, expected[], minRecall, allowExtras, labels }` | Recall ≥ `minRecall` (default 1). `labels` maps item ids → learner-facing names; feedback renders labels, never ids. The picker offers every labelled id, so label at least one wrong option (an id not in `expected`) that the learner can rule out from what is on screen; otherwise ticking everything passes and `set-match-wrong-option` fails validation. The boss uses `minRecall: 0.8, allowExtras: false`. |
| `state-predicate` | checks over the lab's emitted state | The lab must actually emit the checked state paths — coordinate with the lab builder, and prove it with a grader-contract test. |
| `structured-output` | a JSON-Schema subset | Submission validates against the subset. |

Numbers in graders must be *computed*, not estimated: token counts come from the real bundled tokenizer, sampling probabilities from the real softmax maths. If you can't compute it, you can't grade it.

## Hints (field notes)

Fixed tables — the validator enforces both count and cost:

- **Levels:** exactly 3 tiers — 10 / 25 / 50 XP.
- **Bosses:** exactly 4 tiers — 10 / 25 / 50 / 75 XP.

The fading rule (this is the pedagogy, not a style tip):

- **Tier 1** — a nudge: point at the relevant idea from the lesson.
- **Tier 2** — a *worked isomorphic example*: the same move on different numbers/data, with the final step blanked: `⟦ ___ ⟧`.
- **Tier 3** — the learner's *own artefact* with all but the last step completed, last step blanked.

**No hint may contain the graded answer verbatim** — not the token split, not the fault list, not the finished arithmetic. Every tier ≥ 2 must contain a `⟦ ___ ⟧` blank. Hint voice is the previous cartographer's margin notes; the player frames the sheet for you, so just write the notes.

## Forks

A forked world is 5 spine + 3 fork levels. Spine levels run in sequence and carry the boss's core faults. Fork levels are self-contained side surveys: prerequisites point at the fork entry (the last spine level before the fork), each carries a learner-facing fork callout ("Side survey — … the road reaches it without this one…"), and the boss gate is *spine complete + any 2 of 3 fork charted*. The uncharted third stays playable after the boss and still pays XP. A level may also declare a **Surveyor's Shortcut** variant (tighter tolerance, same XP) in its lab config — same lab, harder pass bar, for learners who want the S.

## Bosses

A boss is a level file with `type: "boss"` and a fault-diagnosis challenge:

- The scenario artefact must be **novel** — not a reuse of any level's lab artefact (validator fingerprints them).
- **≥ 1 combination fault** — `kind: "combination"`, with `interactsWith` naming the other faults it compounds with; it must explain a symptom neither fault causes alone.
- **≥ 1 symptom-only fault** — `kind: "symptom-only"`, with a `misleadingCue`: the plausible-looking signal that points at the wrong cause.
- Every fault: `{ id, label, description, sourceLevel, kind, … }` — `sourceLevel` is the in-world level that taught the underlying concept (the spine, for core faults).
- `epilogue` + `nextWorldTeaser` are required reading beats, not decoration: write them.

## Sources (`goDeeper`)

Primary sources only: papers, official docs, official courses, specs (`type`). Each entry: `{ title, authorsOrOrg, year, type, url, note, verifiedOn, status }`.

- `status: "verified"` requires that you opened the source and confirmed it exists and says what the note claims; `verifiedOn` is the date you did it.
- An unconfirmed source (`status: "unconfirmed"`) **cannot appear in a published level** — the release gate rejects it. If you can't verify it, leave it out and file an issue.
- Pin versions where the source has them (e.g. a spec revision date), and prefer the canonical URL.

## Minimal worked example

A complete, valid level — one concept idea, a tokenizer lab, a numeric challenge. Copy it, then make it real.

```json
{
  "schemaVersion": 1,
  "worldId": "world-01",
  "status": "outline",
  "contentVersion": 1,
  "factCheck": { "status": "pending", "reviewer": null, "date": null },
  "id": "w1-l9",
  "slug": "example-pieces-of-text",
  "order": 9,
  "type": "level",
  "role": "spine",
  "title": "Example: Pieces of Text",
  "subtitle": "Models read pieces, not words",
  "departureLine": "You can count the pieces now. Next survey: what the pieces carry.",
  "estimatedMinutes": 4,
  "difficulty": "beginner",
  "xpReward": 60,
  "prerequisites": ["w1-l2"],
  "learningObjectives": [
    "Predict how a tokenizer splits an unfamiliar word into pieces"
  ],
  "concept": {
    "minutes": 3,
    "blocks": [
      {
        "kind": "paragraph",
        "text": "The Sorting Machine does not read words. It reads pieces — the chunks its merge table knows — and an unfamiliar word arrives as several smaller pieces, never as one unknown blob."
      },
      {
        "kind": "callout",
        "variant": "myth",
        "text": "Myth: one word equals one token. Split a long word on the machine and count the pieces."
      }
    ]
  },
  "lab": {
    "labType": "tokenizer",
    "title": "The Sorting Machine — Unfamiliar Words",
    "instructions": "Feed the machine the word 'incomprehensible' and count the pieces it drops.",
    "config": {
      "prediction": {
        "id": "w1-l9-prediction",
        "prompt": "Before you run it: how many pieces will 'incomprehensible' split into?",
        "grader": { "kind": "numeric", "target": 5, "tolerancePct": 0, "unit": "tokens" },
        "reveal": "The readout lists each piece as it falls through its slot.",
        "calibrationNote": "Commit the call first — your calibration record keeps it."
      }
    },
    "completableOffline": true
  },
  "challenge": {
    "prompt": "Using the machine, state how many GPT-2 tokens the word 'incomprehensible' produces.",
    "grader": { "kind": "numeric", "target": 5, "tolerancePct": 0, "unit": "tokens" },
    "passXp": 40,
    "artefactLabel": "Token count for an unfamiliar word"
  },
  "hints": [
    { "tier": 1, "costXp": 10, "text": "Watch which slots the pieces fall through — long words rarely survive whole." },
    { "tier": 2, "costXp": 25, "text": "Worked example on a different word: 'unbelievable' drops as un | believ | able — that is ⟦ ___ ⟧ pieces. Run yours the same way." },
    { "tier": 3, "costXp": 50, "text": "Your word, nearly sorted: in | com | pre | hens | ⟦ ___ ⟧. Count the pieces, including the last one." }
  ],
  "goDeeper": [
    {
      "title": "Language Models are Few-Shot Learners (GPT-3)",
      "authorsOrOrg": "Brown et al.",
      "year": 2020,
      "type": "paper",
      "url": "https://arxiv.org/abs/2005.14165",
      "note": "The GPT-3 paper: autoregressive next-token prediction at scale.",
      "verifiedOn": "2026-12-06",
      "status": "verified"
    }
  ],
  "concepts": ["tokenization"]
}
```

## Validation

Run these before opening a PR — they are the same commands CI runs:

```bash
npm run validate      # schema + every cross-file rule named above
npm run check-links   # goDeeper URLs well-formed and verifiedOn dates fresh
npm run test          # includes grader-contract and content test suites
```

Validation failures print `file → field → rule` and exit non-zero. The rules you'll meet most: `factcheck-gate`, `opener-source-charted`, `fork-role-count`, `boss-fault-combination`, `boss-fault-symptom`, `hints-count`, `hints-cost`, `rank-supply`. When a rule fires, fix the content — never loosen the rule to fit the content without an architecture discussion in `docs/decisions.md`.

Before you mark a level `published`: every number computed from the real tool it describes, every source opened and verified, hints re-read against the fading rule, and `factCheck` ready for a reviewer's sign-off.
