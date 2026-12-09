/**
 * Geometry helpers shared by the concept figures. Angles are in degrees,
 * 0 degrees is twelve o clock and angles run clockwise, matching how a
 * reader scans a dial. Every coordinate is rounded to two decimals so the
 * emitted path strings stay short and stable across renders.
 */
import type { CSSProperties } from "react";

/** Round to two decimals. */
export function r2(n: number): number {
  return Math.round(n * 100) / 100;
}

/** Point on a circle of radius r around (cx, cy) at angle deg. */
export function polar(cx: number, cy: number, r: number, deg: number): [number, number] {
  const rad = ((deg - 90) * Math.PI) / 180;
  return [r2(cx + r * Math.cos(rad)), r2(cy + r * Math.sin(rad))];
}

/** Ring segment between radii r0 (inner) and r1 (outer), from angle a0 to a1. */
export function donutWedge(cx: number, cy: number, r0: number, r1: number, a0: number, a1: number): string {
  const large = a1 - a0 > 180 ? 1 : 0;
  const [x0, y0] = polar(cx, cy, r1, a0);
  const [x1, y1] = polar(cx, cy, r1, a1);
  const [x2, y2] = polar(cx, cy, r0, a1);
  const [x3, y3] = polar(cx, cy, r0, a0);
  return `M${x0} ${y0} A${r1} ${r1} 0 ${large} 1 ${x1} ${y1} L${x2} ${y2} A${r0} ${r0} 0 ${large} 0 ${x3} ${y3} Z`;
}

/** Pie slice of radius r from angle a0 to a1. */
export function pieSlice(cx: number, cy: number, r: number, a0: number, a1: number): string {
  const large = a1 - a0 > 180 ? 1 : 0;
  const [x0, y0] = polar(cx, cy, r, a0);
  const [x1, y1] = polar(cx, cy, r, a1);
  return `M${cx} ${cy} L${x0} ${y0} A${r} ${r} 0 ${large} 1 ${x1} ${y1} Z`;
}

/** Open circular arc of radius r from angle a0 clockwise to a1. */
export function arc(cx: number, cy: number, r: number, a0: number, a1: number): string {
  const large = a1 - a0 > 180 ? 1 : 0;
  const [x0, y0] = polar(cx, cy, r, a0);
  const [x1, y1] = polar(cx, cy, r, a1);
  return `M${x0} ${y0} A${r} ${r} 0 ${large} 1 ${x1} ${y1}`;
}

/**
 * Chevron arrowhead as polyline points, tip at (x1, y1), aimed along the
 * direction from (x0, y0) to (x1, y1). For a curve, pass its last control
 * point as (x0, y0).
 */
export function arrowHead(x0: number, y0: number, x1: number, y1: number, size = 5): string {
  const a = Math.atan2(y1 - y0, x1 - x0);
  const lx = x1 - size * Math.cos(a - Math.PI / 6);
  const ly = y1 - size * Math.sin(a - Math.PI / 6);
  const rx = x1 - size * Math.cos(a + Math.PI / 6);
  const ry = y1 - size * Math.sin(a + Math.PI / 6);
  return `${r2(lx)},${r2(ly)} ${r2(x1)},${r2(y1)} ${r2(rx)},${r2(ry)}`;
}

/** Stagger offset for a figure animation, scaled by the world motion scale. */
export function delay(ms: number): CSSProperties {
  return { animationDelay: `calc(${ms}ms * var(--motion-scale, 1))` };
}
