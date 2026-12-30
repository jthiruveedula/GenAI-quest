import React from 'react';
import {fontMono, type Theme} from '../tokens';

/**
 * The Anatomy machine cast (design-system §1A) as shared SVG components —
 * the same machines render in lessons, labs, map art, and these videos.
 * Each machine is parameterised by theme + truth-model state; the drawing,
 * the readout, and the caption can never disagree.
 */

/* ------------------------------------------------------------------ */
/* The Sorting Machine — tokenizer (World 1)                           */
/* A brass sorter: text in the chute, pieces drop through sized slots. */
/* ------------------------------------------------------------------ */
export const SortingMachine: React.FC<{
  theme: Theme;
  /** Index of the slot currently lit (-1 = none). */
  litSlot?: number;
  /** Pieces already sorted, shown resting in their slots. */
  pieces?: string[];
  width?: number;
}> = ({theme, litSlot = -1, pieces = [], width = 420}) => {
  const slots = [34, 52, 26, 64, 44];
  const slotX: number[] = [];
  let acc = 70;
  for (const w of slots) {
    slotX.push(acc);
    acc += w + 14;
  }
  const brass = theme.xp;
  return (
    <svg width={width} height={width * 0.78} viewBox="0 0 420 328">
      {/* Feed chute */}
      <polygon points="150,8 270,8 238,58 182,58" fill={theme.surface} stroke={theme.ink} strokeWidth={2.5} />
      <polygon points="150,8 270,8 262,22 158,22" fill={brass} opacity={0.85} />
      {/* Isometric top face */}
      <polygon points="60,86 360,86 392,58 92,58" fill={theme.surface} stroke={theme.ink} strokeWidth={2.5} />
      {/* Body */}
      <rect x={60} y={86} width={300} height={150} fill={theme.surface} stroke={theme.ink} strokeWidth={2.5} />
      <rect x={60} y={86} width={300} height={26} fill={brass} opacity={0.55} />
      {/* Crank */}
      <circle cx={384} cy={150} r={17} fill="none" stroke={theme.ink} strokeWidth={2.5} />
      <line x1={384} y1={150} x2={384} y2={128} stroke={theme.ink} strokeWidth={2.5} />
      <circle cx={384} cy={124} r={5} fill={theme.ink} />
      {/* Sized slots with sorted pieces */}
      {slots.map((w, i) => (
        <g key={i}>
          <rect
            x={slotX[i]}
            y={196}
            width={w}
            height={86}
            fill={i === litSlot ? '#FFB35C' : theme.bg}
            stroke={theme.ink}
            strokeWidth={2}
          />
          {pieces[i] ? (
            <text
              x={slotX[i] + w / 2}
              y={258}
              textAnchor="middle"
              fontFamily={fontMono}
              fontSize={w >= 44 ? 15 : 12}
              fill={theme.ink}
            >
              {pieces[i]}
            </text>
          ) : null}
        </g>
      ))}
      {/* Feet */}
      <rect x={76} y={282} width={26} height={16} fill={theme.ink} />
      <rect x={318} y={282} width={26} height={16} fill={theme.ink} />
      <text x={210} y={152} textAnchor="middle" fontFamily={fontMono} fontSize={13} letterSpacing={3} fill={theme.inkMuted}>
        SORTING MACHINE
      </text>
    </svg>
  );
};

