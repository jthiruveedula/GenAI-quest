# Creative Skills Deep Search — GenAI Quest
**Creative Skills Orchestrator · 2026-12-06 (America/Chicago)**
Method: Muse skill catalog searched directly (5 query angles) + SKILL.md files read; external repos **opened or API-verified** (GitHub API: stars/license/pushed_at) before recommendation; anything unopened = UNCONFIRMED. Adoption bar applied to trending candidates: **(1)** specific creative value for GenAI Quest, **(2)** permissive license (MIT/Apache/BSD), **(3)** maintained ≤6 months, **(4)** secure/reputable/auditable, no phone-home in shipped site, **(5)** fits static Pages + <200KB initial JS (code-split counts) + mobile + reduced-motion. Fail any bar → reject list with reason.
**Credit rule (applies to all "take useful"):** patterns/code are adopted only where the license permits, with attribution in the repo's `NOTICE`/credits file and a source link in the PR description.

---

## Lane 1 — Muse skill catalog (searched + read directly)

**Headline finding: the installed Muse catalog has NO dedicated frontend-design, animation, or Remotion skill.** `muse.skill_search` across design/UI/motion/video/3D/presentation queries returned only adjacent skills. The creative firepower lives in (a) Jagadeesh's custom skills, (b) the external Agent Skills ecosystem (Lane 2), and (c) Muse's media tools.

| Skill | Where | Verified content | GenAI Quest use |
|---|---|---|---|
| **local-anatomy-teaching** | `~/workspace/custom-skills/` | READ. Lite adaptation of wheresryan22/anatomy: "the object IS the explanation" — one invented machine per concept, isometric, many small parts, one lit accent, one interaction, live readout from the same truth-model, words around not in the drawing, reduced-motion respected | **The lab-design grammar for all 8 labs.** Tokenizer = sorting machine, temperature = roulette wheel (their own example), context window = workbench. This is Jagadeesh's proven, liked style (standing preference since 2026-11-18) |
| **Anatomy (full, upstream)** | github.com/wheresryan22/anatomy | VERIFIED via search+site: created 2026-10-08, MIT, ~2,176★ in first 3 days (explainx.ai, secondary), `npx skills add wheresryan22/anatomy`, framework-free TS → SVG/HTML or React components, optional WebGL/3D | Full version on the Mac Claude (his standing rule: install only at his tap) for hero-grade figures — world-map art, boss illustrations. Lite version is enough in-widget |
| **local-3dviz-pro-max** | `~/workspace/custom-skills/` (cloned plugin repo) | API-VERIFIED upstream: viettranx/3dviz-pro-max, 1,662★, MIT, pushed 2026-09-11 — Three.js/Blender scene skill. **Local copy NOT vetted — its SKILL.md slot currently holds recovered-notes boilerplate; do not execute anything from this folder without a security read first** | Pattern source only for now: 3D scene direction for Remotion stingers. Bar 4 = UNCONFIRMED until reviewed |
| **form-design** | `/opt/muse/skills/` | READ. Question design, respondent path, branching logic | Placement-quiz design (12–15 diagnostic items + branching) — the quiz is a form; this is its quality bar |
| **image-search** | `/opt/muse/skills/` | Catalog | Reference hunting for world art direction (never hotlink results into the shipped site) |
| **documents** | `/opt/muse/skills/` | Catalog | Preview-package PDFs/screenshot decks for Jagadeesh's pre-push review |
| **generate_podcast / spoken-audio** | `/opt/muse/skills/` | Catalog | Optional narrated lesson audio / trailer voiceover — M2+, not M1 |
| **Muse media tools** (not skills) | media + avatar namespaces | Available to the parent agent | Generated key art, world illustrations, badge art for the design phase; Remotion trailer visuals |
| **local-debate-fleet** | `~/workspace/custom-skills/` | Known local skill | The reviewer-fleet pattern the creative reviewers already follow |

## Lane 2 — Agent Skills ecosystem (all opened/verified by researcher)

