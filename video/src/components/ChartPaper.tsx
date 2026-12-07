import React from 'react';
import {AbsoluteFill} from 'remotion';
import type {Theme} from '../tokens';

/**
 * Contour-line terrain — the same curves as the .contour pattern in
 * tokens.css, drawn as full-frame SVG so the renderer can fade them
 * (in the app they are static paper; in video they are the establishing
 * shot). `opacity` is the ink opacity of the whole contour set
 * (design: 0.06–0.07 at rest).
 */
export const Contours: React.FC<{
  ink: string;
  opacity: number;
  width: number;
  height: number;
}> = ({ink, opacity, width, height}) => (
  <svg
    width={width}
    height={height}
    viewBox={`0 0 ${width} ${height}`}
    style={{position: 'absolute', inset: 0}}
  >
    <g fill="none" stroke={ink} strokeWidth={1.5} opacity={opacity}>
      <path d={`M-20 ${height * 0.16} C ${width * 0.2} ${height * 0.05}, ${width * 0.38} ${height * 0.3}, ${width * 0.58} ${height * 0.16} S ${width * 0.88} ${height * 0.06}, ${width + 20} ${height * 0.2}`} />
      <path d={`M-20 ${height * 0.24} C ${width * 0.2} ${height * 0.13}, ${width * 0.38} ${height * 0.38}, ${width * 0.58} ${height * 0.24} S ${width * 0.88} ${height * 0.14}, ${width + 20} ${height * 0.28}`} />
      <path d={`M-20 ${height * 0.78} C ${width * 0.18} ${height * 0.64}, ${width * 0.4} ${height * 0.92}, ${width * 0.62} ${height * 0.76} S ${width * 0.9} ${height * 0.68}, ${width + 20} ${height * 0.84}`} />
      <path d={`M-20 ${height * 0.86} C ${width * 0.18} ${height * 0.72}, ${width * 0.4} ${height * 1.0}, ${width * 0.62} ${height * 0.84} S ${width * 0.9} ${height * 0.76}, ${width + 20} ${height * 0.92}`} />
      {/* A surveyed hill: concentric closed contours, upper-left quadrant. */}
      <path d={`M${width * 0.1} ${height * 0.52} C ${width * 0.12} ${height * 0.42}, ${width * 0.24} ${height * 0.4}, ${width * 0.27} ${height * 0.5} C ${width * 0.29} ${height * 0.6}, ${width * 0.16} ${height * 0.64}, ${width * 0.12} ${height * 0.58} C ${width * 0.09} ${height * 0.55}, ${width * 0.09} ${height * 0.55}, ${width * 0.1} ${height * 0.52} Z`} />
      <path d={`M${width * 0.14} ${height * 0.52} C ${width * 0.155} ${height * 0.46}, ${width * 0.22} ${height * 0.45}, ${width * 0.235} ${height * 0.51} C ${width * 0.245} ${height * 0.57}, ${width * 0.18} ${height * 0.59}, ${width * 0.155} ${height * 0.56} C ${width * 0.14} ${height * 0.545}, ${width * 0.135} ${height * 0.545}, ${width * 0.14} ${height * 0.52} Z`} />
    </g>
  </svg>
);

/** Chart paper ground: theme bg + contour set at a given ink opacity. */
export const ChartPaper: React.FC<{
  theme: Theme;
  contourOpacity: number;
  width: number;
  height: number;
  children?: React.ReactNode;
}> = ({theme, contourOpacity, width, height, children}) => (
  <AbsoluteFill style={{backgroundColor: theme.bg}}>
    <Contours ink={theme.ink} opacity={contourOpacity} width={width} height={height} />
    {children}
  </AbsoluteFill>
);

/** The cursor-needle compass rose, ghosted (remotion-plan §3, beat 1). */
export const CompassRose: React.FC<{
  ink: string;
  size: number;
  opacity: number;
  style?: React.CSSProperties;
}> = ({ink, size, opacity, style}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 100 100"
    style={{position: 'absolute', opacity, ...style}}
  >
    <g fill="none" stroke={ink} strokeWidth={1.5}>
      <circle cx={50} cy={50} r={44} />
      <circle cx={50} cy={50} r={30} opacity={0.6} />
    </g>
    {/* Needle: the surveyor's cursor, pointing NNE. */}
    <polygon points="50,8 56,50 50,44 44,50" fill={ink} />
    <polygon points="50,92 44,50 50,56 56,50" fill={ink} opacity={0.35} />
    <circle cx={50} cy={50} r={4} fill={ink} />
  </svg>
);