/* ------------------------------------------------------------------ */
/* The Roulette Wheel — sampling (World 1 lab / trailer scene 4)       */
/* Pocket width = probability; the lit pocket is where the draw landed.*/
/* ------------------------------------------------------------------ */
export const RouletteWheel: React.FC<{
  theme: Theme;
  /** Pocket probabilities (need not be normalised). */
  pockets: number[];
  labels: string[];
  litPocket?: number;
  rotation?: number;
  size?: number;
}> = ({theme, pockets, labels, litPocket = -1, rotation = 0, size = 380}) => {
  const total = pockets.reduce((a, b) => a + b, 0);
  const cx = 190;
  const cy = 190;
  const r = 168;
  let a0 = -Math.PI / 2;
  const arcs = pockets.map((p, i) => {
    const sweep = (p / total) * Math.PI * 2;
    const a1 = a0 + sweep;
    const large = sweep > Math.PI ? 1 : 0;
    const d = [
      `M ${cx} ${cy}`,
      `L ${cx + r * Math.cos(a0)} ${cy + r * Math.sin(a0)}`,
      `A ${r} ${r} 0 ${large} 1 ${cx + r * Math.cos(a1)} ${cy + r * Math.sin(a1)}`,
      'Z',
    ].join(' ');
    const mid = a0 + sweep / 2;
    const labelPos = {
      x: cx + (r - 42) * Math.cos(mid),
      y: cy + (r - 42) * Math.sin(mid),
    };
    a0 = a1;
    return {d, labelPos, key: i};
  });
  return (
    <svg width={size} height={size} viewBox="0 0 380 380">
      <g transform={`rotate(${rotation} 190 190)`}>
        {arcs.map((arc, i) => (
          <g key={arc.key}>
            <path
              d={arc.d}
              fill={i === litPocket ? '#FFB35C' : i % 2 === 0 ? theme.surface : theme.bg}
              stroke={theme.ink}
              strokeWidth={2}
            />
            <text
              x={arc.labelPos.x}
              y={arc.labelPos.y}
              textAnchor="middle"
              dominantBaseline="middle"
              fontFamily={fontMono}
              fontSize={14}
              fill={theme.ink}
            >
              {labels[i]}
            </text>
          </g>
        ))}
        <circle cx={cx} cy={cy} r={30} fill={theme.surface} stroke={theme.ink} strokeWidth={2.5} />
        <circle cx={cx} cy={cy} r={6} fill={theme.ink} />
      </g>
      {/* Pointer */}
      <polygon points="190,2 178,26 202,26" fill={theme.danger} stroke={theme.ink} strokeWidth={1.5} />
    </svg>
  );
};

/* ------------------------------------------------------------------ */
/* The Archive Crane & Lighthouse — retrieval (World 3 / trailer)      */
/* Islands, a query point, dotted retrieval routes, the beam's scroll. */
/* ------------------------------------------------------------------ */
export const Archipelago: React.FC<{
  theme: Theme;
  accent: string;
  /** 0..1 — how far the retrieval routes have drawn. */
  routeProgress: number;
  /** Show cos-similarity readouts. */
  readouts?: number;
  width?: number;
}> = ({theme, accent, routeProgress, readouts = 0, width = 760}) => {
  const islands = [
    {x: 150, y: 250, r: 62},
    {x: 400, y: 150, r: 52},
    {x: 610, y: 265, r: 70},
  ];
  const query = {x: 385, y: 320};
  const cos = ['cos 0.87', 'cos 0.81', 'cos 0.74'];
  return (
    <svg width={width} height={width * 0.55} viewBox="0 0 760 418">
      {islands.map((isle, i) => (
        <g key={i}>
          <ellipse cx={isle.x} cy={isle.y} rx={isle.r} ry={isle.r * 0.42} fill={theme.surface} stroke={theme.ink} strokeWidth={2} />
          <ellipse cx={isle.x} cy={isle.y - 6} rx={isle.r * 0.66} ry={isle.r * 0.27} fill="none" stroke={theme.ink} strokeWidth={1.2} opacity={0.5} />
          {/* Scrolls on the stacks */}
          <rect x={isle.x - 16} y={isle.y - 34} width={32} height={10} rx={5} fill={accent} opacity={0.85} />
          <rect x={isle.x - 12} y={isle.y - 22} width={24} height={9} rx={4.5} fill={theme.xp} opacity={0.8} />
        </g>
      ))}
      {islands.map((isle, i) => (
        <path
          key={`route-${i}`}
          d={`M ${query.x} ${query.y} Q ${(query.x + isle.x) / 2} ${Math.min(query.y, isle.y) - 60}, ${isle.x} ${isle.y - 14}`}
          fill="none"
          stroke={accent}
          strokeWidth={2.5}
          strokeDasharray={100}
          strokeDashoffset={100 * (1 - routeProgress)}
          pathLength={100}
          strokeLinecap="round"
        />
      ))}
      {/* Query point */}
      <circle cx={query.x} cy={query.y} r={10} fill={theme.danger} stroke={theme.ink} strokeWidth={2} />
      <text x={query.x} y={query.y + 34} textAnchor="middle" fontFamily={fontMono} fontSize={14} fill={theme.ink}>
        query
      </text>
      {cos.map((label, i) =>
        readouts > i ? (
          <text
            key={label}
            x={islands[i].x}
            y={islands[i].y - islands[i].r * 0.42 - 26}
            textAnchor="middle"
            fontFamily={fontMono}
            fontSize={15}
            fill={theme.ink}
          >
            {label}
          </text>
        ) : null,
      )}
    </svg>
  );
};

