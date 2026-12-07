import React from 'react';
import {
  AbsoluteFill,
  Easing,
  Sequence,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import {ChartPaper, CompassRose, Contours} from '../components/ChartPaper';
import {Archipelago, RouletteWheel, SortingMachine} from '../components/Machines';
import {PlateFrame, Seal} from '../components/Seal';
import {DrawnPath, StampIn} from '../components/Stamp';
import {
  EASE_ROUTE,
  EMBER_FILL,
  WORLDS,
  fontDisplay,
  fontMono,
  themes,
} from '../tokens';
import {useSpaceGrotesk} from '../fonts';

/*
 * Launch trailer — "Chart the Latent Atlas" (remotion-plan §1).
 * 1920×1080, 30 fps, 750 frames = 25 s, silent.
 * Timing follows Cinematic Director R2 F5 (rhythmic editing — beats
 * compress toward the boss press, then the final frame holds):
 *   S1 title 0–3s · S2 route 3–6.5s · S3 tokenizer 6.5–9.5s ·
 *   S4 sampling 9.5–12s · S5 archipelago 12–14.5s ·
 *   S6 boss press 14.5–17.5s · S7 chart + claims 17.5–25s (hold ≥2.5s)
 */

const theme = themes.light;
const W = 1920;
const H = 1080;

/* ---------------- S1 · Title (frames 0–90) ---------------- */
const SceneTitle: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const contourOpacity = interpolate(frame, [0, 40], [0, 0.07], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const stamp = spring({frame: frame - 18, fps, config: {damping: 13, stiffness: 160, mass: 0.9}});
  const titleScale = interpolate(stamp, [0, 1], [1.6, 1]);
  const captionIn = interpolate(frame, [44, 62], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  return (
    <ChartPaper theme={theme} contourOpacity={contourOpacity} width={W} height={H}>
      <CompassRose ink={theme.ink} size={340} opacity={0.08} style={{right: 120, top: 90}} />
      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <div
          style={{
            fontFamily: fontMono,
            fontSize: 24,
            letterSpacing: '0.4em',
            color: theme.inkMuted,
            opacity: captionIn,
            marginBottom: 26,
          }}
        >
          THE LATENT ATLAS
        </div>
        <div
          style={{
            fontFamily: fontDisplay,
            fontWeight: 700,
            fontSize: 168,
            letterSpacing: '0.03em',
            color: theme.ink,
            transform: `scale(${titleScale})`,
            opacity: interpolate(frame, [16, 22], [0, 1], {
              extrapolateLeft: 'clamp',
              extrapolateRight: 'clamp',
            }),
            lineHeight: 1,
          }}
        >
          GENAI QUEST
        </div>
        <div
          style={{
            fontFamily: fontMono,
            fontSize: 30,
            color: theme.ink,
            opacity: captionIn,
            marginTop: 34,
          }}
        >
          A field guide to how LLMs actually work
        </div>
      </div>
    </ChartPaper>
  );
};

/* ---------------- S2 · The route across six territories (90–195) ---------------- */
const NODES = [
  {x: 210, y: 700},
  {x: 480, y: 520},
  {x: 760, y: 640},
  {x: 1040, y: 430},
  {x: 1330, y: 560},
  {x: 1640, y: 380},
];
const ROUTE_D =
  'M 210 700 C 320 620, 390 580, 480 520 C 580 452, 660 590, 760 640 C 870 695, 950 500, 1040 430 C 1140 352, 1240 510, 1330 560 C 1440 622, 1540 450, 1640 380';

const SceneRoute: React.FC = () => {
  const frame = useCurrentFrame();
  const draw = interpolate(frame, [6, 66], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.bezier(...EASE_ROUTE),
  });
  return (
    <ChartPaper theme={theme} contourOpacity={0.07} width={W} height={H}>
      <svg width={W} height={H} style={{position: 'absolute', inset: 0}}>
        <DrawnPath d={ROUTE_D} progress={draw} stroke={theme.ink} strokeWidth={3.5} />
        {NODES.map((n, i) => {
          const inked = interpolate(draw, [i / 6, i / 6 + 0.1], [0, 1], {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
          });
          const accent = i === 0 ? WORLDS[0].accentLight : theme.inkMuted;
          return (
            <g key={i} opacity={i < 2 ? 1 : 0.45 + inked * 0.55}>
              <circle cx={n.x} cy={n.y} r={26} fill={theme.surface} stroke={theme.ink} strokeWidth={3} />
              <circle cx={n.x} cy={n.y} r={19} fill={accent} opacity={inked} />
              <text
                x={n.x}
                y={n.y + 2}
                textAnchor="middle"
                dominantBaseline="middle"
                fontFamily={fontDisplay}
                fontWeight={700}
                fontSize={24}
                fill={inked > 0.5 ? theme.surface : theme.ink}
              >
                {i + 1}
              </text>
            </g>
          );
        })}
      </svg>
      {WORLDS.map((w, i) => (
        <div key={w.n} style={{position: 'absolute', left: NODES[i].x - 150, top: NODES[i].y + 44, width: 300, textAlign: 'center'}}>
          <StampIn delay={14 + i * 9}>
            <div style={{fontFamily: fontMono, fontSize: 19, color: theme.ink, letterSpacing: '0.08em'}}>
              {w.territory.toUpperCase()}
            </div>
            <div style={{fontFamily: fontMono, fontSize: 15, color: theme.inkMuted, marginTop: 3}}>
              {w.title}
            </div>
          </StampIn>
        </div>
      ))}
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: 120,
          textAlign: 'center',
          fontFamily: fontMono,
          fontSize: 26,
          letterSpacing: '0.3em',
          color: theme.inkMuted,
        }}
      >
        SIX TERRITORIES · ONE ROUTE
      </div>
    </ChartPaper>
  );
};