| Item | Stars / activity | License | Verdict for Quest |
|---|---|---|---|
| **anthropics/skills** — esp. `frontend-design` | 205,141★, pushed 2026-11-16; frontend-design ~1M installs (most-installed design skill) | Per-skill Apache-2.0 (check folder; no root LICENSE) | **WIRE NOW.** Anti-generic-AI design process (two-pass token/wireframe plan, ban-list of defaults) — the single best guard against templated game UI. Design + build phases |
| anthropics/skills — `canvas-design`, `algorithmic-art` | Same repo; canvas-design ~111k installs, stale since ~Apr 2026 | Apache-2.0 per folder | Wire now (light): canvas-design for OG/social/poster assets; algorithmic-art (p5.js, seeded) as **prototyping only** — p5 too heavy for the bundle |
| anthropics/skills — `skill-creator` | ~444k installs | Apache-2.0 | Wire now: author a project-local `genai-quest-content` skill (level schema + anatomy grammar + motion tokens) so every builder agent ships consistent levels |
| **remotion-dev/skills** | 8,889★, official, docs updated ~2026-12-03 | No root LICENSE (Remotion license applies — Lane 3) | **WIRE NOW for the render lane only:** 14 skills (best-practices/create/markup/render/captions/maps). Zero bundle cost — separate render project |
| **vercel-labs/agent-skills** — `react-best-practices`, `web-design-guidelines` | 35,549★, MIT (per README), pushed 2026-11-20; react-best-practices ~921k installs | MIT | **WIRE NOW.** 70 rules with bundle-size/waterfalls as CRITICAL = the <200KB budget's enforcement brain; web-design-guidelines = a11y audit checklist |
| **skills.sh / vercel-labs/skills CLI** | 42,575★, MIT, 59 releases | MIT | **WIRE NOW as the only installer.** Canonical `npx skills add` path. Caution: no human review gate (a Jun 2026 scanner bypass was reported) — install only skills individually vetted in this doc |
| **LottieFiles/motion-design-skill** | 4,220★, MIT, content stable since Mar 2026 | MIT | **WIRE NOW.** Disney 12 principles + duration/easing tables + 4 motion personalities — stack-agnostic motion-taste layer for micro-interactions. No runtime required |
| **greensock/gsap-skills** | 19,614★, MIT, no push since Jul 2026 (stable API, not dead) | MIT (skill) | Wire at M2 **only if** GSAP is adopted for a specific world (Lane 3 says default is no) — gsap-react + gsap-performance protect React lifecycle/60fps |
| obra/superpowers | 333,895★, MIT | MIT | Methodology only (brainstorming + writing-plans) for the orchestrator; not creative, heavy if adopted whole — cherry-pick |
| frankxai/awesome-motion-design-agent-skills | 339★, CC0, paid-tier funnel | CC0 | Catalog/discovery value only — do not depend on the pack |

