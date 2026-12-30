> Historical, not instructions: the brief for a past rebuild session, kept for reference.

# GenAI Quest — INNOVATIVE REBUILD brief (for the Mac Claude session)

Owner's verdict on the shipped v1.2.x (Dec 7, 2026): "plain paper" — flat pages
of text with XP stickers, not a game. Rebuild it as a genuinely creative game.
Full autonomy on design and engineering; report at milestones only.

## What must survive the rebuild
- The repo: github.com/jthiruveedula/GenAI-quest (Pages, base /GenAI-quest/).
- The curriculum: 6 worlds, 48 levels + 6 bosses, and the authored,
  fact-checked level content in content/ (lessons, labs, challenges, sources).
  The FACTS are good; everything they are wrapped in failed. Reuse the content
  data; rewrite the experience around it.
- The gates: lint, typecheck, unit + e2e tests, content validation, npm-audit
  gate, first-load JS < 200 KB gzipped, WCAG 2.1 AA, PWA offline.
- Existing localStorage saves migrate, never wipe.

## The creative bar — kill the paper
1. **A living map, not a menu.** The Atlas is a place the player travels:
   animated, explorable, and it visibly changes as regions are charted —
   fog lifts, routes light up, machines wake. Progress you can SEE from
   across the room.
2. **Play in the first 10 seconds of every level.** A mission, a machine in
   your hands, a problem to beat. Text is earned through play in short
   bursts (<=40 words), never assigned before it. If a screen reads like a
   document, it is wrong — redesign it until it plays like a scene.
3. **The concept IS the animation.** Tokenizers chew, samplers spin, vectors
   pull, agents step — the machine's moving internals teach the idea before
   any words appear. Every lab gets tactile feedback: motion, state change,
   sound (off by default), and a visible cause-and-effect the thumb caused.
4. **Real game stakes.** Fail states that cost in-game resources, choices
   that change the route, collectible artefacts of mastery, a completion
   ritual with weight. XP is a score, not the game.
5. **One strong art direction, carried everywhere** — type, colour, motion,
   sound. No template look, no generic cards-on-white. It should be
   recognisable from a single screenshot.
6. **Mobile-first game feel:** the owner plays on iPhone — thumb-reachable,
   60fps, generous tap targets, no hover, no pinch-to-read.

## Freedom and limits
- Stack may change if it serves the game (Vite/React/TS default; the 200 KB
  first-load budget is hard — lazy-load everything else).
- Clean-room: original code and art only; nothing copied from any existing
  game or course.
- Commits as Jagadeesh Thiruveedula
  <34623941+jthiruveedula@users.noreply.github.com>, on branch
  rebuild-game-first, checkpoint commits locally. Do NOT push or publish —
  the owner reviews first.

## Milestones to report
M1: the new game loop proven on World 1 Levels 1-3, playable end to end.
M2: the loop generalized across all 6 worlds (all 54 units).
M3: full gates green + old-save migration verified.