/* ------------------------------------------------------------------ */
/* Small signature motifs for stingers W2/W4/W5/W6 (beat 5 glimpse).   */
/* Each takes `progress` 0..1 — the motif traces itself.               */
/* ------------------------------------------------------------------ */
export const PromptTerraces: React.FC<{theme: Theme; accent: string; progress: number}> = ({theme, accent, progress}) => {
  const blocks = [
    {x: 30, y: 150, w: 240},
    {x: 60, y: 108, w: 200},
    {x: 90, y: 66, w: 160},
  ];
  const shown = Math.floor(progress * (blocks.length + 0.99));
  return (
    <svg width={300} height={200} viewBox="0 0 300 200">
      {blocks.slice(0, shown).map((b, i) => (
        <g key={i}>
          <rect x={b.x} y={b.y} width={b.w} height={34} fill={i === shown - 1 ? accent : theme.surface} stroke={theme.ink} strokeWidth={2} />
          <line x1={b.x + 12} y1={b.y + 17} x2={b.x + b.w - 30} y2={b.y + 17} stroke={i === shown - 1 ? theme.surface : theme.inkMuted} strokeWidth={3} />
        </g>
      ))}
      <line x1={10} y1={186} x2={290} y2={186} stroke={theme.ink} strokeWidth={2} />
    </svg>
  );
};

export const AgentLoop: React.FC<{theme: Theme; accent: string; progress: number}> = ({theme, accent, progress}) => {
  const stations = [
    {x: 60, y: 100, label: 'plan'},
    {x: 150, y: 42, label: 'tool'},
    {x: 240, y: 100, label: 'look'},
    {x: 150, y: 158, label: 'act'},
  ];
  const lit = Math.floor(progress * stations.length * 1.2);
  return (
    <svg width={300} height={200} viewBox="0 0 300 200">
      <path d="M 60 100 L 150 42 L 240 100 L 150 158 Z" fill="none" stroke={theme.ink} strokeWidth={1.8} strokeDasharray="5 6" />
      {stations.map((s, i) => (
        <g key={s.label}>
          <circle cx={s.x} cy={s.y} r={19} fill={i < lit ? accent : theme.surface} stroke={theme.ink} strokeWidth={2} />
          <text x={s.x} y={s.y + 36} textAnchor="middle" fontFamily={fontMono} fontSize={12} fill={theme.ink}>
            {s.label}
          </text>
        </g>
      ))}
    </svg>
  );
};

export const ObservatoryGauges: React.FC<{theme: Theme; accent: string; progress: number}> = ({theme, accent, progress}) => {
  const gauges = [
    {cx: 70, label: 'cost', angle: -70 + progress * 90},
    {cx: 170, label: 'ms', angle: -50 + progress * 60},
    {cx: 270, label: 'err', angle: -80 + progress * 110},
  ];
  return (
    <svg width={340} height={170} viewBox="0 0 340 170">
      {gauges.map((g) => (
        <g key={g.label}>
          <circle cx={g.cx} cy={80} r={42} fill={theme.surface} stroke={theme.ink} strokeWidth={2} />
          <line
            x1={g.cx}
            y1={80}
            x2={g.cx + 32 * Math.cos((g.angle * Math.PI) / 180)}
            y2={80 + 32 * Math.sin((g.angle * Math.PI) / 180)}
            stroke={accent}
            strokeWidth={3}
            strokeLinecap="round"
          />
          <circle cx={g.cx} cy={80} r={4} fill={theme.ink} />
          <text x={g.cx} y={146} textAnchor="middle" fontFamily={fontMono} fontSize={12} fill={theme.ink}>
            {g.label}
          </text>
        </g>
      ))}
    </svg>
  );
};

export const LatentStrata: React.FC<{theme: Theme; accent: string; progress: number}> = ({theme, accent, progress}) => {
  const split = progress * 16;
  const layers = [0, 1, 2, 3];
  return (
    <svg width={300} height={190} viewBox="0 0 300 190">
      {layers.map((i) => (
        <g key={i} transform={`translate(${i % 2 === 0 ? -split : split} ${i * 42})`}>
          <polygon
            points="40,26 260,26 282,44 62,44"
            fill={i === 1 ? accent : theme.surface}
            stroke={theme.ink}
            strokeWidth={2}
          />
        </g>
      ))}
      <text x={150} y={186} textAnchor="middle" fontFamily={fontMono} fontSize={12} fill={theme.ink}>
        strata · split → merge
      </text>
    </svg>
  );
};
