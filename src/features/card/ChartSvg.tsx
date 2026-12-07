/**
 * The Chart — the ONE SVG master (panel M1-11).
 *
 * This single layout renders in-app (route /card), rasterises to the
 * downloadable PNG (chart-actions), and is the Remotion workspace's
 * source composition. Designed at 1080×1350 (4:5, design-system §8.7)
 * on the light "chart paper" palette in both themes — a printed
 * artefact carries its own paper.
 *
 * Everything drawn here comes from the ChartModel: the learner's real
 * progress and real lab artefacts. The coastline is generated from
 * their token split / sampling shape (chart-model.ts) — no template
 * art, no invented numbers.
 */

import {
  CHART_INK,
  CHART_MUTED,
  CHART_PAPER,
  CHART_SURFACE,
  CHART_XP,
  chartSeedFingerprint,
  chartTextSummary,
  worldAccent,
  worldStatusLabel,
  type ChartModel,
} from "./chart-model";

const DISPLAY = '"Space Grotesk", system-ui, sans-serif';
const MONO = 'ui-monospace, "SF Mono", Menlo, Consolas, monospace';

function fit(text: string, maxChars: number): string {
  return text.length <= maxChars ? text : `${text.slice(0, maxChars - 1)}…`;
}

/** Visible-space token label (the atlas convention: ␣ marks a space). */
function tokenLabel(token: string): string {
  return token.replace(/ /g, "␣");
}

