/**
 * Territory art: one hand-plotted landform per world, deterministic (seeded)
 * and dependency-free. Everything is drawn in a local box x -180..180,
 * y -120..120.
 *
 * Colour: one variable, --art-ink (default --accent), with landform fills
 * from --art-paper (default --bg). Set them on any ancestor: --scene-wN /
 * --scene-bg inside a night-chart plate, --accent-wN on paper. Line classes
 * (.ink .fine .wash .bg .solid .tile .bg-line) live in styles/index.css and
 * are scoped to .gq-art.
 *
 * `fogged` dims the drawing only; never wrap text in it.
 */
import type { ReactNode, SVGProps } from "react";

type Point = [number, number];
type PathExtra = Omit<SVGProps<SVGPathElement>, "d" | "className">;

const rnd = (seed: number) => {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
};
const f = (n: number) => Math.round(n * 10) / 10;
const line = (pts: Point[]) => "M" + pts.map((p) => `${f(p[0])} ${f(p[1])}`).join("L");

/** Catmull-Rom through the points, emitted as cubic beziers. */
function smooth(p: Point[], closed = true): string {
  const n = p.length;
  const at = (i: number) => (closed ? p[(i + n) % n] : p[Math.max(0, Math.min(n - 1, i))]);
  let d = `M${f(p[0][0])} ${f(p[0][1])}`;
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const a = at(i - 1), b = at(i), c = at(i + 1), e = at(i + 2);
    d += `C${f(b[0] + (c[0] - a[0]) / 6)} ${f(b[1] + (c[1] - a[1]) / 6)} ${f(c[0] - (e[0] - b[0]) / 6)} ${f(c[1] - (e[1] - b[1]) / 6)} ${f(c[0])} ${f(c[1])}`;
  }
  return d + (closed ? "Z" : "");
}

function blob(cx: number, cy: number, rx: number, ry: number, seed: number, amp = 0.2, n = 14): string {
  const r = rnd(seed);
  const p: Point[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const k = 1 + (r() - 0.5) * 2 * amp;
    p.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]);
  }
  return smooth(p);
}

/** A drawing surface: appends keyed shapes in paint order. */
function sheet() {
  const nodes: ReactNode[] = [];
  return {
    nodes,
    path(d: string, cls = "ink", extra: PathExtra = {}) {
      nodes.push(<path key={nodes.length} className={cls} d={d} {...extra} />);
    },
    circle(x: number, y: number, r: number, cls = "ink", extra: Omit<SVGProps<SVGCircleElement>, "className"> = {}) {
      nodes.push(<circle key={nodes.length} className={cls} cx={f(x)} cy={f(y)} r={r} {...extra} />);
    },
    add(node: (key: number) => ReactNode) {
      nodes.push(node(nodes.length));
    },
  };
}
type Sheet = ReturnType<typeof sheet>;

/** Token Coast: the shoreline itself is cut into unequal pieces. */
function tokenCoast(s: Sheet) {
  const shore: Point[] = [[-178, -66], [-128, -74], [-96, -46], [-52, -52], [-30, -18], [4, -10], [12, 26], [50, 36], [62, 70], [112, 74], [134, 104], [176, 112]];
  s.path(smooth(shore, false) + "L176 120L-178 120Z", "wash");
  for (let i = 1; i <= 5; i++) {
    s.path(smooth(shore.map((p): Point => [p[0] + i * 7.5, p[1] - i * 9]), false), "fine", {
      opacity: f(0.75 - i * 0.12),
      strokeDasharray: `${40 - i * 6} ${i * 3}`,
    });
  }
  s.path(smooth(shore, false), "ink", { style: { strokeWidth: 2.6 }, strokeDasharray: "34 5 13 5 52 5 21 5 8 5" });
  s.path(smooth([[-178, -18], [-124, -22], [-96, 8], [-52, 16], [-34, 52], [8, 68], [18, 120]], false), "fine", { opacity: 0.55 });
  s.path(smooth([[-178, 34], [-130, 36], [-100, 66], [-66, 78], [-58, 120]], false), "fine", { opacity: 0.4 });
  // Token tiles washing ashore: unequal widths.
  const tiles = [[-46, -86, 30, -9], [-12, -76, 14, 7], [8, -62, 42, -4], [44, -34, 20, 12], [68, -24, 12, -10], [62, 4, 34, 6], [104, 24, 17, -7], [96, -52, 26, 9]];
  for (const [x, y, w, a] of tiles) {
    s.add((key) => (
      <g key={key} transform={`rotate(${a} ${x + w / 2} ${y + 6})`}>
        <rect className="tile" x={x} y={y} width={w} height={12} rx={2} />
        <path className="fine" d={`M${x + 4} ${y + 6}h${w - 8}`} />
      </g>
    ));
  }
  // A compass whose needle is a text cursor.
  s.circle(138, -76, 25, "fine");
  s.circle(138, -76, 19, "fine", { strokeDasharray: "1 4" });
  s.path("M138 -108v10M138 -54v10M106 -76h10M160 -76h10");
  s.path("M138 -90v28M132 -90h12M132 -62h12", "ink", { style: { strokeWidth: 2.2 } });
}

