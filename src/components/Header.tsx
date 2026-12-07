import { LazyMotion, domAnimation, m } from "motion/react";
import { NavLink } from "react-router-dom";
import { loadWorlds } from "../content/loader";
import { rankForProgress } from "../engine";
import { PRESS_SPRING } from "../labs/motion";
import { useProgress } from "./progress-context";
import { ViewTransitionLink } from "./ViewTransitionLink";
import { XpBar } from "./XpBar";

const NAV = [
  { to: "/", label: "The Atlas", end: true },
  { to: "/placement", label: "Placement", end: false },
  { to: "/card", label: "Your Chart", end: false },
  { to: "/profile", label: "Profile", end: false },
] as const;

const THEME_CYCLE = ["system", "light", "dark"] as const;
const THEME_LABEL: Record<string, string> = {
  system: "Theme: follow device",
  light: "Theme: light chart",
  dark: "Theme: dark chart",
};

/**
 * Sticky shell header (design-system §8.1): rank seal, XP bar, expedition
 * log strip, primary nav, theme toggle. The rank seal press is M-05 —
 * the product's only overshoot — fired by keying the seal on rank name so
 * a promotion re-mounts it through the Motion spring. LazyMotion strict
 * mode + domAnimation keeps the FEATURE SET minimal — but the Motion
 * runtime itself measures ~34 KB gz of the entry chunk (performance
 * review, 2026-12-06, source-map attribution; the "~4.6 KB gz" figure
 * once quoted here described only the LazyMotion stub, not the runtime
 * the `m` components pull). Accepted for M1: the seal spring is the
 * product's signature interaction and the entry holds ~63 KB gz of
 * headroom; re-measure if the entry ever approaches ~170 KB gz.
 *
 * The spring is THE Press (panel R2, Sound & Motion Finding 2):
 * PRESS_SPRING from src/labs/motion.ts — stiffness 380, damping 26,
 * mass 0.9 at the reference worlds. The values live in exactly one
 * module; the header imports them, never restates them (a drift test
 * pins this). The old 320/17 spring (ζ≈0.47) made the seal boing.
 *
 * Cinematic F1: the header element carries .gq-shell-header
 * (view-transition-name: gq-header in tokens.css) so it holds frame
 * across route cuts — the frame is constant, only the scene changes.
 */
export function Header() {
  const { progress, resolvedTheme, setTheme } = useProgress();
  const rank = rankForProgress(
    progress,
    loadWorlds().map((w) => w.id),
  );
  const streak = progress.streak;

  return (
    <header className="gq-shell-header sticky top-0 z-40 border-b border-[var(--border)] bg-[var(--bg)]/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-[1120px] flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2 sm:px-6">
        <ViewTransitionLink
          to="/"
          className="flex items-center gap-3 rounded-[var(--radius-card)]"
          aria-label="GenAI Quest — the Atlas"
        >
          <LazyMotion features={domAnimation} strict>
            <m.span
              key={rank.name}
              initial={{ scale: 1.6, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{
                type: "spring",
                stiffness: PRESS_SPRING.stiffness,
                damping: PRESS_SPRING.damping,
                mass: PRESS_SPRING.mass,
              }}
              className="grid size-11 shrink-0 place-items-center rounded-full border-2 border-double border-[var(--brand)] font-display text-[0.6rem] font-bold uppercase leading-tight tracking-wide text-[var(--brand)]"
              role="img"
              aria-label={`Rank seal: ${rank.name}`}
            >
              {rank.name
                .split(" ")
                .map((w) => w[0])
                .join("")}
            </m.span>
          </LazyMotion>
          <span className="leading-tight">
            <span className="block font-display text-lg font-bold tracking-tight">
              GenAI Quest
            </span>
            <span className="block text-[0.75rem] uppercase tracking-[0.04em] text-inkmuted">
              Rank: {rank.name}
            </span>
          </span>
        </ViewTransitionLink>

        <XpBar />

        <div
          className="flex items-center gap-2 font-mono text-[0.75rem] text-inkmuted"
          role="img"
          aria-label={`Expedition log: ${streak.current} day streak, longest ${streak.longest}, ${streak.freezesBanked} weather days banked`}
        >
          <span aria-hidden="true" className="font-display font-bold uppercase">
            Log
          </span>
          <span>
            {streak.current} day{streak.current === 1 ? "" : "s"}
          </span>
          {streak.freezesBanked > 0 && (
            <span title="Weather days (streak freezes) banked — earned, never sold">
              · {streak.freezesBanked} weather day
              {streak.freezesBanked === 1 ? "" : "s"}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => {
            const cur = THEME_CYCLE.indexOf(progress.settings.theme);
            setTheme(THEME_CYCLE[(cur + 1) % THEME_CYCLE.length]);
          }}
          className="ml-auto min-h-11 rounded-[var(--radius-card)] border border-[var(--border)] px-3 text-sm"
          aria-label={`${THEME_LABEL[progress.settings.theme]}. Activate to change theme.`}
        >
          {resolvedTheme === "dark" ? "Dark chart" : "Light chart"}
          {progress.settings.theme === "system" ? " (auto)" : ""}
        </button>
      </div>

      <nav aria-label="Primary" className="mx-auto max-w-[1120px] px-4 sm:px-6">
        <ul className="flex gap-1 overflow-x-auto pb-2">
          {NAV.map((item) => (
            <li key={item.to}>
              <NavLink
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `flex min-h-11 items-center rounded-full px-4 text-sm whitespace-nowrap ${
                    isActive
                      ? "bg-[var(--brand)] text-[var(--on-brand)]"
                      : "text-inkmuted hover:text-ink"
                  }`
                }
              >
                {item.label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  );
}
