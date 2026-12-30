import React from 'react';
import {AbsoluteFill, Easing, interpolate, useCurrentFrame} from 'remotion';
import {ChartPaper, CompassRose} from '../components/ChartPaper';
import {
  AgentLoop,
  Archipelago,
  LatentStrata,
  ObservatoryGauges,
  PromptTerraces,
} from '../components/Machines';
import {DrawnPath, WaypointDisc, WorldLockup} from '../components/Stamp';
import {
  EMBER_FILL,
  EASE_INK,
  EASE_ROUTE,
  fontMono,
  themes,
  worldByNumber,
  type ThemeName,
} from '../tokens';
import {useSpaceGrotesk} from '../fonts';

export type StingerProps = {
  world: number;
  theme: ThemeName;
};

/*
 * Per-world intro stinger — ONE parametric composition, six renders
 * (remotion-plan §2). 1280×720, 30 fps, 180 frames, silent, seamless loop.
 * Beat grammar (identical every world): fog/contours → motif traces →
 * route through 3 waypoints → name stamps in → signature lab glimpse →
 * loop settle. World 1 implements the fully-worked storyboard of
 * remotion-plan §3 frame for frame.
 */

const W = 1280;
const H = 720;

const COASTLINE =
  'M -20 470 C 180 420, 320 520, 520 480 S 900 430, 1060 500 S 1240 470, 1300 448';
const ROUTE = 'M 120 505 C 220 478, 262 452, 302 432 C 384 396, 482 380, 562 360 C 652 340, 742 320, 824 300';
const WAYPOINTS = [
  {cx: 302, cy: 432},
  {cx: 562, cy: 360},
  {cx: 824, cy: 300},
];

const TOKENS = ['chart', 'ing', ' the', ' lat', 'ent', ' space', '!', '▁'];
/** Coast rest positions (beat 2) — tiles wash ashore along the coastline. */
const COAST_POS = [
  {x: 96, y: 556, rot: -4},
  {x: 216, y: 578, rot: 3},
  {x: 330, y: 548, rot: -2},
  {x: 452, y: 574, rot: 4},
  {x: 566, y: 552, rot: -3},
  {x: 668, y: 580, rot: 2},
  {x: 806, y: 556, rot: -4},
  {x: 884, y: 584, rot: 3},
];
/** Sentence layout (beat 5): tiles group into "Charting the latent space!" */
const SENTENCE_Y = 218;
const SENTENCE_X0 = 150;
const WORD_GROUPS = [0, 0, 1, 2, 2, 3, 4, 4]; // tile index → word group

const tileWidth = (t: string) => 30 + t.length * 13.5;
const SENTENCE_POS = (() => {
  const pos: {x: number; group: number}[] = [];
  let x = SENTENCE_X0;
  TOKENS.forEach((t, i) => {
    if (i > 0 && WORD_GROUPS[i] !== WORD_GROUPS[i - 1]) x += 17;
    pos.push({x, group: WORD_GROUPS[i]});
    x += tileWidth(t) + 3;
  });
  return pos;
})();

const TokenTile: React.FC<{
  text: string;
  x: number;
  y: number;
  rot: number;
  ink: string;
}> = ({text, x, y, rot, ink}) => (
  <div
    style={{
      position: 'absolute',
      left: x,
      top: y,
      transform: `rotate(${rot}deg)`,
      backgroundColor: EMBER_FILL,
      color: ink,
      fontFamily: fontMono,
      fontSize: 21,
      padding: '7px 10px',
      borderRadius: 7,
      border: `2px solid ${ink}`,
      whiteSpace: 'pre',
      lineHeight: 1.15,
    }}
  >
    {text}
  </div>
);

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