/* ---------------- S3 · Tokenizer lab (195–285) ---------------- */
const SceneTokenizer: React.FC = () => {
  const frame = useCurrentFrame();
  const litSlot = frame < 30 ? 1 : frame < 55 ? 3 : 0;
  const pieces = frame < 30 ? [] : frame < 55 ? ['', 'ing'] : ['chart', 'ing', ' the', ' lat', 'ent'];
  const shown = pieces.filter(Boolean);
  const count = Math.floor(
    interpolate(frame, [20, 74], [0, 13.999], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}),
  );
  const countShown = frame < 20 ? 0 : Math.min(14, count + (frame >= 74 ? 1 : 0));
  return (
    <ChartPaper theme={theme} contourOpacity={0.06} width={W} height={H}>
      <div style={{position: 'absolute', left: 150, top: 130}}>
        <div style={{fontFamily: fontMono, fontSize: 22, letterSpacing: '0.3em', color: theme.inkMuted}}>
          WORLD 1 · THE TOKEN COAST
        </div>
        <div style={{fontFamily: fontDisplay, fontWeight: 700, fontSize: 64, color: theme.ink, marginTop: 10}}>
          Feed it text. Count the pieces.
        </div>
        <div style={{fontFamily: fontMono, fontSize: 28, color: theme.ink, marginTop: 26}}>
          “Charting the latent space!”
        </div>
      </div>
      <div style={{position: 'absolute', left: 200, top: 400, transform: 'scale(1.55)', transformOrigin: 'left top'}}>
        <SortingMachine theme={theme} litSlot={litSlot} pieces={shown} />
      </div>
      <div
        style={{
          position: 'absolute',
          right: 190,
          top: 470,
          textAlign: 'center',
          border: `2.5px solid ${theme.ink}`,
          backgroundColor: theme.surface,
          padding: '34px 52px',
          borderRadius: 10,
        }}
      >
        <div style={{fontFamily: fontDisplay, fontWeight: 700, fontSize: 120, color: theme.ink, lineHeight: 1}}>
          {countShown}
        </div>
        <div style={{fontFamily: fontMono, fontSize: 26, color: theme.inkMuted, marginTop: 8}}>tokens</div>
      </div>
    </ChartPaper>
  );
};