/** Script Terraces: stacked steps, each ruled with lines of script. */
function scriptTerraces(s: Sheet) {
  const r = rnd(7);
  const tiers = [[-176, 62, 352, 44], [-146, 26, 292, 36], [-110, -8, 222, 34], [-70, -42, 148, 34], [-36, -76, 82, 34]];
  tiers.forEach(([x, y, w, h], i) => {
    const d = `M${x} ${y + h}V${y + 8}q0-8 8-8H${x + w * 0.3}q6 0 6 6t6 6H${x + w * 0.62}q6 0 6-6t6-6H${x + w - 8}q8 0 8 8V${y + h}`;
    s.path(d + "Z", "bg");
    s.path(d + "Z", "wash", { opacity: 0.5 + i * 0.12 });
    s.path(d);
    const mid = x + w / 2;
    for (let row = 0; row < (i === 4 ? 2 : 1); row++) {
      let cx = x + 12 + row * 8;
      while (cx < x + w - 20) {
        const len = Math.min(8 + r() * 30, x + w - 12 - cx);
        if (Math.abs(cx + len / 2 - mid) > 22) s.path(`M${f(cx)} ${y + 19 + row * 8}h${f(len)}`, "fine", { style: { strokeWidth: 1.8 } });
        cx += len + 6;
      }
    }
    for (let hx = x + 6; hx < x + w - 4; hx += 7) {
      if (Math.abs(hx - mid) > 22) s.path(`M${f(hx)} ${y + h}v-7`, "fine", { opacity: 0.55 });
    }
    // The stair: one link in the chain.
    for (let step = 0; step < 5; step++) s.path(`M${mid - 14 + step} ${y + 8 + step * ((h - 12) / 4)}h${28 - step * 2}`);
  });
  s.path("M0 -76V-108l30 9-30 9");
  s.path("M-178 108H178", "fine");
  s.path("M-160 116H-40M20 116H150", "fine", { opacity: 0.5 });
}

/** Vector Archipelago: gridded sea, clustered islands, sight lines, lighthouse. */
function vectorArchipelago(s: Sheet) {
  for (let x = -168; x <= 168; x += 21) {
    for (let y = -105; y <= 105; y += 21) s.circle(x, y, 1.1, "solid", { opacity: 0.38 });
  }
  const isles = [
    [-112, -48, 40, 28, 11], [-64, -76, 19, 14, 5], [-140, -2, 15, 12, 9],
    [92, -54, 34, 27, 23], [140, -22, 17, 14, 31], [130, -88, 13, 10, 41],
    [34, 68, 52, 33, 53], [104, 76, 20, 16, 61], [-36, 90, 17, 12, 71], [-116, 66, 27, 21, 83],
  ];
  for (const [x, y, rx, ry, seed] of isles) {
    const coast = blob(x, y, rx, ry, seed, 0.28, 11);
    s.path(coast, "bg");
    s.path(coast, "wash");
    s.path(coast);
    s.path(blob(x, y, rx * 0.5, ry * 0.5, seed + 3, 0.25, 9), "fine");
  }
  // The query pin and its three nearest neighbours.
  const q: Point = [-22, 6];
  const nearest: Point[] = [[-112, -48], [34, 68], [92, -54]];
  for (const t of nearest) s.path(line([q, t]), "ink", { strokeDasharray: "1 6", style: { strokeWidth: 2.2 } });
  s.circle(q[0], q[1], 34, "fine", { strokeDasharray: "3 5" });
  s.circle(q[0], q[1], 62, "fine", { strokeDasharray: "3 5", opacity: 0.5 });
  s.path(`M${q[0] - 7} ${q[1]}h14M${q[0]} ${q[1] - 7}v14`, "ink", { style: { strokeWidth: 2.4 } });
  s.path("M28 68L32 36h8l4 32Z", "bg");
  s.path("M28 68L32 36h8l4 32ZM30 52h12M31 36v-8h10v8M29 28l7-7 7 7");
  s.path("M45 30l30-9M45 34l30 8M27 30l-28-10M27 34l-28 7", "fine");
}

