# Task list (orchestrator-owned)
## M0 — in progress
- [x] R1 Repo audit -> docs/research/repo-audit.md (verified by orchestrator: 48 repos, 3 stars, 11 licensed — matches raw JSON)
- [x] R2 Learning benchmark -> docs/research/learning-benchmark.md (lab-first, grade artefacts not recall, boss=planted-fault, forgiving streaks)
- [x] R3 Curriculum sources -> docs/research/curriculum-sources.md (44 levels, ~40 primary sources, 17-item fact-check watchlist, 4 UNCONFIRMED to re-check)
- [x] R4 In-browser models -> docs/research/in-browser-models.md (Transformers.js v4, simulation-default, MiniLM opt-in; iOS 7-day eviction risk logged)
- [x] Architect: docs/architecture.md + backend-options.md (C1 resolved: 48 levels + 6 bosses)
- [x] docs/profile-audit.md (synthesis, verified)
## M1 — pending M0
- [ ] Profile README PR (jthiruveedula/jthiruveedula) — BLOCKED on gh auth
- [ ] App shell + game engine (XP, unlocking, storage)
- [ ] World 1 complete + labs (tokenizer, sampling)
- [ ] CI + Pages deploy — BLOCKED on gh auth for push/deploy
- [ ] 4 reviewers + fix loop (max 3 rounds)
## M2/M3 — pending M1

## Push rule (2026-12-06)
- Single commit+push at the END, after: all iterations + 4 reviewers + creative agent feedback incorporated, ship gate green. No incremental pushes.
- PRE-PUSH GATE: deliver screenshot set (phone+desktop, light+dark) + preview build to Jagadeesh, get his review, THEN commit+push.
- [x] Creative skills deep search -> docs/research/creative-skills-deep-search.md (orchestrator-verified: star counts match GitHub API exactly)

## Release discipline (2026-12-06, every milestone)
1. Deep testing: unit + Playwright E2E + a11y + perf budget + security (storage/BYOK) + phone/desktop + light/dark
2. Bug fixing: critical/high = zero open; mediums fixed or filed as issues
3. FULL regression: entire suite re-run after fixes; any failure loops back to (2) then (3) again
4. Jagadeesh pre-push review gate
5. Single push + live smoke test — the only release
- [x] M1-T4 Graders (67/67 tests verified by orchestrator re-run)
- [x] M1-T1 Scaffold/CI (orchestrator-verified: build green, entry 69.42KB gz vs 200KB budget, preview serves /GenAI-quest/ 200)
- [ ] M1-T2/T3 Storage+Engine (Builder B, running)
- [x] M1-T5 Schema/validation (45 content tests; full regression 192/192 orchestrator-verified)
- NOTE for T7: re-add CSS size-limit entry (<=30KB gz) when first stylesheet lands (deferred by Builder A)
- NOTE: builders must git add ONLY own paths (git add -A swept files twice)
- [x] M1-T2 Storage + M1-T3 Engine (Builder B: 23+57 tests, suites green 147/147 incl graders; full-suite check waits on T5 landing)