/* ---------------- S4 · Sampling visualiser (285–360) ---------------- */
const SceneSampling: React.FC = () => {
  const frame = useCurrentFrame();
  const sweep = interpolate(frame, [8, 48], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  // Temperature sweep reshapes the pockets: flat → peaked.
  const flat = [1, 1, 1, 1, 1, 1];
  const peaked = [8, 3.4, 1.6, 0.8, 0.4, 0.2];
  const pockets = flat.map((f, i) => f + (peaked[i] - f) * sweep);
  const rotation = interpolate(frame, [48, 70], [0, 200], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.out(Easing.cubic),
  });
  const temp = (0.2 + sweep * 1.3).toFixed(1);
  return (
    <ChartPaper theme={theme} contourOpacity={0.06} width={W} height={H}>
      <div style={{position: 'absolute', left: 150, top: 130}}>
        <div style={{fontFamily: fontMono, fontSize: 22, letterSpacing: '0.3em', color: theme.inkMuted}}>
          WORLD 1 · SAMPLING
        </div>
        <div style={{fontFamily: fontDisplay, fontWeight: 700, fontSize: 64, color: theme.ink, marginTop: 10}}>
          Temperature re-cuts the wheel.
        </div>
        <div style={{fontFamily: fontMono, fontSize: 30, color: theme.ink, marginTop: 30}}>
          T = {temp}
        </div>
        <div
          style={{
            width: 430,
            height: 12,
            backgroundColor: theme.surface,
            border: `2px solid ${theme.ink}`,
            borderRadius: 6,
            marginTop: 14,
          }}
        >
          <div style={{width: `${sweep * 100}%`, height: '100%', backgroundColor: EMBER_FILL, borderRadius: 4}} />
        </div>
      </div>
      <div style={{position: 'absolute', right: 240, top: 300}}>
        <RouletteWheel
          theme={theme}
          pockets={pockets}
          labels={[' the', ' cat', ' dog', ' sat', ' ran', '▁']}
          litPocket={frame >= 68 ? 0 : -1}
          rotation={rotation}
          size={560}
        />
      </div>
      {frame >= 68 ? (
        <div style={{position: 'absolute', right: 330, top: 900, fontFamily: fontMono, fontSize: 28, color: theme.ink}}>
          drawn: <span style={{backgroundColor: EMBER_FILL, padding: '4px 12px', borderRadius: 6, border: `2px solid ${theme.ink}`}}> the</span>
        </div>
      ) : null}
    </ChartPaper>
  );
};

/* ---------------- S5 · Vector Archipelago (360–435) ---------------- */
const SceneArchipelago: React.FC = () => {
  const frame = useCurrentFrame();
  const routes = interpolate(frame, [14, 48], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.bezier(...EASE_ROUTE),
  });
  return (
    <ChartPaper theme={theme} contourOpacity={0.06} width={W} height={H}>
      <div style={{position: 'absolute', left: 150, top: 130}}>
        <div style={{fontFamily: fontMono, fontSize: 22, letterSpacing: '0.3em', color: WORLDS[2].accentLight}}>
          WORLD 3 · THE VECTOR ARCHIPELAGO
        </div>
        <div style={{fontFamily: fontDisplay, fontWeight: 700, fontSize: 64, color: theme.ink, marginTop: 10}}>
          Meaning has a geography.
        </div>
      </div>
      <div style={{position: 'absolute', left: 430, top: 330, transform: 'scale(1.45)', transformOrigin: 'left top'}}>
        <Archipelago theme={theme} accent={WORLDS[2].accentLight} routeProgress={routes} readouts={routes > 0.85 ? 3 : 0} />
      </div>
    </ChartPaper>
  );
};

