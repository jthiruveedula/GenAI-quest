import { ViewTransitionLink } from "../components/ViewTransitionLink";
import "../styles/records.css";

/** A coast that stops being surveyed, a route that ends in a cross. Still. */
function Chart() {
  return (
    <>
      <g stroke="var(--ink-muted)" strokeWidth="1.6" strokeLinejoin="round">
        <path d="M20 1100C60 800 30 480 60 430C90 380 70 340 130 320s60-60 110-55 50-50 100-48 40-42 74-60" />
        <path d="M414 157c20-10 30-30 44-34" strokeDasharray="10 7" />
        <path d="M466 118c30-14 36-30 70-34s50-30 90-28" strokeDasharray="2 9" strokeLinecap="round" />
      </g>
      <g stroke="var(--border-strong)" strokeWidth=".9" opacity=".7">
        <path d="M45 1100C85 800 55 480 85 430c28-46 10-78 62-97s60-60 108-55 54-50 100-48 40-38 70-54" />
        <path d="M72 1100C112 800 82 480 112 430c24-40 10-66 52-82s60-58 104-53 56-46 98-46 36-30 56-44" />
        <path d="M100 1100C140 800 110 480 140 430c20-32 12-52 44-66s58-54 98-50 56-42 92-42" />
      </g>
      <path
        d="M100 372C200 340 190 250 300 232s130-90 190-80"
        stroke="var(--brand)"
        strokeWidth="2"
        strokeDasharray="1 8"
        strokeLinecap="round"
      />
      <circle cx="100" cy="372" r="8" fill="var(--bg)" stroke="var(--brand)" strokeWidth="2" />
      <path d="M482 144l18 18M500 144l-18 18" stroke="var(--danger)" strokeWidth="3" strokeLinecap="round" />
    </>
  );
}

function Compass({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`} stroke="var(--ink-muted)">
      <circle r="52" />
      <circle r="40" strokeDasharray="1 6" />
      <path d="M0-66L9-9 66 0 9 9 0 66-9 9-66 0-9-9z" />
      <path d="M0-66L9-9 0 0zM66 0L9 9 0 0zM0 66L-9 9 0 0zM-66 0L-9-9 0 0z" fill="var(--ink-muted)" />
      <text y="-74" textAnchor="middle" fill="var(--ink-muted)" stroke="none" className="font-mono" fontSize="13">
        N
      </text>
    </g>
  );
}

function Grid({ width, height }: { width: number; height: number }) {
  const lines: string[] = [];
  for (let x = 60; x < width; x += 120) lines.push(`M${x} 0V${height}`);
  for (let y = 60; y < height; y += 100) lines.push(`M0 ${y}H${width}`);
  return <path d={lines.join("")} stroke="var(--border)" />;
}

export default function NotFound() {
  return (
    <div className="gq-page rec-lost px-4 sm:px-6">
      <div className="gq-sheet rec-lost__sheet">
        <svg
          className="rec-lost__art rec-lost__art--wide"
          viewBox="0 0 1070 560"
          preserveAspectRatio="xMaxYMid slice"
          aria-hidden="true"
          fill="none"
        >
          <Grid width={1070} height={560} />
          <g transform="translate(430 70)">
            <Chart />
          </g>
          <Compass x={940} y={420} />
        </svg>
        <svg
          className="rec-lost__art rec-lost__art--tall"
          viewBox="0 0 360 600"
          preserveAspectRatio="xMidYMin slice"
          aria-hidden="true"
          fill="none"
        >
          <Grid width={360} height={600} />
          <g transform="translate(-35 -5) scale(.56)">
            <Chart />
          </g>
          <g transform="translate(276 156) scale(.6)">
            <Compass x={0} y={0} />
          </g>
        </svg>
        <div className="rec-legend">
          <p className="gq-eyebrow !text-inkmuted">Uncharted — no survey exists here</p>
          <h1 className="font-display">This page is off the map</h1>
          <p>The route you followed does not match any surveyed waypoint.</p>
          <ViewTransitionLink to="/" className="rec-btn rec-btn--primary">
            Return to the Atlas
          </ViewTransitionLink>
        </div>
      </div>
    </div>
  );
}
