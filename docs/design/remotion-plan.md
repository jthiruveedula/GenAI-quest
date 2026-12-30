# Remotion Plan — GenAI Quest

**Owner:** Creative Design Lead · **Status:** scope verdict for M1–M3
**The one rule:** Remotion is a **build-time/CI rendering tool only**. It is never imported by the Vite app, never in `package.json` dependencies of the site bundle, and contributes **0 bytes** to the <200 KB initial JS budget. It lives in a separate `docs/video/` workspace folder with its own dependencies, rendered on demand in GitHub Actions (manual `workflow_dispatch`, plus on release tags) — **not on every push** (render time is CI minutes and money-adjacent; see §5). `@remotion/player` is banned from the site bundle entirely (research Bar 5).

**License flag (verified, Creative Skills research):** Remotion is **source-available, not OSI open-source** — free only for organisations of ≤3 people; beyond that a Company License applies. Jagadeesh as solo builder fits the free tier; **if the team ever grows past 3, this must be re-checked before further renders.** Recorded here so nobody discovers it from an invoice.

**M2 renderer bake-off (decided process, not decided outcome):** **HyperFrames** (heygen-com/hyperframes, Apache-2.0, HTML→video, agent-oriented, API-verified in the research doc) is the M2 alternative. At M2 we evaluate Remotion vs HyperFrames and **pick ONE pipeline** — running two video pipelines is refused. Until that decision: **all video assets are designed renderer-agnostically wherever it's cheap** — storyboards are frame/timing tables (not Remotion code), scenes are built from the shared SVG machine components + the shared design-token JSON (§1 asset needs), and no storyboard may depend on a Remotion-only API. Switching renderers should cost a re-implementation of composition glue, not a redesign of any asset.

## 0. Scope verdict