/* ---------------- S6 · Boss gate + the press (435–525) ---------------- */
const SceneBossPress: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const gateDraw = interpolate(frame, [4, 34], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.bezier(...EASE_ROUTE),
  });
  const press = spring({frame: frame - 40, fps, config: {damping: 12, stiffness: 170, mass: 0.9}});
  const sealScale = interpolate(press, [0, 1], [1.7, 1]);
  const fogLift = interpolate(frame, [52, 82], [0.55, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const captionIn = interpolate(frame, [56, 70], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  return (
    <ChartPaper theme={theme} contourOpacity={0.06} width={W} height={H}>
      <div style={{position: 'absolute', left: 460, top: 140, width: 1000, height: 800}}>
        <PlateFrame theme={theme} width={1000} height={800} drawProgress={gateDraw} inset={6} />
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <div style={{fontFamily: fontMono, fontSize: 22, letterSpacing: '0.34em', color: theme.inkMuted}}>
            THE GATEKEEPER
          </div>
          <div
            style={{
              transform: `scale(${sealScale}) rotate(-6deg)`,
              opacity: interpolate(frame, [38, 43], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}),
              marginTop: 36,
            }}
          >
            <Seal theme={theme} accent={WORLDS[3].accentLight} size={330} topLabel="GENAI QUEST" bottomLabel="BOSS PASSED" />
          </div>
          <div
            style={{
              fontFamily: fontDisplay,
              fontWeight: 700,
              fontSize: 52,
              color: theme.ink,
              marginTop: 44,
              opacity: captionIn,
            }}
          >
            Boss passed. World 4 unlocked.
          </div>
        </div>
      </div>
      {/* Fog over the whole scene lifts after the press. */}
      <div style={{position: 'absolute', inset: 0, backgroundColor: theme.bg, opacity: fogLift}} />
    </ChartPaper>
  );
};

/* ---------------- S7 · The Chart + claims (525–750, held) ---------------- */
const SceneChart: React.FC = () => {
  const frame = useCurrentFrame();
  const route = interpolate(frame, [10, 50], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.bezier(...EASE_ROUTE),
  });
  const claimsIn = interpolate(frame, [86, 108], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const miniNodes = WORLDS.map((w, i) => ({x: 84 + i * 114, y: i % 2 === 0 ? 120 : 190, w}));
  const miniRoute =
    'M ' + miniNodes.map((n) => `${n.x} ${n.y}`).join(' L ');
  return (
    <ChartPaper theme={theme} contourOpacity={0.07} width={W} height={H}>
      <div
        style={{
          position: 'absolute',
          left: 560,
          top: 120,
          width: 800,
          height: 640,
          backgroundColor: theme.surface,
          border: `2.5px solid ${theme.ink}`,
          borderRadius: 12,
          boxShadow: '0 18px 50px rgba(0,0,0,0.16)',
          padding: '44px 30px',
        }}
      >
        <div style={{textAlign: 'center', fontFamily: fontMono, fontSize: 19, letterSpacing: '0.3em', color: theme.inkMuted}}>
          GENAI QUEST · THE CHART
        </div>
        <svg width={740} height={300} style={{display: 'block', margin: '26px auto 0'}}>
          <DrawnPath d={miniRoute} progress={route} stroke={theme.ink} strokeWidth={2.5} />
          {miniNodes.map((n, i) => (
            <g key={n.w.n}>
              <circle cx={n.x} cy={n.y} r={17} fill={theme.surface} stroke={theme.ink} strokeWidth={2} />
              <circle
                cx={n.x}
                cy={n.y}
                r={11.5}
                fill={n.w.accentLight}
                opacity={interpolate(route, [i / 6, i / 6 + 0.08], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})}
              />
            </g>
          ))}
        </svg>
        <div style={{display: 'flex', justifyContent: 'space-around', fontFamily: fontMono, fontSize: 24, color: theme.ink, marginTop: 6}}>
          <span>XP 3,100</span>
          <span>6 worlds charted</span>
          <span>Rank: Atlas Keeper</span>
        </div>
      </div>
      <div style={{position: 'absolute', left: 0, right: 0, top: 830, textAlign: 'center', opacity: claimsIn}}>
        <div style={{fontFamily: fontMono, fontSize: 31, color: theme.ink}}>
          Free · No API key · Works offline · Beginner → Advanced
        </div>
        <div style={{fontFamily: fontMono, fontSize: 25, color: WORLDS[0].accentLight, marginTop: 16}}>
          jthiruveedula.github.io/GenAI-quest
        </div>
      </div>
      {/* Contour breath under the held final frame. */}
      <Contours ink={theme.ink} opacity={0.03} width={W} height={H} />
    </ChartPaper>
  );
};

export const LaunchTrailer: React.FC = () => {
  useSpaceGrotesk();
  return (
    <AbsoluteFill style={{backgroundColor: theme.bg}}>
      <Sequence from={0} durationInFrames={90}>
        <SceneTitle />
      </Sequence>
      <Sequence from={90} durationInFrames={105}>
        <SceneRoute />
      </Sequence>
      <Sequence from={195} durationInFrames={90}>
        <SceneTokenizer />
      </Sequence>
      <Sequence from={285} durationInFrames={75}>
        <SceneSampling />
      </Sequence>
      <Sequence from={360} durationInFrames={75}>
        <SceneArchipelago />
      </Sequence>
      <Sequence from={435} durationInFrames={90}>
        <SceneBossPress />
      </Sequence>
      <Sequence from={525} durationInFrames={225}>
        <SceneChart />
      </Sequence>
    </AbsoluteFill>
  );
};