export const WorldStinger: React.FC<StingerProps> = ({world, theme: themeName}) => {
  useSpaceGrotesk();
  const frame = useCurrentFrame();
  const theme = themes[themeName];
  const data = worldByNumber(world);
  const accent = themeName === 'light' ? data.accentLight : data.accentDark;
  const isW1 = world === 1;

  // Beat 1 (0–15): contours fade 0 → 6% ink.
  const contourOpacity = interpolate(frame, [0, 15], [0, 0.06], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  // Beat 2 (15–30): coastline draws.
  const coastProgress = interpolate(frame, [15, 30], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.bezier(...EASE_ROUTE),
  });
  // Beat 3 (30–55): route draws; waypoints ink as it reaches them.
  const routeProgress = interpolate(frame, [55, 80], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.bezier(...EASE_ROUTE),
  });
  const inkedAt = [0.15, 0.5, 0.88];
  const wp3Pulse =
    frame >= 78 && frame < 96
      ? interpolate(frame, [78, 96], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})
      : 0;
  // Beat 5 glimpse progress (105–140).
  const glimpse = interpolate(frame, [105, 140], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  // Frame-stepped count for W1: 0 → 5 words · 8 tokens.
  const counted = Math.floor(interpolate(frame, [112, 136], [0, 5.999], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  }));
  const wordCount = Math.max(0, Math.min(5, counted));
  const tokenCount = Math.round((wordCount / 5) * 8);
  // Beat 6 (140–165): pull-back 1.06 → 1.0; fog edge enters at right.
  const camScale = interpolate(frame, [0, 140, 165], [1.06, 1.06, 1.0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.bezier(...EASE_INK),
  });
  const fogIn = interpolate(frame, [140, 165], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  // Loop settle (165–180): title fades, tiles drift back 4 px.
  const titleOpacity = interpolate(frame, [165, 178], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const settleDrift = interpolate(frame, [165, 180], [0, 4], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <AbsoluteFill style={{backgroundColor: theme.bg, overflow: 'hidden'}}>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          transform: `scale(${camScale})`,
          transformOrigin: 'center center',
        }}
      >
        <ChartPaper theme={theme} contourOpacity={contourOpacity} width={W} height={H}>
          <CompassRose
            ink={theme.ink}
            size={190}
            opacity={0.1}
            style={{right: -30, top: 60}}
          />
          <svg width={W} height={H} style={{position: 'absolute', inset: 0}}>
            <DrawnPath d={COASTLINE} progress={coastProgress} stroke={theme.ink} strokeWidth={2} />
            {frame >= 55 ? (
              <DrawnPath d={ROUTE} progress={routeProgress} stroke={accent} strokeWidth={2.5} />
            ) : null}
            {frame >= 55
              ? WAYPOINTS.map((wp, i) => (
                  <WaypointDisc
                    key={i}
                    cx={wp.cx}
                    cy={wp.cy}
                    label={String(i + 1)}
                    inked={clamp01((routeProgress - inkedAt[i]) * 8)}
                    ink={theme.ink}
                    accent={accent}
                    surface={theme.surface}
                    pulse={i === 2 ? wp3Pulse : 0}
                  />
                ))
              : null}
            {/* Next territory's fog edge + dashed route into it (beat 6). */}
            {fogIn > 0 ? (
              <g opacity={fogIn}>
                <path
                  d="M 900 268 C 1020 250, 1140 262, 1300 236"
                  fill="none"
                  stroke={theme.inkMuted}
                  strokeWidth={2.5}
                  strokeDasharray="7 9"
                  strokeLinecap="round"
                />
              </g>
            ) : null}
          </svg>
          {fogIn > 0 ? (
            <div
              style={{
                position: 'absolute',
                top: 0,
                right: 0,
                width: 300,
                height: H,
                background: `linear-gradient(to right, transparent, ${theme.bg} 78%)`,
                opacity: fogIn * 0.9,
              }}
            />
          ) : null}

          {/* Beat 4 (80–105): the identity lockup stamps in. */}
          <div style={{position: 'absolute', left: 64, top: 54, opacity: titleOpacity}}>
            <WorldLockup
              worldNumber={data.n}
              title={data.title}
              territory={data.territory}
              theme={theme}
              accent={accent}
              delay={82}
            />
          </div>

          {/* Beat 2/5: W1 token tiles — wash ashore, then re-assemble. */}
          {isW1
            ? TOKENS.map((t, i) => {
                const arrive = interpolate(frame, [30 + i * 3, 44 + i * 3], [0, 1], {
                  extrapolateLeft: 'clamp',
                  extrapolateRight: 'clamp',
                  easing: Easing.bezier(...EASE_INK),
                });
                const assemble = interpolate(frame, [102 + i * 1.5, 116 + i * 1.5], [0, 1], {
                  extrapolateLeft: 'clamp',
                  extrapolateRight: 'clamp',
                  easing: Easing.bezier(...EASE_INK),
                });
                const coast = COAST_POS[i];
                const sent = SENTENCE_POS[i];
                const x = coast.x + (sent.x - coast.x) * assemble;
                const y =
                  coast.y +
                  170 * (1 - arrive) +
                  (SENTENCE_Y - coast.y) * assemble +
                  settleDrift * assemble;
                const rot = coast.rot * (1 - assemble);
                return (
                  <TokenTile key={i} text={t} x={x} y={y} rot={rot} ink={themes.light.ink} />
                );
              })
            : null}

          {/* Beat 5 readout (W1): the honest lesson — words ≠ tokens. */}
          {isW1 && frame >= 108 ? (
            <div
              style={{
                position: 'absolute',
                left: SENTENCE_X0,
                top: SENTENCE_Y + 66,
                fontFamily: fontMono,
                fontSize: 22,
                color: theme.ink,
                opacity: titleOpacity,
              }}
            >
              {wordCount} words · {tokenCount} tokens
              <span style={{color: theme.inkMuted}}> — words ≠ tokens</span>
            </div>
          ) : null}

          {/* Beat 5 glimpse for W2–W6: the world's motif traces itself. */}
          {!isW1 && frame >= 100 ? (
            <div
              style={{
                position: 'absolute',
                left: 150,
                top: 210,
                opacity: interpolate(frame, [100, 112], [0, 1], {
                  extrapolateLeft: 'clamp',
                  extrapolateRight: 'clamp',
                }),
              }}
            >
              {data.glimpse === 'prompt-blocks' ? (
                <PromptTerraces theme={theme} accent={accent} progress={glimpse} />
              ) : data.glimpse === 'retrieval' ? (
                <div style={{transform: 'scale(0.62)', transformOrigin: 'left top'}}>
                  <Archipelago theme={theme} accent={accent} routeProgress={glimpse} readouts={glimpse > 0.8 ? 3 : 0} />
                </div>
              ) : data.glimpse === 'agent-loop' ? (
                <AgentLoop theme={theme} accent={accent} progress={glimpse} />
              ) : data.glimpse === 'gauges' ? (
                <ObservatoryGauges theme={theme} accent={accent} progress={glimpse} />
              ) : (
                <LatentStrata theme={theme} accent={accent} progress={glimpse} />
              )}
            </div>
          ) : null}
        </ChartPaper>
      </div>
    </AbsoluteFill>
  );
};
