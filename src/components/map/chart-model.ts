/**
 * Night-chart geometry (art direction A) — pure, DOM-free, testable.
 *
 * The home hero is one route across six waypoints (the six territories).
 * The route is a Catmull-Rom spline converted to cubic segments, so the
 * "lit" part of the route (how far the learner has travelled) can be cut
 * exactly with de Casteljau instead of being estimated from dash lengths.
 */

export const CHART_W = 600;
export const CHART_H = 460;

export interface Pt {
  readonly x: number;
  readonly y: number;
}

/** Waypoint positions, one per territory, in route order (from direction A). */
export const CHART_PTS: readonly Pt[] = [
  { x: 70, y: 400 },
  { x: 210, y: 320 },
  { x: 300, y: 260 },
  { x: 400, y: 180 },
  { x: 460, y: 125 },
  { x: 520, y: 80 },
];

/** Label anchors per waypoint (kept clear of the route and each other). */
export const CHART_LABELS: readonly { x: number; y: number; anchor: "start" | "end" }[] = [
  { x: 88, y: 424, anchor: "start" },
  { x: 226, y: 344, anchor: "start" },
  { x: 316, y: 286, anchor: "start" },
  { x: 416, y: 206, anchor: "start" },
  { x: 444, y: 112, anchor: "end" },
  { x: 504, y: 62, anchor: "end" },
];

/** Contour lines: the terrain the route crosses. Decorative. */
export const CONTOUR_PATHS: readonly string[] = [
  "M40 380 C140 300 220 360 320 290 S500 200 570 240",
  "M60 330 C160 260 240 320 330 250 S480 160 560 190",
  "M80 280 C170 220 250 270 340 210 S470 120 540 140",
  "M110 230 C190 180 260 220 350 170 S460 90 520 95",
  "M150 180 C210 145 270 170 360 130 S450 60 500 55",
  "M20 430 C120 400 200 440 300 410 S470 380 580 420",
];

export type StopState = "charted" | "current" | "open" | "locked";

type Cubic = readonly [Pt, Pt, Pt, Pt];

const mid = (a: Pt, b: Pt, t: number): Pt => ({
  x: a.x + (b.x - a.x) * t,
  y: a.y + (b.y - a.y) * t,
});

function segment(pts: readonly Pt[], i: number): Cubic {
  const p1 = pts[i];
  const p2 = pts[i + 1];
  const p0 = pts[i - 1] ?? p1;
  const p3 = pts[i + 2] ?? p2;
  return [
    p1,
    { x: p1.x + (p2.x - p0.x) / 6, y: p1.y + (p2.y - p0.y) / 6 },
    { x: p2.x - (p3.x - p1.x) / 6, y: p2.y - (p3.y - p1.y) / 6 },
    p2,
  ];
}

/** De Casteljau: the leading part of a cubic, from 0 to u. */
function head(c: Cubic, u: number): Cubic {
  const ab = mid(c[0], c[1], u);
  const bc = mid(c[1], c[2], u);
  const cd = mid(c[2], c[3], u);
  const abc = mid(ab, bc, u);
  const bcd = mid(bc, cd, u);
  return [c[0], ab, abc, mid(abc, bcd, u)];
}

const f = (n: number): string => n.toFixed(1);
const curve = (c: Cubic): string =>
  `C${f(c[1].x)} ${f(c[1].y)} ${f(c[2].x)} ${f(c[2].y)} ${f(c[3].x)} ${f(c[3].y)}`;

/** Share of the leg towards a locked next waypoint a fully surveyed world may cover. */
export const LEG_CAP = 0.85;

export interface RouteGeometry {
  /** The whole planned route — drawn dim. */
  readonly full: string;
  /** The travelled route — drawn in brass, up to the nib. */
  readonly lit: string;
  /** Where the lamp-carrier sits: the end of the lit route. */
  readonly nib: Pt;
  /** Legs travelled (stops reached + share of the next leg) — motion timing. */
  readonly legs: number;
}

/**
 * @param arrived index of the waypoint the learner has reached
 * @param share   0..1, share of that world's waypoints charted; the lit
 *                route leaves the waypoint by up to LEG_CAP of the next leg
 *                and stops short of the next one until its Gatekeeper falls.
 */
export function buildRoute(
  pts: readonly Pt[],
  arrived: number,
  share: number,
): RouteGeometry {
  const last = pts.length - 1;
  const a = Math.max(0, Math.min(arrived, last));
  let full = `M${f(pts[0].x)} ${f(pts[0].y)}`;
  for (let i = 0; i < last; i++) full += ` ${curve(segment(pts, i))}`;

  let lit = `M${f(pts[0].x)} ${f(pts[0].y)}`;
  for (let i = 0; i < a; i++) lit += ` ${curve(segment(pts, i))}`;
  let nib = pts[a];
  let u = 0;
  if (a < last && share > 0) {
    u = Math.min(1, share) * LEG_CAP;
    const part = head(segment(pts, a), u);
    lit += ` ${curve(part)}`;
    nib = part[3];
  }
  return { full, lit, nib, legs: a + u };
}

/** Share of a world's waypoints charted, 0..1 (0 when it has none). */
export function chartedShare(charted: number, total: number): number {
  return total > 0 ? Math.max(0, Math.min(1, charted / total)) : 0;
}

/** Waypoints for a world-scale chart: `count` stops winding across a 600x120 chart. */
export const WORLD_W = 600;
export const WORLD_H = 120;
export function worldPts(count: number): Pt[] {
  const n = Math.max(2, count);
  return Array.from({ length: n }, (_, i) => ({
    x: 44 + (i * (WORLD_W - 88)) / (n - 1),
    y: 62 + 26 * Math.sin(i * 1.35 + 0.4),
  }));
}
export const WORLD_CONTOURS: readonly string[] = [
  "M0 30 C100 6 200 54 300 30 S500 6 600 28",
  "M0 62 C100 38 200 86 300 62 S500 38 600 60",
  "M0 98 C100 74 200 118 300 96 S500 72 600 94",
];
