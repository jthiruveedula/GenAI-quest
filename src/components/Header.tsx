import { LazyMotion, domAnimation, m } from "motion/react";
import { useSyncExternalStore } from "react";
import { NavLink } from "react-router-dom";
import { loadWorlds } from "../content/loader";
import { rankForProgress, rankForXp, TOP_RANK, xpToNextRank } from "../engine";
import { PRESS_SPRING } from "../labs/motion";
import { useProgress } from "./progress-context";
import { ViewTransitionLink } from "./ViewTransitionLink";
import { XpBar } from "./XpBar";
import { xpMeta } from "./xp-meta";

const NAV = [
  { to: "/", label: "The Atlas", end: true },
  { to: "/placement", label: "Placement", end: false },
  { to: "/card", label: "Your Chart", end: false },
  { to: "/profile", label: "Profile", end: false },
] as const;

const THEME_CYCLE = ["system", "light", "dark"] as const;
const THEME_LABEL: Record<string, string> = {
  system: "Theme: auto",
  light: "Theme: light",
  dark: "Theme: dark",
};

/** Phones put the ring and theme above the tabs; the DOM follows (WCAG 2.4.3). */
const PHONE_QUERY = "(max-width: 699.98px)";

function usePhone() {
  return useSyncExternalStore(
    (notify) => {
      const query = window.matchMedia?.(PHONE_QUERY);
      query?.addEventListener("change", notify);
      return () => query?.removeEventListener("change", notify);
    },
    () => window.matchMedia?.(PHONE_QUERY).matches ?? false,
  );
}

/** The one rank name too long for the status line; assistive tech gets it whole. */
function TopRankShort() {
  return (
    <>
      <span className="gq-mast__grand">Grand </span>Cartographer
    </>
  );
}

/**
 * Masthead (design-system §8.1): compass brand, primary tabs, rank ring,
 * expedition log, theme toggle and a graticule neatline. One sticky row from
 * 700px; two rows that scroll away with the page on phones (--header-h in
 * tokens.css matches). The rank seal press is M-05 —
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
  const xp = progress.lifetimeXp;
  const { next } = xpMeta(xp);
  const phone = usePhone();
  // Top rank is also gated on every boss, so a held save shows its XP alone.
  const rankMeta = next
    ? `${xpToNextRank(xp)} XP to ${next.name}`
    : rank.name === rankForXp(xp).name
      ? `${xp} XP — top rank`
      : `${xp} XP`;
  const shownMeta =
    next?.name === TOP_RANK.name ? (
      <>
        {`${xpToNextRank(xp)} XP to `}
        <TopRankShort />
      </>
    ) : (
      rankMeta
    );

  const tabs = (
    <nav key="nav" aria-label="Primary" className="gq-mast__nav">
      <ul>
        {NAV.map((item) => (
          <li key={item.to}>
            <NavLink to={item.to} end={item.end}>
              {item.label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
  const tools = (
    <div key="tools" className="gq-mast__tools">
      <ViewTransitionLink
        to="/profile"
        className="gq-mast__rank"
        aria-label={`${rank.name}, ${rankMeta}, open profile`}
      >
        <XpBar>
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
              className="gq-ring__seal"
              aria-hidden="true"
              data-initials={rank.name[0]}
            />
          </LazyMotion>
        </XpBar>
        <span className="gq-mast__ranktext">
          <strong>{rank.name}</strong>
          <span>{shownMeta}</span>
        </span>
      </ViewTransitionLink>

      {/* Below 1120px the words leave the ring link for this line (the
          link keeps them for assistive tech, so the copy is hidden). */}
      <div className="gq-mast__status">
        <span className="gq-mast__words" aria-hidden="true">
          <span className="gq-mast__wordrank">
            {rank.name === TOP_RANK.name ? <TopRankShort /> : rank.name}
            {" · "}
          </span>
          {shownMeta}
        </span>
        <div
          className="gq-mast__log"
          role="img"
          aria-label={`Streak: ${streak.current} ${streak.current === 1 ? "day" : "days"}, longest ${streak.longest}, ${streak.freezesBanked} freezes banked`}
        >
          <span className="gq-mast__logword" aria-hidden="true">
            Log
          </span>
          <span>
            {streak.current} day{streak.current === 1 ? "" : "s"}
          </span>
          {streak.freezesBanked > 0 && (
            <span title="Weather days (streak freezes) banked — earned, never sold">
              {streak.freezesBanked} weather
              <span className="gq-mast__days"> day{streak.freezesBanked === 1 ? "" : "s"}</span>
            </span>
          )}
        </div>
      </div>

      <button
        type="button"
        onClick={() => {
          const cur = THEME_CYCLE.indexOf(progress.settings.theme);
          setTheme(THEME_CYCLE[(cur + 1) % THEME_CYCLE.length]);
        }}
        className="gq-mast__theme"
        aria-label={`${THEME_LABEL[progress.settings.theme]}${progress.settings.theme === "system" ? `, now ${resolvedTheme}` : ""}`}
        title={THEME_LABEL[progress.settings.theme]}
      >
        <ThemeIcon theme={progress.settings.theme} resolved={resolvedTheme} />
      </button>
    </div>
  );

  return (
    <header className="gq-shell-header gq-mast">
      {/* Fixed row heights reserve space so the shell never shifts when
          progress hydrates (CLS). */}
      <div className="gq-mast__row">
        <ViewTransitionLink
          to="/"
          className="gq-mast__brand"
          aria-label={`GenAI Quest home, rank ${rank.name}`}
        >
          <CompassMark />
          <span>
            <span className="gq-mast__name">GenAI Quest</span>
            <span className="gq-eyebrow gq-mast__eyebrow">The Latent Atlas</span>
          </span>
        </ViewTransitionLink>

        {phone ? [tools, tabs] : [tabs, tools]}
      </div>
      <div className="gq-neat" aria-hidden="true" />
    </header>
  );
}

function CompassMark() {
  return (
    <svg
      className="shrink-0 text-[var(--ink)]"
      width="40"
      height="40"
      viewBox="0 0 40 40"
      fill="none"
      stroke="currentColor"
      aria-hidden="true"
      focusable="false"
    >
      <circle cx="20" cy="20" r="18.5" />
      <circle cx="20" cy="20" r="14" strokeWidth="0.75" strokeDasharray="1 3.4" />
      <path d="M20 3l3.2 13.8L37 20l-13.8 3.2L20 37l-3.2-13.8L3 20l13.8-3.2z" />
      <path
        d="M20 3l3.2 13.8L20 20zM37 20l-13.8 3.2L20 20zM20 37l-3.2-13.8L20 20zM3 20l13.8-3.2L20 20z"
        fill="currentColor"
        stroke="none"
      />
      <circle cx="20" cy="20" r="2" fill="var(--bg)" stroke="var(--brand)" strokeWidth="1.5" />
    </svg>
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
