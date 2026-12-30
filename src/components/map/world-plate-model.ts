/**
 * Geometry for a world page's header plate: where the territory art sits in
 * the 1120x520 sheet, and where the route's stations stand on each landform.
 * Ports are in the art's own local box (territory-art.tsx), in route order:
 * the five spine waypoints, then the Gatekeeper.
 */
export type Port = readonly [number, number];

export const PLATE_W = 1120;
export const PLATE_H = 520;
export const PLATE_ART = { x: 748, y: 262, scale: 1.9 } as const;

const PORTS: Record<string, readonly Port[]> = {
  "world-01": [[-140, -40], [-70, -42], [-24, 4], [32, 46], [88, 80], [152, 100]],
  "world-02": [[-160, 88], [-126, 52], [-90, 18], [-52, -16], [-18, -50], [0, -108]],
  "world-03": [[-112, -48], [-64, -76], [-22, 6], [34, 68], [92, -54], [140, -22]],
  "world-04": [[-150, 54], [-92, 24], [-34, -30], [34, 32], [92, 42], [140, 70]],
  "world-05": [[-128, 50], [-104, 14], [-60, 56], [20, 44], [82, 20], [0, -34]],
  "world-06": [[-150, -70], [-100, -40], [-36, -12], [30, 14], [92, -20], [150, -82]],
};

/** `count` points evenly spaced by length along a polyline. */
function resample(path: readonly Port[], count: number): Port[] {
  const lengths = path.slice(1).map((p, i) => Math.hypot(p[0] - path[i]![0], p[1] - path[i]![1]));
  const total = lengths.reduce((a, b) => a + b, 0);
  return Array.from({ length: count }, (_, k) => {
    let left = count > 1 ? (total * k) / (count - 1) : 0;
    let i = 0;
    while (i < lengths.length - 1 && left > lengths[i]!) left -= lengths[i++]!;
    const t = Math.min(1, left / lengths[i]!);
    const [ax, ay] = path[i]!;
    const [bx, by] = path[i + 1]!;
    return [ax + (bx - ax) * t, ay + (by - ay) * t];
  });
}

/** Station positions in sheet coordinates for a world with `count` stops. */
export function plateStations(worldId: string, count: number): Port[] {
  const ports = PORTS[worldId] ?? PORTS["world-01"]!;
  const local = count === ports.length ? ports : resample(ports, count);
  return local.map(([x, y]) => [PLATE_ART.x + x * PLATE_ART.scale, PLATE_ART.y + y * PLATE_ART.scale]);
}