## SCOPE EXPANSION (2026-12-06) — FULL BUILD target
- M3 upgraded: ALL Worlds 4-6 levels published (no outline-only levels; issues only for post-launch ideas)
- All 8 labs + boss engine + MiniLM opt-in + BYOK + Leitner + Remotion renders produced
- Polish phase: OG/social assets, README screenshots, Phase 2 profile/showcase PRs
- [ ] M1-REL prep: switch/add release-tag trigger (v*) in .github/workflows for Pages deploy; release = tag + GitHub release notes after Jagadeesh gate approval
- [x] Panel fix wave — engine/storage (B): Atlas ranks, forks, Leitner, mastery grades, kit field, placement boundaries (119/119 own tests)
- [ ] Panel fix waves — content (W1) + validation (C) running; full regression after both land (known transient: boss-fault-symptom rule vs mid-edit boss.json; loader.ts duplicate glob mid-edit)
- [x] Panel fix wave — content W1: forks (5 spine + 3 fork, shortcut on L2), predictions, openers, faded hints (leak audit clean), boss 5 faults incl combination+symptom-only, placement v2 (5 mini-labs + 6 screen MC), mastery thresholds; 288/288 green in their run; grader contract 38/38
- FULL-10 ruling needed: W1 episode-format retrofit deferred (M effort); Worlds 2-6 authored in episode format from the start
- [x] FULL REGRESSION after all 3 panel waves (orchestrator-run): lint 0, typecheck 0, validate OK, links OK, 288/288 tests, build green, entry 129.3KB gz
- [ ] Builder A shell wave: --on-xp token (C's contrast finding), release-tag workflow trigger, tokenizer assets precache
- [ ] Route declaration in worlds.json (one line, content owner) — fork validation rides on roles until then
- [x] R2 waves B/W1/C/E + B follow-up landed; contrast+motion gates wired into package.json (both exit 0)
- [ ] Content follow-up running: departure lines x9, boss epilogue/teaser, fault labels end-to-end
- [ ] Builder A shell wave NEXT (after content follow-up): cinematic F1/F2/F3, --on-xp token, ruled spring + damping ladder in shell, sound module (3 sounds, off default), Press Your Seal, Level 0, territoryName + Expedition Brief + survey question in worlds.json, release-tag workflow trigger, tokenizer precache fix, hint-sheet frame string
- [x] M1-T10 profile/placement/Chart/Level 0 (489/489 tests, entry 137.3KB gz); M1-T12 docs pack
- [ ] Running: InstallCard re-gate micro-fix; M1-T11 Playwright E2E
- [ ] NEXT: 5-reviewer round (code, FACT-CHECK sign-off of all W1 lessons — flips factCheck pending→verified, learner tester, accessibility, creative R3) → fix loop → deep test → FULL regression → preview package for Jagadeesh
- Known accepted gap: Chart uses deterministic artefacts of completed levels (lab session state isn't persisted in ProgressV1) — storage-shape change is a future wave, not M1
- [ ] RECONCILIATION (orchestrator, after fix loop): stash@{0} holds a snapshot of parallel waves' in-flight files swept by the content wave's baseline stash — diff it against the tree before dropping; also fix loader.test.ts "empty world" assumptions (W2/W3 content now exists)
- [x] Fix loop content: factCheck signed-off on W1 (release-mode 0 W1 errors), all learner majors/minors fixed, contract checks 9/9

## Dependabot PR queue (noted by Jagadeesh 2026-12-06 23:03 CT — address overnight)
17 open PRs (#2-#18): actions bumps (checkout 7.0.1, setup-node 7.2.0, deploy-pages 5.0.1, upload-pages-artifact 5.0.0, codeql 4.39.5 x2, sonarqube-scan 8.5.1) and npm majors (eslint 10.16.0 + @eslint/js 10 + react-hooks 7.1.1 + react-refresh 0.5.8, vite 8.4.1 + plugin-react 6.3.1 + vite-plugin-pwa 2.0.0, vitest 5.1.2, @types/node 26.6.11, @size-limit/file 14.3.0). Plan: after v1.0.0 is live, evaluate in groups (actions first — low risk; then toolchain majors with full local gate runs per group); merge what's green, comment/hold what breaks, report in the morning summary.
- [x] 2026-12-07 ~1:05 AM: stash@{0} (pre-reconciliation WIP) verified superseded — 20 of 23 files identical to HEAD, the 3 differing files (W1-L1 content, Header, SamplingLab) carry strictly later fix-wave/Wave-A work; dropped. Merged v1.1.0 tree (Waves A+B+D): unit 705/705, validate dev+release 0, build 0, e2e 16/16, lint/typecheck 0 — verified by the orchestrator on the merged tree.
- [x] 2026-12-07 ~1:35 AM: PR #19 (release-1.1.0 -> main) merged (remote main 56910af); release v1.1.0 published; gated deploy follows on this docs push.
- [x] 2026-12-07 ~4:35 AM: PR #21 (release-1.2.0 -> main) merged; release v1.2.0 published — the COMPLETE Atlas: all 6 worlds, 48 levels + 6 bosses, 10 lab kinds, 792 unit tests, 20 e2e. Gated deploy follows on this push. Overnight arc: v1.0.0 (W1) -> v1.1.0 (W2-3 + validation fixes + media) -> deps triage (PR #20) -> v1.2.0 (W4-6 + deps). Profile PR jthiruveedula#14 + 3 license PRs open for review; topics for agent-memory-mcp / openclaw-gemma-pro need his click (token 403).
- [x] 2026-12-07 ~8:35 AM: Hotfix v1.2.1 (stale-build chunk recovery) shipped via PR #22 after Jagadeesh hit the ErrorBoundary on his phone with a Sunday-night cached build; reload confirmed as the cure, now automated (retry once -> one guarded reload; update prompt outranks toasts). Game-first prototype for W1-L1 built on branch prototype-game-first (mission brief -> field orders -> earned field notes -> final test); ships as v1.2.2 for his feel verdict before any rollout.
- [x] 2026-12-07 ~4:10 PM: v1.2.2 game-first Level 1 prototype shipped (PR merged, release published) for Jagadeesh's feel verdict; rollout to remaining levels waits on his call.
- [ ] DECISION 2026-12-07 ~5:51 PM: Jagadeesh approved game-first rollout across ALL 54 levels (v1.3.0). Wave G1 (generalize to data-driven gameFirst blocks + Worlds 1-2) launched; G2 (Worlds 3-4) and G3 (Worlds 5-6) follow on the G1 foundation. Figure registry remains backlog.
