import React from 'react';
import {fontMono, type Theme} from '../tokens';

/**
 * The rank/Gatekeeper seal — a double-ring stamp with the compass needle.
 * Press Your Seal is the product's signature verb; in video it is drawn,
 * never photographed (remotion-plan §1, vector recreation only).
 */
export const Seal: React.FC<{
  theme: Theme;
  accent: string;
  size: number;
  topLabel: string;
  bottomLabel: string;
}> = ({theme, accent, size, topLabel, bottomLabel}) => (
  <svg width={size} height={size} viewBox="0 0 120 120">
    <circle cx={60} cy={60} r={56} fill="none" stroke={accent} strokeWidth={3.5} />
    <circle cx={60} cy={60} r={47} fill="none" stroke={accent} strokeWidth={1.4} />
    <polygon points="60,30 64.5,58 60,52.5 55.5,58" fill={accent} />
    <polygon points="60,90 55.5,62 60,67.5 64.5,62" fill={accent} opacity={0.4} />
    <text
      x={60}
      y={40}
      textAnchor="middle"
      fontFamily={fontMono}
      fontSize={8.5}
      letterSpacing={1.6}
      fill={theme.ink}
    >
      {topLabel}
    </text>
    <text
      x={60}
      y={92}
      textAnchor="middle"
      fontFamily={fontMono}
      fontSize={8.5}
      letterSpacing={1.6}
      fill={theme.ink}
    >
      {bottomLabel}
    </text>
  </svg>
);

/**
 * Atlas Plate Frame — the double-rule gate border (M-11), drawn with
 * dash-offset so a composition can spend its hero moment drawing it.
 * Rendered as an SVG sized to the parent (width/height in px).
 */
export const PlateFrame: React.FC<{
  theme: Theme;
  width: number;
  height: number;
  drawProgress: number;
  inset?: number;
}> = ({theme, width, height, drawProgress, inset = 10}) => (
  <svg width={width} height={height} style={{position: 'absolute', inset: 0}}>
    <rect
      x={inset}
      y={inset}
      width={width - inset * 2}
      height={height - inset * 2}
      fill="none"
      stroke={theme.ink}
      strokeWidth={2.5}
      pathLength={100}
      strokeDasharray={100}
      strokeDashoffset={100 * (1 - drawProgress)}
    />
    <rect
      x={inset + 9}
      y={inset + 9}
      width={width - (inset + 9) * 2}
      height={height - (inset + 9) * 2}
      fill="none"
      stroke={theme.ink}
      strokeWidth={1.2}
      pathLength={100}
      strokeDasharray={100}
      strokeDashoffset={100 * (1 - drawProgress)}
    />
  </svg>
);