/** Toolworks Highlands: hachured hills; trails that loop back to tool stations. */
function toolworksHighlands(s: Sheet) {
  const hill = (x: number, y: number, rx: number, ry: number, seed: number) => {
    const r = rnd(seed);
    let d = "";
    for (const [k0, k1, n] of [[0.34, 0.62, 26], [0.68, 1, 40]]) {
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + r() * 0.06;
        const j = 0.92 + r() * 0.16;
        d += line([
          [x + Math.cos(a) * rx * k0 * j, y + Math.sin(a) * ry * k0 * j],
          [x + Math.cos(a) * rx * k1 * j, y + Math.sin(a) * ry * k1 * j],
        ]);
      }
    }
    s.path(d, "fine", { style: { strokeWidth: 1.2 } });
    s.path(blob(x, y, rx * 0.26, ry * 0.26, seed, 0.2, 8));
  };
  hill(-104, -52, 70, 52, 3);
  hill(92, -44, 82, 60, 8);
  hill(-20, 72, 62, 42, 14);
  const trail = smooth([[-150, 54], [-92, 24], [-34, -30], [6, -68], [34, -26], [-2, 10], [-40, -8], [-26, 24], [34, 32], [92, 42], [140, 70], [104, 98], [58, 76], [66, 42]], false);
  s.path(trail, "bg-line");
  s.path(trail, "ink", { strokeDasharray: "7 5", style: { strokeWidth: 2.2 } });
  s.path("M-6 -73l14 4-9 11M-33 -18l-8 10 14 3M112 101l-10-4 8-11", "ink", { style: { strokeWidth: 2 } });
  for (const [x, y] of [[-150, 54], [34, 32], [140, 70], [6, -68]]) {
    s.add((key) => <rect key={key} className="bg" x={x - 9} y={y - 9} width={18} height={18} rx={3} />);
    s.path(`M${x - 4} ${y - 4}l8 8M${x + 4} ${y - 4}l-8 8`);
  }
  s.path("M-150 45V16l22 7-22 7M140 61V34l22 7-22 7");
}

/** Observatory Plateau: mesa, dome, sight lines, gauge, trace spans. */
function observatoryPlateau(s: Sheet) {
  const top: Point[] = [[-160, 30], [-138, -4], [-92, -12], [-70, -34], [70, -34], [96, -10], [150, -2], [164, 30], [120, 50], [20, 44], [-60, 56], [-128, 50]];
  s.path(line(top) + "Z", "wash");
  s.path(line(top) + "Z");
  const edge: Point[] = [[-160, 30], [-128, 50], [-60, 56], [20, 44], [120, 50], [164, 30]];
  let cliff = "";
  edge.slice(1).forEach((b, i) => {
    const a = edge[i];
    const n = Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 6);
    for (let k = 0; k < n; k++) {
      const x = a[0] + ((b[0] - a[0]) * k) / n;
      const y = a[1] + ((b[1] - a[1]) * k) / n;
      cliff += `M${f(x)} ${f(y)}v${12 + ((k * 7) % 11)}`;
    }
  });
  s.path(cliff, "fine");
  for (const [x, y] of [[-150, -74], [-84, -108], [86, -108], [160, -66], [170, -20]]) {
    s.path(`M0 -34L${x} ${y}`, "fine", { strokeDasharray: "10 4 2 4" });
    s.path(`M${x} ${y - 6}l6 10h-12z`);
  }
  for (const r of [44, 66]) s.path(`M${-r} -34A${r} ${r} 0 0 1 ${r} -34`, "fine", { strokeDasharray: "1 5" });
  s.path("M-28 -34v-8h56v8M-24 -42a24 24 0 0 1 48 0Z", "bg");
  s.path("M-28 -34v-8h56v8M-24 -42a24 24 0 0 1 48 0M-3 -66l5 24M7 -65l6 23M8 -58l26-20 6 8-26 18");
  // Gauge.
  s.circle(-104, 14, 22, "bg");
  s.circle(-104, 14, 22);
  for (let i = 0; i <= 8; i++) {
    const a = Math.PI * (0.8 + (i * 1.4) / 8);
    s.path(line([[-104 + Math.cos(a) * 17, 14 + Math.sin(a) * 17], [-104 + Math.cos(a) * 21, 14 + Math.sin(a) * 21]]), "fine");
  }
  s.path("M-104 14l11-11", "ink", { style: { strokeWidth: 2.4 } });
  // Trace spans.
  for (const [x, y, w] of [[34, -14, 92], [44, -3, 40], [72, 8, 30], [96, 19, 42], [110, 30, 18]]) {
    s.add((key) => <rect key={key} className="solid" x={x} y={y} width={w} height={6} rx={1} opacity={0.85} />);
  }
  s.path("M-170 98H170");
  for (let x = -170; x <= 170; x += 10) s.path(`M${x} 98v${x % 50 === 0 ? 10 : 5}`, "fine");
}

