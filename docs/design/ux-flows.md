# UX Flows — GenAI Quest

**Owner:** Creative Design Lead · **Companions:** `design-system.md` (components), `motion-design.md` (M-numbers referenced throughout)
**Conventions:** `→` next screen/state · `[M-xx]` = motion moment that fires there (from `motion-design.md`) · every flow is operable by keyboard and screen reader in the same order as the visual flow (the map is a real list in DOM order — see design-system §9).

---

## Flow 1 — First run + placement quiz

```
Landing (the Atlas, all fogged, World 1 coast visible)
  → Two doors, equal weight, no dark pattern:
      [Begin at the Coast]            [Experienced? Challenge a Gatekeeper →]
  → Begin: name-your-mark (optional, skippable — a cartographer's initials
    stamped on the chart; default "Unnamed Cartographer")
  → Waypoint 1.1 opens directly in its LAB (lab-first, R2) [M-09 enter]
  → After 1.1: the Atlas inks its first segment [M-02] and the header
    (rank seal, XP bar, expedition log) is introduced by use, not by tour.
    NO multi-screen onboarding carousel. The product teaches itself by
    being used; a 3-tip coach-mark sequence is the maximum, each dismissible.
```
**Placement path** (designed per the `form-design` skill's branching rules — Creative Skills wiring plan #9):
```
[Challenge a Gatekeeper →] Placement Survey intro: "12–15 questions +
  2 mini-labs. ~8 minutes. You can stop anytime; partial results place
  you at the highest world whose foundations you proved."
  → Diagnostic items (concept checks, artefact-shaped where possible:
    read a distribution, pick the broken chunking, spot the injection)
  → 2 mini-labs (tokenizer prediction; retrieval ranking) — placement is
    partly *performance*, never pure recall (R2 anti-quiz rule)
  → Result screen: "Placed: World 3 — The Vector Archipelago" + what was
    proven / not proven, in mono, itemised
  → The skip is NOT final until the boss falls: worlds 1–2 show as
    "Placed — Gatekeeper unchallenged". Passing a world's boss cold
    stamps it fully charted + the "Challenged the Gatekeeper" seal.
    Failing it costs nothing: the world simply opens for normal play,
    placement kept. (Experts are respected; nobody is punished for trying.)
  → [M-03 fog lift] on every world the placement unlocked.
```
Storage note (R4): first run also surfaces — once, dismissible, never nagged again — the export/install card: "Your chart lives in this browser. Install the app or export your progress file — iPhone browsers can erase saved charts after 7 days away." This is a core feature moment, not a footnote (Safari ITP eviction).

## Flow 2 — World map → level → lab → challenge → boss (the core loop)

```
THE ATLAS (home)
  · sticky header: rank seal · XP bar [M-01 on change] · expedition log [M-06]
  · territories stacked as one landmass; current waypoint pulses [M-09 ambient]
  → tap waypoint → LEVEL screen [M-09: View Transition + layoutId node carry-in]
      1. LAB FIRST — the Anatomy machine for this concept, operable within
         the first viewport [M-12…M-19 per lab]. Framing = ≤2 lines.
         Tier label honest: "Simulated" / "Real model · 23 MB · Load?"
      2. CONCEPT — 3–5 min lesson wrapped around what the learner just did;
         the same machine, now annotated in stages (scroll = build-up of
         parts; reduced motion = all parts present, staged by headings)
      3. CHALLENGE — produce/fix an artefact; deterministic checker
           pass → [M-08 survey completes] → XP [M-01] → route inks on return [M-02]
           fail → [M-07 annotate the fault in place] → retry immediately,
                  field notes offered after 2nd fail (never pushed on 1st)
      4. GO DEEPER — primary sources (papers/official docs), 1–2 per level
  → last waypoint of a world → BOSS GATE screen
      scenario brief: the world's machine, mis-set (planted faults listed
      only as symptoms — "recall dropped, answers cite nothing…")
      [M-11 gate rules draw on entry]
      work the scenario (multi-stage, each fault found = counter ticks
      in mono: 2/4 faults) — field notes available, cost more here
      pass → [M-11 pass sequence: seal stamps, next-world fog lifts M-03]
             → world seal + XP + rank check [M-05 if threshold crossed]
             → optional confetti garnish (boss only, per motion §4)
      fail (checker: faults remain) → which *symptoms* persist are listed;
             no attempt cap, no XP loss, scaffolding tier rises per attempt
             (attempt 2: symptom→subsystem hints; attempt 3: a worked
             similar fault from another world). Boss retries are a
             learning loop, not a wall.
```

## Flow 3 — Failure & retry (applies everywhere)

Principles: no attempt caps, no lives/energy, no XP loss, no red-flash punishment (R2 locks). Failure always returns three things: **what state the artefact is in** (checker output in plain language), **where the fault is annotated** [M-07], **the cheapest next action** (retry / field note / revisit the lab stage — deep-linked to the exact lab control that teaches it). Giving up is a legitimate state: a challenge can be left mid-state; the Atlas marks it "In progress" and the artefact is exactly as left on return (storage module persists lab state per level).

## Flow 4 — Streak & hint economy moments

- **Streak (Expedition log):** first lab *activity* (not login) stamps the day [M-06]. Missed day → weather-day (freeze) auto-applies if available, stamped with its own glyph + caption "Weather day used — log intact"; freezes are earned (1 per world charted, +1 per boss) and **never sold, never purchasable with XP** (selling them would make XP a streak-insurance currency and corrupt both economies). No freeze left → the log shows a gap stamp, plainly, with copy "A gap in the log. Every cartographer has them." — then today's stamp. Nothing breaks; there is nothing to "lose".
- **Hints (Field notes):** offered contextually (after 2nd challenge fail, or on demand from any challenge). Sheet shows 3 tiers with mono XP prices; purchase [M-04: XP bar inks backwards, note unfolds]. Tier 3 (reveal a step) on a boss costs the most and forfeits the *Faultless Survey* seal for that boss — stated on the sheet **before** purchase, in plain text. Seals are the only thing hints can cost beyond XP; XP and unlocks are never at risk.

## Flow 5 — Completion card share (The Chart)

```
Any time from the header (not only at the end): [Your Chart]
  → The Chart assembles [M-20: route draws, seals stamp in sequence]
    showing: personal mini-atlas inked to real progress · rank seal ·
    worlds charted · boss seals · 3 best lab artefacts in mono ·
    expedition days · date
  → Actions: [Download PNG] (1080×1350, canvas-rendered in-browser from
    the layout spec in remotion-plan §4) · [Copy progress JSON] ·
    [Export full progress file] (the R4 backup — same menu, equal dignity)
  → No share-sheet integration in M1 (no analytics, no third-party SDKs —
    spec rule); the PNG goes wherever the learner puts it.
  → Full-completion state (all 6 bosses): the chart's final frame is the
    Grand Cartographer chart — distinct border, all six seals, and the
    animated in-app version plays the complete route end-to-end [M-20
    extended]. Animated MP4/GIF export is backend-later (remotion-plan §4
    states this honestly); the card never promises it in M1 UI copy.
```

---

## Preview package — the Pre-Push Review Gate (Jagadeesh reviews before ANY push)

**Gate rule (orchestrator, 2026-12-06):** nothing is pushed until Jagadeesh has personally reviewed how the site looks and approved. The builders produce this package from the **preview build** (production `build` + `preview`, not dev — PWA/offline behaviour only exists there, per R4), and the orchestrator presents it in one message. All screenshots are taken from the real running build — **no mockups, no Figma substitutes**; if a screen isn't built yet, it is listed as missing, not faked.

### A. Screenshot set (stills) — the identity frames

Each shot in **4 variants: phone 390×844 + desktop 1440×900 × light + dark** (16 images for the core set). Chosen because together they prove the identity: contour terrain, waypoint route, Anatomy machine, stamp grammar, mono instrument data.

| # | Frame | What it must prove |
|---|---|---|
| S1 | **World map (Atlas)** — top of map, Worlds 1–2 visible, W1 partially inked, W2 fogged | Contour terrain, route grammar, fog/lock labelling, header (rank/XP/log) — *the* signature screenshot |
| S2 | **World map scrolled** — W5–W6 fogged territories | Contour density ramp = drawn difficulty; Deep Latent reads as expert territory |
| S3 | **Level 1 lesson+lab** — Tokenizer Sorting Machine mid-operation, readout visible | Anatomy grammar: one lit part (ember slot), truth-matching readout, lab-first layout at 390 px |
| S4 | **Level 1 challenge, one fault annotated** | M-07 in its static end-state: annotation underline + checker note — failure looks kind and precise |
| S5 | **Boss gate** — W1 Gatekeeper, gate drawn, symptom list, fault counter `0/3` | The drama frame: double-rule gate, mis-set machine, mono counter |
| S6 | **Completion card (The Chart)** | Mini-atlas, seals, mono artefacts — the shareable object, both crops (4:5 + 1:1 safe area check) |
| S7 | **Placement result** | "Placed: World 3" + proven/not-proven itemisation — the expert door, respected |
| S8 | **Field-note sheet open** (boss context) | Economy honesty: prices in mono, Faultless-seal forfeiture stated before purchase |

### B. Motion captures (stills lie about motion — these frames ship as short recordings)

For each: a **screen recording (MP4, ≤10 s, ≤3 MB)** from the preview build on a real phone profile, **plus a GIF (≤2 MB, 540 px wide)** for inline chat viewing. Recordings are of the build, not Remotion renders — Remotion pieces are section C and are labelled as renders.

| # | Moment | Why it needs motion |
|---|---|---|
| V1 | **M-02 route inking** after completing Waypoint 1.1 (incl. XP bar M-01) | The signature moment; Jagadeesh must feel the draw timing (320 ms) and the stamp settle |
| V2 | **M-11 boss gate entry → pass → M-03 fog lift** into World 2 (one continuous capture, may be staged with a near-complete save) | The full drama chain, ≤1.4 s of choreography — the game's biggest emotional beat |
| V3 | **M-13 sampling draw** — slider sweep + one sampled token | Proves driven (not played) lab motion and the honest cumulative-marker design |
| V4 | **M-14 embedding retrieval** — query lands, routes draw to hits | The Archipelago moment; also shows the text list twin (accessibility) |
| V5 | **M-05 rank stamp** (staged at threshold) | The only overshoot in the product — he approves the "press vs bounce" feel (motion doc VERIFY note) |
| V6 | **Reduced-motion pass** — V1+V2 repeated with `prefers-reduced-motion` on | Proves reduced motion is a rendering, not an absence: instant states + text confirmations |

### C. Remotion pieces (labelled RENDER, not build captures)

- **Launch trailer** (25 s, MP4 + poster) — per `remotion-plan.md` §1.
- **World 1 stinger** (6 s loop, both themes) — §3 storyboard; W2–W6 stingers join their milestone packages.
- **Animated completion card sample** (4 s) — §4, sample data, labelled as such.

### D. Tap-through preview build

- A **live preview URL** (the Pages preview/staging deploy or `preview` build served for review) that Jagadeesh can open on his phone — the gate is *his hands on it*, not screenshots alone. It carries a **seeded save** (World 1 complete, World 2 boss ready, one freeze available) via an importable progress JSON, so he can reach the boss gate, a rank stamp, and the completion card in under two minutes without playing World 1 first — plus a fresh-profile path for the true first-run.
- The package message lists, in order: preview URL → seeded-save file → S1–S8 → V1–V6 → C renders → **known-gaps list** (anything stubbed, any VERIFY-ON-DEVICE items still open, actual bundle-size number from CI). Approval, changes, or rejection come back from him; **the push waits for that word** (push rule, decisions.md).

**VERIFY-ON-DEVICE (his review is the check):** S3 lab at arm's length in bright light; V1 ink draw smoothness on his iPhone; dark-theme S1 halation. These are listed in the package message so he checks them deliberately, not by luck.
