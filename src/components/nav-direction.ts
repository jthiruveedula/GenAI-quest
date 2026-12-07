/**
 * Navigation direction for the directional View Transition cuts
 * (Cinematic F2, panel R2). Forward navigation RISES into place;
 * return navigation SETTLES down from −6 px (tokens.css selects the
 * keyframes via `html[data-nav="back"]`).
 *
 * The rule is dumb and total, per the review: a link is "back" when its
 * target is the map ("/") or an ancestor route of the current path —
 * pure path math, no content heuristics. Callers may override
 * explicitly (ViewTransitionLink's `navDirection` prop). Browser
 * back/forward arrives via popstate and is treated as "back" (the
 * App.tsx listener) — a popstate carries no direction of its own.
 */

export type NavDirection = "forward" | "back";

/** Normalise a router target (string or partial location) to a pathname. */
export function targetPathname(to: string | { pathname?: string }): string {
  const raw = typeof to === "string" ? to : (to.pathname ?? "/");
  const path = raw.split(/[?#]/)[0] || "/";
  return path.length > 1 && path.endsWith("/") ? path.slice(0, -1) : path;
}

/**
 * Resolve the direction of a navigation to `to` from `currentPathname`.
 * Explicit direction always wins; otherwise: the map and ancestor
 * routes are "back", everything else is "forward".
 */
export function resolveNavDirection(
  to: string | { pathname?: string },
  currentPathname: string,
  explicit?: NavDirection,
): NavDirection {
  if (explicit) return explicit;
  const target = targetPathname(to);
  if (target === "/") return "back";
  const current = targetPathname(currentPathname);
  if (current === target || current.startsWith(`${target}/`)) return "back";
  return "forward";
}

/** Stamp the direction on <html> for the CSS cut selection. */
export function applyNavDirection(dir: NavDirection): void {
  document.documentElement.dataset.nav = dir;
}