/** Deep Latent: crowded depth contours, strata, the fold at the sheet's edge. */
function deepLatent(s: Sheet) {
  for (let i = 0; i < 9; i++) {
    s.path(blob(-52 + i * 2, -24 + i * 1.5, 112 - i * 12, 82 - i * 8.8, 5, 0.17, 13), i % 3 === 0 ? "ink" : "fine", {
      opacity: f(0.55 + i * 0.05),
    });
  }
  for (let i = 0; i < 5; i++) s.path(blob(92, -20, 62 - i * 12, 52 - i * 10, 19, 0.16, 11), i % 2 ? "fine" : "ink");
  let ticks = "";
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * Math.PI * 2;
    ticks += line([[-36 + Math.cos(a) * 36, -12 + Math.sin(a) * 27], [-36 + Math.cos(a) * 29, -12 + Math.sin(a) * 21]]);
  }
  s.path(ticks);
  // Strata: the first band is washed down to the foot of the box.
  [62, 76, 88, 104].forEach((y, i) => {
    const r = rnd((i + 1) * 9);
    const p: Point[] = [];
    for (let x = -176; x <= 176; x += 44) p.push([x, y + (r() - 0.5) * 11]);
    const layer = smooth(p, false);
    if (i === 0) {
      s.path(layer + "L176 120L-176 120Z", "wash");
      s.path(layer);
    } else {
      s.path(layer, i === 3 ? "ink" : "fine");
    }
  });
  let hatch = "";
  for (let i = 0; i < 9; i++) {
    const len = f(Math.min(34, 88 - i * 10));
    hatch += `M${96 + i * 10} -112l${len} ${len}`;
  }
  s.path(hatch, "fine");
  s.path("M84 -112Q122 -100 128 -76T176 -38", "ink", { strokeDasharray: "2 5" });
  s.path("M22 -112V56", "fine", { strokeDasharray: "14 4 2 4", opacity: 0.6 });
}

const DRAWINGS: Record<string, (s: Sheet) => void> = {
  "world-01": tokenCoast,
  "world-02": scriptTerraces,
  "world-03": vectorArchipelago,
  "world-04": toolworksHighlands,
  "world-05": observatoryPlateau,
  "world-06": deepLatent,
};

const cache = new Map<string, ReactNode[]>();

/** Shapes never change for a world, so each one is plotted once per session. */
function shapes(worldId: string): ReactNode[] {
  let nodes = cache.get(worldId);
  if (!nodes) {
    const s = sheet();
    DRAWINGS[worldId]?.(s);
    nodes = s.nodes;
    cache.set(worldId, nodes);
  }
  return nodes;
}

export interface TerritoryArtProps {
  /** Content id, world-01 to world-06. Unknown ids draw nothing. */
  worldId: string;
  fogged?: boolean;
}

/** The landform as a <g>; position it with a parent transform. */
export function TerritoryArt({ worldId, fogged = false }: TerritoryArtProps) {
  return (
    <g className="gq-art" data-territory={worldId} data-fogged={fogged || undefined}>
      {shapes(worldId)}
    </g>
  );
}

/** The landform as a self-contained decorative picture; size it with CSS. */
export function TerritoryVignette({ worldId, fogged, className }: TerritoryArtProps & { className?: string }) {
  return (
    <svg className={className} viewBox="-182 -124 364 250" aria-hidden="true" focusable="false">
      <TerritoryArt worldId={worldId} fogged={fogged} />
    </svg>
  );
}