| Asset | Verdict | Milestone |
|---|---|---|
| (a) Launch trailer, 25 s | ✅ **Build** — README hero + repo social preview + portfolio link | M1 (after World 1 is real, so every frame is the actual product) |
| (b) Per-world intro stingers, 6 s each ×6 | ✅ **Build W1 for M1; W2–W6 with their worlds** (M2/M3) — in-app as silent loopable intro on first territory entry, and as README/social cuts | W1 in M1 |
| (c) Animated completion card | ✅ **Build** — rendered **client-side concept, serverless reality check below** (§4): the *animation template* is a Remotion composition, but per-learner rendering cannot happen in CI. Ship the template + a WAAPI/CSS in-browser animated card for learners; use Remotion to render the *generic* animated card for marketing, and per-learner animated export only if a future backend exists (see `docs/backend-options.md`) | Template M1, learner export = in-app animation M1 |
| Anything else (per-level videos, animated lessons) | ❌ **Refused** — lessons are interactive labs, not videos (R2: video-first is the failure mode we're displacing). Remotion never substitutes for a lab. | — |

**Why video at all, then?** Three jobs video does better than runtime code: (1) the README/repo first impression for a portfolio flagship — Jagadeesh's audience is hiring managers and engineers skimming GitHub; (2) social sharing surfaces where our PWA can't run; (3) showing *motion itself* in the pre-push preview package (`ux-flows.md`) before any code ships. All three are marketing/preview surfaces. The product itself stays interactive.

---

## 1. (a) Launch trailer — "Chart the Latent Atlas"

- **Composition ID:** `LaunchTrailer` · **Canvas:** 1920×1080 (16:9) · **fps:** 30 · **Duration:** 750 frames = **25 s**
- **Audio:** silent by design (autoplay-safe everywhere, no music licensing, no caption burden). On-screen mono captions carry the three claims.
- **File budget:** MP4 (H.264, CRF 28, faststart) **≤6 MB**; WebM (VP9) ≤4 MB as the README-preferred embed where supported; **poster:** WebP frame at 3 s, ≤120 KB. GitHub README cannot autoplay-embed MP4 reliably — README uses the poster as a linked image → trailer hosted on the Pages site (`/GenAI-quest/media/trailer.mp4`), plus a ≤8 MB GIF fallback is **refused** (GIF at 1080p is huge and ugly; the poster-link pattern is the honest trade-off).

**Storyboard (scene by scene):**

| # | Time | Scene | Motion (mirrors in-app catalogue) |
|---|---|---|---|
| 1 | 0.0–3.0 s | Blank chart paper, contour lines fade in. Title stamps in: **GENAI QUEST** + micro caption "A field guide to how LLMs actually work" | Stamp grammar (M-05) at trailer scale |
| 2 | 3.0–7.0 s | The Atlas route draws across all six territories; waypoints ink one by one; territory names stamp in mono coordinates | Route draw (M-02), fog on later worlds |
| 3 | 7.0–11.0 s | Tokenizer lab: a sentence tiles into tokens, count readout ticks `14 tokens` | M-12 cascade, real UI capture-style recreation in Remotion (vector, not screen recording — stays crisp and themeable) |
| 4 | 11.0–15.0 s | Sampling visualiser: temperature slider sweeps, bars reshape; a token is drawn | M-13 |
| 5 | 15.0–19.0 s | Vector Archipelago: query point lands, dotted retrieval routes draw to three islands; `cos 0.87` readouts | M-14 |
| 6 | 19.0–22.0 s | Boss gate: double rules draw, seal stamps — "Boss passed. World 4 unlocked." Fog lifts | M-11 + M-03 |
| 7 | 22.0–25.0 s | The Chart (completion card) assembles; final caption strip, mono: "Free · No API key · Works offline · Beginner → Advanced" + URL `jthiruveedula.github.io/GenAI-quest` | M-20; hold last frame ≥1.5 s for screenshot use |

**Asset needs:** the design system's **Anatomy machine components** (§1A of `design-system.md` — the Sorting Machine, Roulette Wheel, Archive Crane etc. as shared SVG source) + contour patterns (one source of truth, imported by both Vite and the renderer), Space Grotesk + mono fonts as local files in `docs/video/assets/`, world accent tokens imported from the same token JSON the app uses. Because scenes are machine components + tokens + timing tables, they are **renderer-agnostic by construction** (see the M2 bake-off note above). **No screen recordings** — everything is vector recreation, so the trailer can be re-rendered when the UI changes and never shows a stale build.
**Static fallback:** poster WebP + the scene-7 final frame as the repo social-preview image (1280×640 crop composition `SocialPreview`, rendered in the same job).

## 2. (b) Per-world intro stingers

- **Composition IDs:** `StingerW1`…`StingerW6` (one parametric composition `WorldStinger` with `world` input prop — **one composition, six renders**; do not hand-build six)
- **Canvas:** 1280×720 · **fps:** 30 · **Duration:** 180 frames = **6 s**, designed as a **seamless loop** (frame 0 == frame 180 state) · **silent**
- **File budget:** MP4 ≤1.2 MB each, WebM ≤800 KB each; six worlds total ≤7 MB on Pages — acceptable as lazy-loaded media (never precached by the service worker; loaded only on first territory entry, `preload="none"`, poster first).
- **In-app use:** plays once, muted + `playsInline`, on first entry to a territory, inside the territory header — with a visible **Skip** and honoured instantly; **never autoplays for a returning learner**; under `prefers-reduced-motion` it is **not loaded at all** — the poster (a static chart frame) shows instead. This is the stinger's reduced-motion equivalent: *the video does not exist* in that rendering.
- **Poster fallback:** WebP ≤80 KB per world (frame ~90, mid-draw), also used as the territory header's static art when video is unsupported/blocked.

**Stinger structure (same 6-beat grammar every world — consistency is the brand):**
1. (0–1 s) Fog/contours of the territory; 2. (1–2.5 s) motif traces itself; 3. (2.5–4 s) route draws through 3 representative waypoints; 4. (4–5 s) world name + number stamps in; 5. (5–6 s) one signature lab glimpse (per world below); 6. loop point — route stays inked, contours breathe back to beat-1 state.

Signature lab glimpse per world: W1 tokenizer tiles · W2 prompt blocks stacking into terraces · W3 retrieval routes between islands · W4 agent loop stations lighting in sequence · W5 gauge needles settling + a trace line · W6 strata layers splitting (LoRA) then merging.

## 3. Fully-worked storyboard — World 1 intro stinger (`StingerW1`, "The Token Coast")

1280×720, 30 fps, 180 frames, silent, loopable. Colours: light-theme chart paper `#FBFAF6` master (dark variant is a re-render with dark tokens — the parametric composition takes `theme` too; **in-app uses the learner's active theme render**, both are rendered in CI, doubling render time for stingers only — accepted, they're 6 s each).

| Frames | Time | Visual | Detail / easing |
|---|---|---|---|
| 0–15 | 0.0–0.5 s | Chart paper `#FBFAF6`; faint contour lines of the Token Coast fade 0→6% ink opacity | Linear fade; compass rose (cursor-needle) ghosted at right edge, 10% opacity |
| 15–30 | 0.5–1.0 s | Coastline path draws left→right (SVG dashoffset, `--ease-route` equivalent in Remotion `interpolate`/`spring` frame math) | Coastline in ink `#191A24` 2 px; first contour set completes |
| 30–55 | 1.0–1.8 s | **Token tiles wash ashore:** 8 rounded tiles, each carrying a token fragment in mono (`"chart"`, `"ing"`, `" the"`, `" lat"`, `"ent"`, `" space"`, `"!"`, `"▁"`) drift from bottom edge to rest along the coastline | Stagger 3 frames/tile; translateY + slight rotate settle; ember accent `#FFB35C` fill, ink text (verified pair 9.76:1) |
| 55–80 | 1.8–2.7 s | A route draws from tile-cluster inland through 3 waypoint discs (numbered 1, 2, 3 in Space Grotesk); each disc inks ember as the route reaches it | Route = M-02 grammar; waypoint 3 ring pulses once (double ring, opacity) |
| 80–105 | 2.7–3.5 s | **Stamp:** "WORLD 1" micro mono, top-left, stamps in (scale 1.5→1, stamp easing, 8 frames) followed by display title "FOUNDATIONS" and flavour line "The Token Coast" in ember ink `#96460A` | Stamp is the world's identity lockup; hold readable ≥1 s total across beats 4–5 |
| 105–140 | 3.5–4.7 s | Signature glimpse: the tiles from beat 2 re-assemble into the full sentence "Charting the latent space!" above a mono readout that counts `0 → 5 words · 8 tokens` (the honest tokenizer lesson in one line: words ≠ tokens) | Count is frame-stepped (integer frames, no blur); tiles snap (4-frame transform) into word groups with ember underlines |
| 140–165 | 4.7–5.5 s | Pull-back: camera scale 1.06→1.0 (transform on the whole scene group — the only "camera" move in any stinger); the next territory's fog edge enters at the right margin, dashed route pointing into it | Establishes the Atlas is bigger than World 1 — the retention hook |
| 165–180 | 5.5–6.0 s | Settle to loop state: title fades to 0, tiles drift 4 px back toward beat-2 rest positions, contours return to 6% | Frame 180 state ≈ frame 15 state (post-fade chart) so the loop seam is invisible in practice; hard cut masked by the title fade |

**Poster:** frame 120 (mid-count readout, title fully stamped) exported as WebP ≤80 KB.
**Reduced-motion/static:** poster only, as specified in §2.
**VERIFY-ON-DEVICE:** stinger decode cost on Moto-G-class Android (720p H.264 should be hardware-decoded; if the preview build shows jank, drop in-app stingers to 960×540 — the composition is parametric in resolution too).

## 4. (c) Animated completion card ("The Chart, in motion")

- **Composition ID:** `ChartCardAnimated` (parametric: takes a learner-result JSON — worlds, seals, XP, rank, top artefacts — as input props)
- **Canvas:** 1080×1350 (4:5) · **fps:** 30 · **Duration:** 120 frames = **4 s**, ends on the exact static card frame (the PNG and the video are the same artefact, two formats) · silent
- **Animation:** route draws across the mini-atlas (M-20 grammar), seals stamp in sequence, rank seal presses last, mono stats count in. No other motion.
- **File budget:** MP4 ≤2 MB, GIF ≤3 MB at 540×675 (half-res — GIF is the universally-embeddable share format; full-res GIF is refused on size).
- **The honest constraint (read before promising this to learners):** Remotion renders where Node runs — CI or a server. A static Pages site **cannot render a personalised MP4 for each learner at share time.** So:
  - **M1 ship:** learners get (i) the static PNG card (canvas-rendered in-browser from the same layout spec) and () the card **animates in-app** with the identical M-20 sequence (WAAPI) when they open it — the *experience* is animated, the *export* is static. 
  - **Marketing:** CI renders `ChartCardAnimated` with a sample result JSON for README/social.
  - **Later (backend-options):** a serverless render endpoint could produce true per-learner MP4/GIF exports; the composition and input-JSON schema are designed now so that upgrade needs no redesign.
- **Static fallback:** the PNG card *is* the fallback, and frame 120 of the composition must pixel-match its layout.

## 5. Render pipeline (GitHub Actions)

- **Workflow:** `.github/workflows/render-media.yml`, `workflow_dispatch` + on `v*` release tags only. Separate job, `docs/video/` workspace, Node + Remotion deps cached (`actions/cache` on `docs/video/node_modules` keyed by lockfile).
- **Renders:** `LaunchTrailer` (MP4+WebM+poster), `SocialPreview` PNG, `WorldStinger` ×6 ×2 themes (12 renders, 6 s each), `ChartCardAnimated` sample. **Estimated CI time: UNCONFIRMED until first run — budget 15–25 min total on standard runners** (Remotion renders are CPU-bound; 1080p30 trailer is the long pole). If it exceeds ~30 min, first lever is rendering stingers at 960×540, second is splitting worlds into a matrix job. **VERIFY on first CI run and record actuals here.**
- **Output handling:** rendered media committed to `public/media/` by the workflow on release tags (or uploaded as a release asset and copied in the deploy job) — the Pages deploy then serves them as ordinary static files. Media is **excluded from the PWA precache** (runtime-fetched, poster-first; see §2).
- **Determinism:** pin Remotion version in `docs/video/package.json`; fonts and tokens are local files — no network fetches at render time beyond dependency install, so renders are reproducible.
- **Cost:** GitHub Actions minutes on a public repo are free at standard rates as of writing — **UNCONFIRMED long-term;** the manual-dispatch design caps exposure regardless: nobody can accidentally render on every push.

## 6. Trade-offs on record

- **Video weight vs. first impression:** ~13 MB of media on Pages total is fine *because* none of it is in the critical path (poster-first, lazy, no precache). The moment any video becomes required for a first paint, this plan is violated — flag it in review.
- **Vector recreation vs. screen recording:** recreation costs Remotion build effort per scene but never goes stale, themes for free, and stays crisp; recordings would be faster to make once and wrong forever after. Chosen: recreation.
- **Two theme renders for stingers:** doubles that render line-item; accepted because a light video inside a dark UI (or vice versa) would break the identity in the most visible moment of each world.
- **Per-learner animated export deferred:** stated plainly in §4 rather than hand-waved — the in-app animated card + static export is the honest M1 scope.
