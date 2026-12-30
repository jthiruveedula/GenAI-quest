import { describe, expect, it } from "vitest";
import { PLATE_H, PLATE_W, plateStations } from "../../../src/components/map/world-plate-model";

describe("plateStations", () => {
  const six = plateStations("world-02", 6);

  it.each([1, 4, 9])("spaces %i stations along the same path, inside the sheet", (count) => {
    const stations = plateStations("world-02", count);
    expect(stations).toHaveLength(count);
    expect(stations[0]).toEqual(six[0]);
    if (count > 1) {
      expect(stations.at(-1)![0]).toBeCloseTo(six.at(-1)![0]);
      expect(stations.at(-1)![1]).toBeCloseTo(six.at(-1)![1]);
    }
    for (const [x, y] of stations) {
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThanOrEqual(PLATE_W);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(y).toBeLessThanOrEqual(PLATE_H);
    }
  });
});
