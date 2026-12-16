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
 * review, 2026-12-06, source-map attribution; the 4.6 KB figure once
 * quoted here described only the LazyMotion stub, not the runtime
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
      {/* Mobile: row 1 = brand + icon theme toggle; row 2 = XP + log.
          sm+: everything on one row. Fixed min-heights reserve space so
          the shell never shifts when progress hydrates (CLS). */}
      <div className="mx-auto flex max-w-[var(--w-page)] flex-wrap items-center gap-x-3 gap-y-1 px-4 pt-2 sm:gap-x-4 sm:px-6">
        <ViewTransitionLink
          to="/"
          className="flex min-h-11 items-center gap-2 rounded-[var(--radius-card)] sm:gap-3"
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
              className="grid size-10 shrink-0 place-items-center rounded-full border-2 border-double border-[var(--brand)] font-mono text-[0.6rem] font-bold uppercase leading-tight tracking-wide text-[var(--brand)] before:content-[attr(data-initials)] sm:size-11"
              aria-hidden="true"
              data-initials={rank.name
                .split(" ")
                .map((w) => w[0])
                .join("")}
            />
          </LazyMotion>
          <span className="leading-tight">
            <span className="block font-display text-lg font-bold tracking-tight">
              GenAI Quest
            </span>
            <span className="gq-eyebrow block !text-inkmuted !tracking-[0.08em]">
              Rank: {rank.name}
            </span>
            <span className="sr-only">, back to the Atlas</span>
          </span>
        </ViewTransitionLink>

        <button
          type="button"
          onClick={() => {
            const cur = THEME_CYCLE.indexOf(progress.settings.theme);
            setTheme(THEME_CYCLE[(cur + 1) % THEME_CYCLE.length]);
          }}
          className="order-2 ml-auto grid size-11 shrink-0 place-items-center rounded-full border border-[var(--border-strong)] text-ink sm:order-last sm:ml-0"
          aria-label={`${THEME_LABEL[progress.settings.theme]}. Currently ${resolvedTheme === "dark" ? "dark chart" : "light chart"}${progress.settings.theme === "system" ? " (auto)" : ""}. Activate to change theme.`}
          title={THEME_LABEL[progress.settings.theme]}
        >
          <ThemeIcon theme={progress.settings.theme} resolved={resolvedTheme} />
        </button>

        <div className="order-3 flex min-h-7 w-full min-w-0 flex-1 items-center gap-3 sm:ml-auto sm:w-auto sm:flex-none sm:justify-end">
          <XpBar />
          <div
            className="flex shrink-0 items-center gap-2 whitespace-nowrap font-mono text-micro text-inkmuted"
            role="img"
            aria-label={`Expedition log: ${streak.current} day streak, longest ${streak.longest}, ${streak.freezesBanked} weather days banked`}
          >
            <span aria-hidden="true" className="gq-eyebrow !text-inkmuted">
              Log
            </span>
            <span>
              {streak.current} day{streak.current === 1 ? "" : "s"}
            </span>
            {streak.freezesBanked > 0 && (
              <span title="Weather days (streak freezes) banked — earned, never sold">
                · {streak.freezesBanked}
                <span className="sr-only sm:not-sr-only"> weather day{streak.freezesBanked === 1 ? "" : "s"}</span>
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Nav: never clips — it scrolls horizontally with snap, and a
          fade edge (mask) signals more on narrow screens. */}
      <nav aria-label="Primary" className="mx-auto max-w-[var(--w-page)] px-4 sm:px-6">
        <ul className="gq-nav-scroll flex snap-x snap-mandatory gap-1 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {NAV.map((item) => (
            <li key={item.to} className="snap-start">
              <NavLink
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `flex min-h-11 items-center rounded-full px-3 text-sm whitespace-nowrap sm:px-4 ${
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

/** Sun / moon / half-disc ("auto") — currentColor, decorative. */
function ThemeIcon({ theme, resolved }: { theme: string; resolved: string }) {
  const common = {
    width: 20,
    height: 20,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };
  if (theme === "system") {
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="8" />
        <path d="M12 4v16" />
        <path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor" stroke="none" />
      </svg>
    );
  }
  return resolved === "dark" ? (
    <svg {...common}>
      <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" />
    </svg>
  ) : (
    <svg {...common}>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </svg>
  );
}
