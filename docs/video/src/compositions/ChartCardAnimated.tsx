import React from 'react';
import {
  AbsoluteFill,
  Easing,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import {Contours} from '../components/ChartPaper';
import {Seal} from '../components/Seal';
import {DrawnPath, StampIn} from '../components/Stamp';
import {EASE_ROUTE, WORLDS, fontDisplay, fontMono, themes} from '../tokens';
import type {ChartResult} from '../chartResult';
import {useSpaceGrotesk} from '../fonts';

/*
 * The Chart, in motion (remotion-plan §4). Parametric: takes a
 * learner-result JSON as input props. CI renders it with the sample
 * result below for README/social; per-learner animated export would
 * need a backend (the in-app card animates with the same M-20 sequence
 * and exports a static PNG — the honest M1 scope, per plan §4).
 * 1080×1350 (4:5), 30 fps, 120 frames = 4 s; frame 120 is the exact
 * static card frame.
 */

const CW = 1080;
const CH = 1350;

export const ChartCardAnimated: React.FC<ChartResult> = ({
  learnerName,
  rank,
  xp,
  worldsCharted,
  theme: themeName,
}) => {
  useSpaceGrotesk();
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const theme = themes[themeName];

  const route = interpolate(frame, [8, 44], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.bezier(...EASE_ROUTE),
  });
  const xpShown = Math.floor(
    interpolate(frame, [52, 96], [0, xp - 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}) +
      (frame >= 96 ? 1 : 0),
  );
  const rankPress = spring({frame: frame - 96, fps, config: {damping: 12, stiffness: 170, mass: 0.9}});
  const rankScale = interpolate(rankPress, [0, 1], [1.7, 1]);

  // Mini-atlas: two rows of three territories, route snaking through.
  const nodes = WORLDS.map((w, i) => {
    const col = i % 3;
    const row = Math.floor(i / 3);
    return {w, x: 190 + col * 350, y: row === 0 ? 430 : 640};
  });
  const routeD = `M ${nodes[0].x} ${nodes[0].y} L ${nodes[1].x} ${nodes[1].y} L ${nodes[2].x} ${nodes[2].y} C ${nodes[2].x + 120} ${nodes[2].y + 105}, ${nodes[5].x + 120} ${nodes[5].y - 105}, ${nodes[5].x} ${nodes[5].y} L ${nodes[4].x} ${nodes[4].y} L ${nodes[3].x} ${nodes[3].y}`;

  return (
    <AbsoluteFill style={{backgroundColor: theme.bg}}>
      <Contours ink={theme.ink} opacity={0.06} width={CW} height={CH} />
      {/* Plate frame */}
      <div
        style={{
          position: 'absolute',
          inset: 44,
          border: `3px solid ${theme.ink}`,
          borderRadius: 14,
        }}
      />
      <div
        style={{
          position: 'absolute',
          inset: 58,
          border: `1.2px solid ${theme.ink}`,
          borderRadius: 9,
        }}
      />
      <div style={{position: 'absolute', inset: 0, textAlign: 'center', paddingTop: 120}}>
        <div style={{fontFamily: fontMono, fontSize: 21, letterSpacing: '0.34em', color: theme.inkMuted}}>
          GENAI QUEST
        </div>
        <div style={{fontFamily: fontDisplay, fontWeight: 700, fontSize: 74, color: theme.ink, marginTop: 12}}>
          THE CHART
        </div>
        <div style={{fontFamily: fontMono, fontSize: 24, color: theme.ink, marginTop: 14}}>
          surveyed by {learnerName}
        </div>
      </div>

      <svg width={CW} height={CH} style={{position: 'absolute', inset: 0}}>
        <DrawnPath d={routeD} progress={route} stroke={theme.ink} strokeWidth={3} />
        {nodes.map((n, i) => {
          const charted = worldsCharted.includes(n.w.n);
          const inked = interpolate(route, [i / 6, i / 6 + 0.08], [0, 1], {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
          });
          const accent = themeName === 'light' ? n.w.accentLight : n.w.accentDark;
          return (
            <g key={n.w.n} opacity={charted ? 1 : 0.35}>
              <circle cx={n.x} cy={n.y} r={30} fill={theme.surface} stroke={theme.ink} strokeWidth={2.5} />
              <circle cx={n.x} cy={n.y} r={22} fill={accent} opacity={charted ? inked : 0} />
              <text
                x={n.x}
                y={n.y + 2}
                textAnchor="middle"
                dominantBaseline="middle"
                fontFamily={fontDisplay}
                fontWeight={700}
                fontSize={26}
                fill={charted && inked > 0.5 ? theme.surface : theme.ink}
              >
                {n.w.n}
              </text>
              <text
                x={n.x}
                y={n.y + 62}
                textAnchor="middle"
                fontFamily={fontMono}
                fontSize={17}
                fill={theme.ink}
              >
                {n.w.territory}
              </text>
            </g>
          );
        })}
      </svg>

      {/* Seals stamp in sequence over their territories. */}
      {nodes.map((n, i) =>
        worldsCharted.includes(n.w.n) ? (
          <div key={`seal-${n.w.n}`} style={{position: 'absolute', left: n.x + 16, top: n.y - 74}}>
            <StampIn delay={34 + i * 7}>
              <Seal
                theme={theme}
                accent={themeName === 'light' ? n.w.accentLight : n.w.accentDark}
                size={62}
                topLabel="WORLD"
                bottomLabel="CHARTED"
              />
            </StampIn>
          </div>
        ) : null,
      )}

      {/* Mono stats count in. */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: 800,
          display: 'flex',
          justifyContent: 'center',
          gap: 72,
          fontFamily: fontMono,
          color: theme.ink,
          textAlign: 'center',
        }}
      >
        <div>
          <div style={{fontFamily: fontDisplay, fontWeight: 700, fontSize: 56}}>{xpShown.toLocaleString('en-US')}</div>
          <div style={{fontSize: 19, color: theme.inkMuted, marginTop: 4}}>XP SURVEYED</div>
        </div>
        <div>
          <div style={{fontFamily: fontDisplay, fontWeight: 700, fontSize: 56}}>
            {worldsCharted.length}/6
          </div>
          <div style={{fontSize: 19, color: theme.inkMuted, marginTop: 4}}>WORLDS CHARTED</div>
        </div>
      </div>

      {/* The rank seal presses last. */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: 990,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          opacity: interpolate(frame, [94, 99], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}),
        }}
      >
        <div style={{transform: `scale(${rankScale}) rotate(-6deg)`}}>
          <Seal theme={theme} accent={theme.brand} size={190} topLabel="RANK" bottomLabel="GENAI QUEST" />
        </div>
        <div style={{fontFamily: fontDisplay, fontWeight: 700, fontSize: 40, color: theme.ink, marginTop: 20}}>
          {rank}
        </div>
        <div style={{fontFamily: fontMono, fontSize: 18, color: theme.inkMuted, marginTop: 10}}>
          jthiruveedula.github.io/GenAI-quest
        </div>
      </div>
    </AbsoluteFill>
  );
};
