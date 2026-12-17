import { useRef } from "react";
import { SETTLE, TRACE } from "../../labs/motion";
import {
  buildRoute,
  type Pt,
  type StopState,
} from "./chart-model";
import "./map.css";
import { useChartScene } from "./useChartScene";

export interface ChartStopModel {
  readonly state: StopState;
  /** Text inside the waypoint (order number, check, or G for the gate). */
  readonly mark: string;
  /** Name printed beside the waypoint (hidden on narrow screens). */
  readonly label?: string;
}

interface Props {
  readonly w: number;
  readonly h: number;
  readonly pts: readonly Pt[];
  readonly stops: readonly ChartStopModel[];
  readonly labels?: readonly { x: number; y: number; anchor: "start" | "end" }[];
  readonly contours: readonly string[];
  /** Lamp glow centre/radius; omitted for small charts. */
  readonly lamp?: { cx: number; cy: number; r: number; dx: number; dy: number };
  readonly arrived: number;
  readonly share: number;
  readonly ariaLabel: string;
  readonly uid: string;
  /** false = static first frame: no GSAP, no draw-in (default true). */
  readonly animate?: boolean;
}

/**
 * The night chart: contour terrain, the planned route (dotted), the
 * travelled route (brass, ink-drawn by GSAP), waypoints, and a lamp that
 * sweeps the map while it is on screen. Rendered in its END state; on
 * desktop with motion allowed it is drawn in on mount — the route takes one
 * Trace scene per leg travelled, each waypoint seals as the ink reaches it,
 * and the current waypoint's lamp pulses once. The sweep and the contour
 * parallax pause/scrub with scroll. Mobile and reduced-motion sessions get
 * the finished chart and no GSAP at all.
 */
export function RouteChart({
  w,
  h,
  pts,
  stops,
  labels,
  contours,
  lamp,
  arrived,
  share,
  ariaLabel,
  uid,
  animate = true,
}: Props) {
  const rootRef = useRef<HTMLDivElement>(null);
  const route = buildRoute(pts, arrived, share);

  const armed = useChartScene(rootRef, ({ gsap, ScrollTrigger, ease, lampSeconds }, root) => {
    const q = gsap.utils.selector(root);
    const leg = TRACE.sceneDurationMs / 1000;
    const draw = Math.max(route.legs * leg, TRACE.durationMs / 1000);
    const seal = SETTLE.drawDurationMs / 1000;

    const tl = gsap.timeline();
    tl.fromTo(
      q(".gq-route-lit"),
      { strokeDashoffset: 1 },
      { strokeDashoffset: 0, duration: draw, ease: ease.trace },
      0,
    );
    q<SVGGElement>(".gq-wp").forEach((el, i) => {
      // A waypoint seals when the ink reaches it; those ahead of the
      // route (open, locked) settle in once the ink has stopped.
      const at = i <= arrived ? Math.min(i * leg, draw) : draw + (i - arrived) * (SETTLE.durationMs / 1000) * 0.5;
      tl.fromTo(el, { opacity: 0, scale: 0.3 }, { opacity: 1, scale: 1, duration: seal, ease: ease.settle }, at);
    });
    tl.fromTo(q(".gq-nib"), { opacity: 0 }, { opacity: 1, duration: seal, ease: ease.settle }, draw);
    tl.fromTo(
      q(".gq-wp__pulse"),
      { scale: 1, opacity: 0.8 },
      { scale: 2.6, opacity: 0, duration: lampSeconds, ease: ease.lamp },
      draw,
    );

    if (lamp) {
      const sweep = gsap.to(q(".gq-lamp"), {
        x: lamp.dx,
        y: lamp.dy,
        duration: lampSeconds * 10,
        ease: "sine.inOut",
        yoyo: true,
        repeat: -1,
      });
      ScrollTrigger.create({
        trigger: root,
        start: "top bottom",
        end: "bottom top",
        onToggle: (self) => (self.isActive ? sweep.resume() : sweep.pause()),
      });
    }
    gsap.to(q(".gq-contours"), {
      y: -h * 0.06,
      ease: "none",
      scrollTrigger: { trigger: root, start: "top top", end: "bottom top", scrub: true },
    });
  }, animate);

  const gradId = `lamp-${uid}`;
  return (
    <div ref={rootRef} className="gq-chart-box" style={{ aspectRatio: `${w} / ${h}` }}>
      <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label={ariaLabel} overflow="visible">
        <defs>
          <radialGradient id={gradId}>
            <stop offset="0" stopColor="var(--scene-lamp)" stopOpacity="0.22" />
            <stop offset="1" stopColor="var(--scene-lamp)" stopOpacity="0" />
          </radialGradient>
        </defs>
        <g className="gq-contours">
          {contours.map((d) => (
            <path key={d} className="gq-contour" d={d} />
          ))}
        </g>
        {lamp && (
          <circle className="gq-lamp" cx={lamp.cx} cy={lamp.cy} r={lamp.r} fill={`url(#${gradId})`} />
        )}
        <path className="gq-route-plan" d={route.full} />
        <path
          className="gq-route-lit"
          d={route.lit}
          pathLength={1}
          style={{ strokeDasharray: 1, strokeDashoffset: armed ? 1 : 0 }}
        />
        <circle
          className="gq-nib"
          cx={route.nib.x}
          cy={route.nib.y}
          r={3.5}
          style={{ opacity: armed ? 0 : 1 }}
        />
        {stops.map((s, i) => {
          const p = pts[i];
          return (
            <g key={i} className="gq-wp" data-state={s.state} style={{ opacity: armed ? 0 : 1 }}>
              {s.state === "current" && (
                <>
                  <circle className="gq-wp__halo" cx={p.x} cy={p.y} r={20} />
                  <circle className="gq-wp__pulse" cx={p.x} cy={p.y} r={12} />
                </>
              )}
              <circle className="gq-wp__dot" cx={p.x} cy={p.y} r={12} />
              <text className="gq-wp__num" x={p.x} y={p.y}>
                {s.mark}
              </text>
            </g>
          );
        })}
        {stops.map((s, i) => {
          const lp = labels?.[i];
          return lp && s.label ? (
            <text key={`l${i}`} className="gq-wp__label" data-state={s.state} x={lp.x} y={lp.y} textAnchor={lp.anchor}>
              {s.label}
            </text>
          ) : null;
        })}
      </svg>
    </div>
  );
}
