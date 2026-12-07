import React from 'react';
import {Easing, interpolate, useCurrentFrame} from 'remotion';
import {EASE_STAMP, fontDisplay, fontMono, type Theme} from '../tokens';

/**
 * Stamp grammar (M-05): a lockup that lands like a rubber stamp —
 * scale 1.5 → 1 with the stamp easing, over ~8 frames, opacity snapping in.
 * `delay` is the frame the stamp lands.
 */
export const StampIn: React.FC<{
  delay: number;
  children: React.ReactNode;
  style?: React.CSSProperties;
}> = ({delay, children, style}) => {
  const frame = useCurrentFrame();
  const local = frame - delay;
  const scale = interpolate(local, [0, 8], [1.5, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.bezier(...EASE_STAMP),
  });
  const opacity = interpolate(local, [0, 2], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  return (
    <div style={{opacity, transform: `scale(${scale})`, transformOrigin: 'left center', ...style}}>
      {children}
    </div>
  );
};

/**
 * The world identity lockup (remotion-plan §3, beat 4):
 * "WORLD n" micro mono → display title → territory name in accent ink.
 */
export const WorldLockup: React.FC<{
  worldNumber: number;
  title: string;
  territory: string;
  theme: Theme;
  accent: string;
  delay: number;
  scale?: number;
}> = ({worldNumber, title, territory, theme, accent, delay, scale = 1}) => (
  <div>
    <StampIn delay={delay}>
      <div
        style={{
          fontFamily: fontMono,
          fontSize: 17 * scale,
          letterSpacing: '0.32em',
          color: theme.inkMuted,
        }}
      >
        WORLD {worldNumber}
      </div>
    </StampIn>
    <StampIn delay={delay + 5}>
      <div
        style={{
          fontFamily: fontDisplay,
          fontWeight: 700,
          fontSize: 62 * scale,
          letterSpacing: '0.04em',
          color: theme.ink,
          lineHeight: 1.05,
          marginTop: 6 * scale,
        }}
      >
        {title}
      </div>
    </StampIn>
    <StampIn delay={delay + 10}>
      <div
        style={{
          fontFamily: fontDisplay,
          fontWeight: 500,
          fontSize: 27 * scale,
          color: accent,
          marginTop: 4 * scale,
        }}
      >
        {territory}
      </div>
    </StampIn>
  </div>
);

/**
 * A drawn route segment. Uses pathLength normalisation so `progress`
 * 0→1 draws the path regardless of its true length (M-02 route grammar).
 */
export const DrawnPath: React.FC<{
  d: string;
  progress: number;
  stroke: string;
  strokeWidth?: number;
  dashed?: boolean;
  opacity?: number;
}> = ({d, progress, stroke, strokeWidth = 2.5, dashed = false, opacity = 1}) => (
  <path
    d={d}
    fill="none"
    stroke={stroke}
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeDasharray={dashed ? '7 9' : 100}
    strokeDashoffset={dashed ? 0 : 100 * (1 - progress)}
    pathLength={dashed ? undefined : 100}
    opacity={opacity}
  />
);

/** Waypoint disc: inks in (fills with accent) as the route reaches it. */
export const WaypointDisc: React.FC<{
  cx: number;
  cy: number;
  r?: number;
  label: string;
  inked: number; // 0..1
  ink: string;
  accent: string;
  surface: string;
  pulse?: number; // 0..1 extra ring pulse strength
}> = ({cx, cy, r = 17, label, inked, ink, accent, surface, pulse = 0}) => (
  <g>
    {pulse > 0 ? (
      <circle
        cx={cx}
        cy={cy}
        r={r + 4 + pulse * 10}
        fill="none"
        stroke={accent}
        strokeWidth={2}
        opacity={(1 - pulse) * 0.8}
      />
    ) : null}
    <circle
      cx={cx}
      cy={cy}
      r={r}
      fill={surface}
      stroke={ink}
      strokeWidth={2}
    />
    <circle cx={cx} cy={cy} r={r - 3.5} fill={accent} opacity={inked} />
    <text
      x={cx}
      y={cy + 1}
      textAnchor="middle"
      dominantBaseline="middle"
      fontFamily={fontDisplay}
      fontWeight={700}
      fontSize={r * 0.95}
      fill={inked > 0.5 ? surface : ink}
    >
      {label}
    </text>
  </g>
);