**Hype/dead — killed:** `brand-guidelines` (Anthropic's own brand only — using it makes Quest look like Anthropic marketing); `web-artifacts-builder` (single-file Claude.ai artifacts ≠ Vite/Pages); **SkillsMP "4.3M skills" / claudeskills.info "42,828"** (duplicate/fork-count inflation, no vetting, unaffiliated — discovery only, never install from them); aggregator "Framer Motion skill"/"Lottie skill" (relabeled generic React-expert files; **no official Motion skill exists**); `theme-factory` (stale Apr 2026, plain system fonts).

## Lane 3 — Creative tech for the build (official docs/repos verified by researcher)

**Initial-bundle maths:** React+DOM ~45KB gz + router/state ~15–25KB leaves ~120KB. Fits initial: Tailwind v4 CSS, View Transitions, SVG/CSS/WAAPI, Motion-LazyMotion. Everything else lazy or offline.

| Tech | Cost / license | Verdict |
|---|---|---|
| **Tailwind CSS v4** (CSS-first `@theme --animate-*`, `motion-safe:`) | 0 JS; MIT | **Initial.** 80% of Quest motion needs no JS lib |
| **View Transitions API** (native) | 0 KB | **Initial.** World/level transitions; must manually skip under reduced-motion (not automatic) |
| **Motion** (`motion/react`, successor to Framer Motion — use `motion`, not the deprecated alias) | LazyMotion ~4.6KB gz full ~34KB; MIT | **Initial via LazyMotion only.** Best reduced-motion story: `<MotionConfig reducedMotion="user">`. Springs, AnimatePresence, layoutId for game UI |
| **Variable fonts via Fontsource** (Space Grotesk var ~21.8KB + Inter var ~47.3KB woff2, OFL, self-hosted) | Non-JS, PWA-precached | **Initial (assets).** No Google Fonts CDN (privacy/offline) |
| **canvas-confetti** | ~4–6KB gz, ISC | **Lazy on-win only**, `disableForReducedMotion:true`, dynamic import |
| **dotLottie** (`@lottiefiles/dotlottie-web` 0.83) | JS ~31KB + WASM ~1.2MB raw; MIT | **Lazy per world, shared once** for authored mascot/success loops; SVG poster until loaded. Beats lottie-web (~75KB, maintenance-slow, DOM-heavy) |
| **OGL** (tree-shaken) | ~8–14KB gz; MIT/Unlicense (verify LICENSE at install) | **Lazy, ONE shader hero max** (world map or World 6), DPR-clamped, paused offscreen, static-gradient fallback |
| **Remotion 4.0.x** | 0 runtime (CI renders → MP4/WebM + posters + captions) | **Offline pipeline only.** ⚠️ **License: source-available, NOT OSI — free only for orgs ≤3 people; >3 needs Company License ($25/seat/mo or $0.01/render, $100/mo min).** Jagadeesh as solo builder = free tier fits; re-check if the team grows. `@remotion/player` banned from initial bundle |
| GSAP 3.13+ | Core ~27KB + ScrollTrigger ~12KB; **proprietary Standard License (free incl. former Club plugins since Webflow acquisition, but NOT MIT)** | Reject by default — only if a world needs MorphSVG/ScrollTrigger, lazy, and **never alongside Motion** (two rAF loops, ~60KB) |
| Three.js + React Three Fiber/drei | ~150–256KB gz | **Reject** — parse cost, battery/heat, no learning objective needs true 3D; fake depth with parallax SVG/CSS |
| Rive | Runtime 222KB brotli lite / 567–648KB full; editor free tier adds splash | **Reject** — smallest runtime alone exceeds the whole JS budget |
| tsParticles, SMIL (new authoring), Google Fonts CDN | — | **Reject** |

**Reduced-motion system (not per-lib):** global CSS kill-switch block + `MotionConfig reducedMotion="user"` + one `usePrefersReducedMotion()` hook gating confetti (skip), dotLottie (poster), OGL (static frame), autoplay video (off), parallax (off). Never gate content behind animation completion; no flashing >3/sec (WCAG 2.3.1).

## Lane 4 + Trending — scored candidate table (5-bar adoption bar)

Trending sources: GitHub Trending (TS weekly, via aggregators), AwesomeRepos creative-coding tag, AI Tools Radar (Dec 4, 2026), Product Hunt + Show HN Sep–Dec 2026. Stars/license/pushed verified via GitHub API 2026-12-06 unless noted. SEO listicles in this space carry inflated/fabricated star counts (one claimed "Taste Skill 123k★") — **only API numbers below are trusted.**

| Repo | Stars / growth | License | Last activity | Security notes | Creative use in Quest (exact moment) | Bars 1-5 | Verdict |
|---|---|---|---|---|---|---|---|
| **heygen-com/hyperframes** | 96,678★, +8.4K in trending period | Apache-2.0 | Pushed 2026-12-07 (today) | HeyGen (reputable); large dep tree — audit UNCONFIRMED; build-time tool only, nothing ships in the site | HTML→video rendering "built for agents": alternative/complement to Remotion for trailer + world stingers | P/P/P/P*/P (build-time) | **WIRE AT M2 — evaluate vs Remotion, pick ONE renderer.** Don't run two video pipelines |
| **magicuidesign/magicui** | 24,039★ | MIT | Pushed 2026-12-01 | Copy-paste component model = every copied component is auditable source in our repo; no runtime dep | Animated micro-components (shimmer, marquee, glow cards) for world map + badge moments | P/P/P/P/P (per-component, tree-shaken) | **WIRE NOW as pattern source** — copy individual components with credit, audit each, never install wholesale |
| **alexgreensh/anidoodle** | 2,853★, +203/wk (AwesomeRepos) | Apache-2.0 | Pushed 2026-11-05 | Small maintainer; deterministic renders; build/prototype-time only | Doodle-style code art: lab illustrations, loops, launch-video assets in a hand-drawn Quest style | P/P/P/P*/P (offline) | **WIRE AT M2** — art-direction prototyping for Worlds 2–3 |
| **bas3line/ascii (ascii.rest)** | 1,342★, trending Oct–Dec, created 2026-10-07 | MIT | Active in window (exact last commit UNCONFIRMED) | npm pkg stated zero-dep, SECURITY.md present. **CDN/fetch-by-name mode phones home to ascii.rest — banned.** Bundled import only | ASCII "model is thinking" loaders, latent-space/boss-idle pieces, level-title banners — import ONE piece | P/P/P/P*/P* (measure single-piece gz; respects reduced-motion, pauses offscreen) | **PASS, conditional** — bundled single-piece import only, size measured in build |
| **viettranx/3dviz-pro-max** | 1,662★ | MIT | Pushed 2026-09-11 | Local cloned copy unvetted (see Lane 1) — review before any execution | Skill for Three.js/Blender scene direction — Remotion stinger assets only, nothing in shipped bundle | P/P/P/?/P (offline) | **Conditional** — pattern use after security read of the skill content |
| **gulivan/worker755** | 262★, Show HN 2026-11-22 | MIT | Created 2026-11-11, active | Needs server + live LLM keys — fails as dependency | **Mechanic, not code:** "you are the LLM's subagent" — 90s instructions, hidden ground-truth check, manager performance review → a World 4 (Agents) level on agent oversight, reimplemented statically with a scripted manager | P/P/P/F/F | **REJECT code; ADOPT mechanic** (license permits the idea; credit in NOTICE) |
| redblobgames/mapgen4 | 986★ | Apache-2.0 | Pushed 2026-03-29 (**>6 months**) | Amit Patel / Red Blob Games — highly reputable; procedural map gen | World-map generation patterns (the Quest map IS the syllabus) | P/P/**F**/P/P | **REJECT as dependency (Bar 3)** — pattern inspiration only; his map-gen writing is the reference |
| rough-stuff/rough (Rough.js) | 21,578★ | MIT | Pushed 2024-07-28 | Mature, tiny, auditable | Hand-drawn sketch style for diagrams/maps | P/P/**F**/P/P | **REJECT (Bar 3)** — finished-library exception may be revisited at M2 with fresh eyes; not wire-now |
| tambo-ai/tambo | 11,224★ | MIT | Pushed 2026-12-06 | Reputable | Generative UI SDK — no Quest moment needs runtime generative UI in a static learning game | **F**/P/P/P/P | **REJECT (Bar 1)** |
| WhiteTowerAI/ohmygame | 5,630★ | Apache-2.0 | Pushed 2026-12-06 | BYOK desktop studio app | AI game-studio — a tool for making other games, not a Quest runtime or asset need | **F**/P/P/P/**F** | **REJECT (Bars 1, 5)** |
| dmtrKovalenko/fframes | 6,072★ | MIT | Pushed 2026-12-07 | Rust video renderer, reputable author | Third video-render option — pipeline sprawl | P/P/P/P/P | **REJECT for M1/M2** — Remotion vs HyperFrames is already one too many; revisit only if both fail |
| ThorVG (thorvg/thorvg) | 1,952★ | MIT | Active 2026 | Reputable (LottieFiles/Godot/Blender) but WASM size unverified | Lottie/SVG runtime under dotLottie anyway | P/P/P/P/**F-UNCONFIRMED** | **REJECT for initial bundle** — lazy experiment only with measured WASM gz |
| data-anim, Chorono, Vitrine (GPL-3.0), Tidy, Kalka (split MIT/AGPL, unsigned), LearnHarness (AGPL-3.0) | various | mixed/copyleft | various | See Lane 4 file | — | each fails ≥1 bar (3, 2, 1/5, 4) | **REJECT** — reasons per row in research notes; PH "AI design editor" trend = desktop apps, not embeddable runtimes |
| PH learning games (Mastery Arcade, QuizzyBee, Sparklings) | — | **no OSS repo/license found** | Dec 2026 | UNCONFIRMED open source | — | — | **Not scored — do not recommend** |

---

# WIRING PLAN (ranked)

## WIRE NOW — before M1 shell locks

| # | Skill / tool | Wires into | Produces | Cost | Exact next step |
|---|---|---|---|---|---|
| 1 | **local-anatomy-teaching** (already installed) + Anatomy grammar | **Labs (all 8) + lesson components** | One machine-metaphor per concept (temperature=roulette, tokens=sorting machine, attention=switchboard), isometric SVG, one lit accent, one interaction, live readout from the lab's truth-model | $0, 0 bundle KB (inline SVG) | Design Lead writes the 8 lab metaphors into `docs/design/`; builders implement as SVG components. Full Anatomy install on Mac = Jagadeesh's tap only |
| 2 | **anthropics/skills `frontend-design`** | **Design phase + M1 shell build** | Anti-template design process: token system + wireframe pass before code, default-ban list | $0; Apache-2.0 | `npx skills add anthropics/skills --skill frontend-design` in the Mac Claude / builder env; add its ban-list to the shell builder's brief |
| 3 | **vercel-labs `react-best-practices` + `web-design-guidelines`** | **M1 shell + every builder brief + code review** | 70-rule perf guardrail (bundle/waterfall rules enforce <200KB); 100+ a11y/UX audit rules for the accessibility reviewer | $0; MIT | `npx skills add vercel-labs/agent-skills`; wire its bundle rules into CI `size-limit` check |
| 4 | **Motion (LazyMotion) + Tailwind v4 CSS motion + View Transitions + Fontsource variable fonts** | **M1 shell foundation** | The whole in-app motion system: springs/exits (4.6KB), CSS keyframes (0 JS), route transitions (0 KB), Space Grotesk + Inter var (~69KB assets, OFL) | ~5KB JS initial; $0; MIT/OFL | Shell builder scaffolds with `motion` (not framer-motion), LazyMotion strict mode, `MotionConfig reducedMotion="user"`, global reduced-motion CSS block |
| 5 | **LottieFiles `motion-design-skill`** | **Design phase (motion tokens)** | Duration/easing tables + 4 motion personalities → Quest's motion token set (per-world personality: Foundations playful → Advanced precise) | $0; MIT | `npx skills add LottieFiles/motion-design-skill`; Design Lead cites its tables in motion-design.md |
| 6 | **remotion-dev/skills + Remotion 4.0.x (CI-only)** | **Remotion renders + preview package + README/social** | Trailer, world stingers, animated share card — rendered in GitHub Actions, shipped as MP4/WebM + posters | $0 at solo scale (**≤3-person free license — flag if team grows**); 0 bundle KB | `npx skills add remotion-dev/skills`; separate `video/` workspace (never in the site bundle); render reduced-motion + captioned variants |
| 7 | **skill-creator → project-local `genai-quest-content` skill** | **All content builders (M1–M3)** | One authored skill encoding: level JSON schema, anatomy grammar, motion tokens, fact-check watchlist — consistency across 44 levels and parallel builders | $0; Apache-2.0 | Author after architecture.md lands; store in repo `.claude/skills/` with NOTICE credit |
| 8 | **MagicUI (pattern source)** | **M1 shell micro-interactions** | Individual audited components (glow/shimmer/marquee) copied with credit for world-map + badge moments | $0; MIT; per-component KB only | Builder copies ≤3 components for M1, each noted in NOTICE; no wholesale install |
| 9 | **form-design skill** | **Placement quiz (M1)** | Branching diagnostic quiz design (12–15 items + 2 mini-labs, boss-pass to certify a skip) | $0 | Quiz builder brief cites form-design's branching/required-question rules |
| 10 | **canvas-confetti (lazy)** | **M1 level-complete moment** | The win burst — dynamic import only, reduced-motion off | ~5KB lazy; ISC | Shell builder adds the dynamic-import wrapper + `disableForReducedMotion:true` |

## WIRE AT M2

| Item | Wires into | Why later |
|---|---|---|
| **HyperFrames vs Remotion bake-off** | Video pipeline consolidation | Both verified, Apache-2.0 vs Remotion license; pick one before trailer volume grows |
| **anidoodle** | Worlds 2–3 art direction | Doodle-style lab art prototyping once World 1 style is locked |
| **dotLottie** (shared WASM, lazy) | Worlds 2–3 mascot/authored loops | Only when an authored loop beats inline SVG; poster-first loading |
| **OGL single shader hero** | World 6 or world-map hero | One lazy chunk, DPR-clamped, static fallback — after core site ships |
| **ascii.rest single piece (bundled)** | World 4/6 "model thinking" moments | Conditional pass — after gz measurement in a real build |
| **gsap-skills + GSAP** | Only a world needing MorphSVG/ScrollTrigger | Contingent; never with Motion in the same chunk |
| generate_podcast / spoken-audio | Narrated lesson option | Accessibility-plus feature, post-M1 |

## REJECT (with reason)

- **Three.js / R3F / drei in the shipped site** — 150–256KB gz, battery/heat, no learning payoff (Bar 5).
- **Rive runtime** — 222KB+ brotli alone busts the budget; editor splash on free tier (Bar 5).
- **GSAP + Motion together** — two rAF loops, ~60KB, competing models (Bar 5). GSAP alone also carries a proprietary (non-MIT) license — flag, not free-and-clear.
- **lottie-web** — superseded by dotLottie; DOM-heavy on mobile.
- **SkillsMP / claudeskills.info as install sources** — inflated counts, zero vetting; discovery only.
- **brand-guidelines, web-artifacts-builder, theme-factory** — wrong brand / wrong stack / stale.
- **Copyleft trending tools** (Vitrine GPL-3.0, LearnHarness AGPL-3.0, Kalka split AGPL) — Bar 2.
- **Desktop PH editors as dependencies** (Chorono, Tidy, Kalka, ohmygame) — Bars 1/5: not embeddable in a static mobile site.
- **worker755 / holding-pattern code** — server + live keys (Bars 4/5). Their *mechanics* are adopted as design (MIT-permitted ideas, credited), code is not.
- **3dviz-pro-max local copy** — do not execute until its content passes a security read (Bar 4 UNCONFIRMED).
- **`@remotion/player` in the initial bundle, tsParticles, Google Fonts CDN, p5.js in the bundle** — budget/privacy (Bar 5).

## Biggest creative unlock
**The Anatomy grammar, already in Jagadeesh's own custom skills, is the product's visual identity — not a decoration layer.** Every competitor teaches LLMs with boxes-and-arrows; GenAI Quest can teach them as *machines you operate* (roulette-wheel sampling, switchboard attention, workbench context window), drawn as isometric SVG at 0 bundle KB, animated with the 5KB Motion/CSS system, and rendered into Remotion trailers with the same components. One metaphor system spans lessons, labs, world art, and social video — that coherence is what no trending library sells.
