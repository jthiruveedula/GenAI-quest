import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { TerritoryEmblem } from "../../../src/components/atlas/emblems";
import { TerritoryArt, TerritoryVignette } from "../../../src/components/atlas/territory-art";

const WORLDS = ["world-01", "world-02", "world-03", "world-04", "world-05", "world-06"];

describe.each([
  ["TerritoryVignette", (id: string) => <TerritoryVignette worldId={id} />],
  ["TerritoryEmblem", (id: string) => <TerritoryEmblem worldId={id} />],
])("%s", (_name, draw) => {
  const render = (id: string) => renderToStaticMarkup(draw(id));

  it("draws every world as a decorative svg, identically each time", () => {
    for (const id of WORLDS) {
      const markup = render(id);
      expect(markup).toMatch(/^<svg[^>]* aria-hidden="true"/);
      expect(markup).toMatch(/^<svg[^>]* focusable="false"/);
      expect(markup).toContain("<path");
      expect(markup).not.toMatch(/NaN|undefined/);
      expect(render(id)).toBe(markup);
    }
  });

  it("gives the six worlds six different drawings", () => {
    const drawings = WORLDS.map((id) => render(id).replaceAll(id, ""));
    expect(new Set(drawings).size).toBe(WORLDS.length);
  });
});

describe("TerritoryArt fog", () => {
  it("marks the art group only when fogged", () => {
    const art = (fogged: boolean) =>
      renderToStaticMarkup(
        <svg>
          <TerritoryArt worldId="world-01" fogged={fogged} />
        </svg>,
      );
    expect(art(true)).toContain('data-fogged="true"');
    expect(art(false)).not.toContain("data-fogged");
  });
});
