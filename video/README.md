# GenAI Quest — video/ (Remotion)

Build-time/CI rendering only. This project is **never imported by the Vite
app** and contributes 0 bytes to the site bundle. Full plan, storyboards,
budgets, and trade-offs: [`docs/design/remotion-plan.md`](../docs/design/remotion-plan.md).

**License flag:** Remotion is source-available, free only for organisations
of ≤3 people. Re-check before further renders if the team grows past 3.

## Compositions

| ID | Canvas | Duration | What |
|---|---|---|---|
| `LaunchTrailer` | 1920×1080 @30 | 750 f = 25 s | Launch trailer, R2 F5 rhythmic timing (beats compress toward the boss press; final frame held) |
| `StingerW1`…`StingerW6` | 1280×720 @30 | 180 f = 6 s loop | One parametric composition (`WorldStinger`), six renders. W1 implements the fully-worked storyboard (remotion-plan §3); W2–W6 share the beat grammar with their own territory/accent/motif |
| `ChartCardAnimated` | 1080×1350 @30 | 120 f = 4 s | Animated completion card; parametric on a learner-result JSON (`ChartResult`), sample data in `ChartCardAnimated.tsx` |

Design tokens are **mirrored** from `src/styles/tokens.css` in
`src/tokens.ts` (values copied, app code never imported). The Anatomy
machine cast (Sorting Machine, Roulette Wheel, Archive Crane…) lives in
`src/components/Machines.tsx` as SVG React components. Fonts are local:
Space Grotesk Variable in `public/fonts/` — no network at render time.

## Commands

```bash
npm install
npm run studio               # Remotion Studio
npm run render:stinger-w1    # → out/world-1-stinger.mp4
npm run render:trailer       # → out/launch-trailer.mp4
npm run render:card          # → out/chart-card-animated.mp4
npm run poster:stinger-w1    # → out/world-1-stinger-poster.png (frame 120)
npm run typecheck
```

In environments without a system Chrome, point Remotion at any existing
Chromium build, e.g.:

```bash
npx remotion render src/index.ts StingerW1 out/world-1-stinger.mp4 \
  --browser-executable=/path/to/chrome-headless-shell
```

## Render proof (2026-12-06, this workspace)

`StingerW1` rendered locally to `out/world-1-stinger.mp4` — see the build
report for size/duration. CI rendering (`.github/workflows/render-media.yml`,
manual dispatch + release tags) is specced in remotion-plan §5 and is a
separate task; nothing in the app's CI touches this folder.