export function ChartSvg({
  model,
  elementId = "gq-chart-svg",
}: {
  model: ChartModel;
  elementId?: string;
}) {
  const split = model.artefacts.tokenSplit;
  const shape = model.artefacts.samplingShape;
  const recall = model.artefacts.bossRecall;
  const coastAccent = worldAccent("world-01");
  // The printed seed line is the display fingerprint (L-04): a local
  // model carries the raw seed, a shared snapshot already carries the
  // fingerprint — normalise so the same save prints the same line in
  // both, and the raw seed is never rendered into a shareable image.
  const seedDisplay = /^[0-9A-F]{12}$/.test(model.seed)
    ? model.seed
    : chartSeedFingerprint(model.seed);

  // The coastline credit names only the artefacts that actually fed
  // the line (v1.0.1 defect 3c): with neither surveyed, the coast is
  // drawn from the seed alone and the footer must say so.
  const coastlineCredit = (m: ChartModel): string => {
    // artefactSeries draws from the token split when one exists,
    // else the wheel — the credit follows the same precedence.
    if (m.artefacts.tokenSplit !== null) return "COASTLINE GENERATED FROM YOUR TOKEN SPLIT";
    if (m.artefacts.samplingShape !== null) return "COASTLINE GENERATED FROM YOUR SAMPLING WHEEL";
    return "COASTLINE SKETCHED FROM THE SEED — SURVEY A LAB TO INK IT FROM YOUR OWN DATA";
  };

  // Token chips: widths proportional to piece length, scaled to fit
  // the artefact row (912 px of usable width inside the frame).
  const chipWidths = split
    ? split.tokens.map((t) => Math.max(30, t.length * 13 + 14))
    : [];
  const chipTotal = chipWidths.reduce((a, b) => a + b, 0) + Math.max(0, chipWidths.length - 1) * 6;
  const chipScale = chipTotal > 912 ? 912 / chipTotal : 1;
  let chipX = 84;

  const atlasTop = 392;
  const rowH = 60;

  return (
    <svg
      id={elementId}
      viewBox="0 0 1080 1350"
      role="img"
      aria-label={`Your Chart of Latent Space — rank ${model.rankName}, ${model.lifetimeXp} lifetime XP, ${model.levelsCharted} of ${model.levelsTotal} waypoints charted`}
      style={{ width: "100%", height: "auto", display: "block" }}
    >
      {/* Full text alternative (a11y M-2): every datum the chart draws,
          in prose — per-world status, the token split, the sampling
          percentages, the boss recall, the log. CardPage renders the
          same lines as a visually-hidden summary beside the SVG. */}
      <desc>{chartTextSummary(model).join(" ")}</desc>
      <rect x="0" y="0" width="1080" height="1350" fill={CHART_PAPER} />
      {/* Atlas Plate Frame (M1-12): double rule, coordinate ticks, compass. */}
      <rect x="28" y="28" width="1024" height="1294" fill="none" stroke={CHART_INK} strokeWidth="3" />
      <rect x="44" y="44" width="992" height="1262" fill="none" stroke={CHART_INK} strokeWidth="1" />
      <text x="84" y="86" fontFamily={MONO} fontSize="19" letterSpacing="3" fill={CHART_MUTED}>
        THE LATENT ATLAS · SURVEY CHART
      </text>
      <text x="996" y="86" textAnchor="end" fontFamily={MONO} fontSize="19" fill={CHART_MUTED}>
        {model.date}
      </text>
      <g transform="translate(952,150)">
        <circle r="36" fill="none" stroke={CHART_INK} strokeWidth="2" />
        <circle r="29" fill="none" stroke={CHART_INK} strokeWidth="1" />
        <polygon points="0,-26 7,6 0,1 -7,6" fill={CHART_INK} />
        <text y="-46" textAnchor="middle" fontFamily={MONO} fontSize="17" fill={CHART_MUTED}>
          N
        </text>
      </g>

      <text x="84" y="168" fontFamily={DISPLAY} fontWeight="700" fontSize="57" fill={CHART_INK}>
        Your Chart of Latent Space
      </text>

      {/* Rank seal + instrument readouts. */}
      <g transform="translate(148,272)">
        <circle r="62" fill={CHART_SURFACE} stroke={CHART_INK} strokeWidth="3" />
        <circle r="52" fill="none" stroke={CHART_INK} strokeWidth="1" />
        <text
          y="8"
          textAnchor="middle"
          fontFamily={DISPLAY}
          fontWeight="700"
          fontSize="26"
          fill={CHART_INK}
        >
          {model.rankName
            .split(" ")
            .map((w) => w[0])
            .slice(0, 3)
            .join("")}
        </text>
      </g>
      <text x="238" y="258" fontFamily={DISPLAY} fontWeight="700" fontSize="34" fill={CHART_INK}>
        {fit(model.rankName, 34)}
      </text>
      <text x="238" y="296" fontFamily={MONO} fontSize="21" fill={CHART_MUTED}>
        {model.lifetimeXp} LIFETIME XP · {model.levelsCharted}/{model.levelsTotal} WAYPOINTS
        CHARTED
      </text>
      <text x="238" y="326" fontFamily={MONO} fontSize="21" fill={CHART_MUTED}>
        EXPEDITION LOG: {model.expeditionDays} DAYS LONGEST · {model.currentStreak} CURRENT
      </text>
      <rect x="84" y="352" width="912" height="10" fill="none" stroke={CHART_INK} strokeWidth="1" />
      <rect
        x="84"
        y="352"
        width={Math.round(912 * Math.min(1, Math.max(0, model.routeInk)))}
        height="10"
        fill={CHART_XP}
      />

      {/* The mini-atlas: the route, inked to real progress. */}
      {model.worlds.map((world, i) => {
        const cy = atlasTop + 26 + i * rowH;
        const accent = worldAccent(world.worldId);
        return (
          <g key={world.worldId}>
            {i > 0 && (
              <line
                x1="110"
                y1={cy - rowH + 26}
                x2="110"
                y2={cy - 26}
                stroke={CHART_INK}
                strokeWidth="2"
                strokeDasharray={world.passed ? undefined : "5 6"}
                opacity="0.55"
              />
            )}
            <circle
              cx="110"
              cy={cy}
              r="26"
              fill={world.passed ? accent : CHART_PAPER}
              stroke={accent}
              strokeWidth="3"
              strokeDasharray={world.passed ? undefined : "5 5"}
            />
            <text
              x="110"
              y={cy + 8}
              textAnchor="middle"
              fontFamily={DISPLAY}
              fontWeight="700"
              fontSize="24"
              fill={world.passed ? "#FFFFFF" : accent}
            >
              {world.passed ? "✓" : world.order}
            </text>
            <text x="160" y={cy - 2} fontFamily={DISPLAY} fontWeight="700" fontSize="27" fill={CHART_INK}>
              {fit(world.territoryName, 30)}
            </text>
            <text x="160" y={cy + 24} fontFamily={MONO} fontSize="18" fill={CHART_MUTED}>
              WORLD {world.order} — {fit(world.title.toUpperCase(), 26)} · {world.levelsCharted}/
              {world.levelsTotal} WAYPOINTS ·{" "}
              {worldStatusLabel(world)}
            </text>
          </g>
        );
      })}

      {/* Artefact block — the learner's own lab work, in mono. */}
      <text x="84" y="792" fontFamily={MONO} fontSize="19" letterSpacing="3" fill={CHART_MUTED}>
        SURVEY ARTEFACTS — FROM YOUR OWN LAB WORK
      </text>
      {split ? (
        <g>
          <text x="84" y="826" fontFamily={MONO} fontSize="20" fill={CHART_INK}>
            TOKEN SPLIT · {fit(split.levelTitle.toUpperCase(), 40)} · {split.tokens.length} PIECES
          </text>
          <text x="84" y="852" fontFamily={MONO} fontSize="18" fill={CHART_MUTED}>
            “{fit(split.text, 74)}”
          </text>
          {split.tokens.map((token, i) => {
            const w = chipWidths[i] * chipScale;
            const x = chipX;
            chipX += w + 6 * chipScale;
            return (
              <g key={i}>
                <rect
                  x={x}
                  y="866"
                  width={Math.max(16, w - 4)}
                  height="34"
                  fill={CHART_SURFACE}
                  stroke={CHART_INK}
                  strokeWidth="1.5"
                />
                <text
                  x={x + (Math.max(16, w - 4)) / 2}
                  y="889"
                  textAnchor="middle"
                  fontFamily={MONO}
                  fontSize="17"
                  fill={CHART_INK}
                >
                  {fit(tokenLabel(token), 10)}
                </text>
              </g>
            );
          })}
        </g>
      ) : (
        <text x="84" y="826" fontFamily={MONO} fontSize="20" fill={CHART_MUTED}>
          TOKEN SPLIT — NOT YET SURVEYED
        </text>
      )}

      {shape ? (
        <g>
          <text x="84" y="926" fontFamily={MONO} fontSize="20" fill={CHART_INK}>
            THE WHEEL · “{fit(shape.prompt, 30)} …” · DISTRIBUTION SHAPE
          </text>
          {shape.entries.slice(0, 5).map((entry, i) => (
            <g key={entry.token}>
              <text x="84" y={950 + i * 20} fontFamily={MONO} fontSize="18" fill={CHART_INK}>
                {fit(tokenLabel(entry.token), 12)}
              </text>
              <rect
                x="240"
                y={937 + i * 20}
                width={Math.round(560 * entry.probability)}
                height="13"
                fill={worldAccent("world-01")}
              />
              <text x="816" y={950 + i * 20} fontFamily={MONO} fontSize="18" fill={CHART_MUTED}>
                {(entry.probability * 100).toFixed(1)}%
              </text>
            </g>
          ))}
        </g>
      ) : (
        <text x="84" y="926" fontFamily={MONO} fontSize="20" fill={CHART_MUTED}>
          SAMPLING WHEEL — NOT YET SURVEYED
        </text>
      )}

      {recall ? (
        <text x="84" y="1062" fontFamily={MONO} fontSize="20" fill={CHART_INK}>
          GATEKEEPER RECALL · {fit(recall.territoryName.toUpperCase(), 26)} ·{" "}
          {(recall.score01 * 100).toFixed(0)}% FAULT SET
          {recall.grade ? ` · SURVEY GRADE ${recall.grade}` : ""}
        </text>
      ) : (
        <text x="84" y="1062" fontFamily={MONO} fontSize="20" fill={CHART_MUTED}>
          GATEKEEPER RECALL — NO GATEKEEPER FACED YET
        </text>
      )}

      {/* The generated coastline: drawn from the artefacts above. */}
      <path d={model.coastlinePath} fill="none" stroke={coastAccent} strokeWidth="3" strokeLinejoin="round" />
      {model.contourPaths.map((d, i) => (
        <path
          key={i}
          d={d}
          fill="none"
          stroke={coastAccent}
          strokeWidth="1.5"
          opacity={i === 0 ? 0.4 : 0.22}
          strokeLinejoin="round"
        />
      ))}
      <text x="84" y="1216" fontFamily={MONO} fontSize="17" fill={CHART_MUTED}>
        {coastlineCredit(model)} — SEED {seedDisplay}
      </text>

      <text x="84" y="1278" fontFamily={MONO} fontSize="18" letterSpacing="2" fill={CHART_MUTED}>
        GENAI QUEST · THE LATENT ATLAS
      </text>
      <text x="996" y="1278" textAnchor="end" fontFamily={MONO} fontSize="18" fill={CHART_MUTED}>
        CHARTED {model.date}
      </text>
    </svg>
  );
}
