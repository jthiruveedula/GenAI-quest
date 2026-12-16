import { useEffect, useRef, useState } from "react";
import { matchPath, useLocation } from "react-router-dom";

const SITE = "GenAI Quest";

const ROUTES: { pattern: string; title: (p: Record<string, string | undefined>) => string }[] = [
  { pattern: "/", title: () => "The Atlas" },
  { pattern: "/world/:worldId/level/:levelId", title: (p) => `Level ${p.levelId ?? ""} · ${p.worldId ?? ""}` },
  { pattern: "/world/:worldId/boss", title: (p) => `Boss · ${p.worldId ?? ""}` },
  { pattern: "/world/:worldId", title: (p) => `World ${p.worldId ?? ""}` },
  { pattern: "/placement", title: () => "Placement" },
  { pattern: "/profile", title: () => "Profile" },
  { pattern: "/review", title: () => "Review" },
  { pattern: "/card", title: () => "Your Chart" },
];

/** Human page name for a pathname (basename already stripped by the router). */
function routeTitle(pathname: string): string {
  for (const r of ROUTES) {
    const m = matchPath({ path: r.pattern, end: true }, pathname);
    if (m) return r.title(m.params).trim();
  }
  return "Page not found";
}

/**
 * Per-route document.title plus a polite live-region announcement, so a
 * screen-reader user hears the new page after a client-side navigation
 * (focus moves to <main> in App.tsx; this names where they landed).
 * The first render sets the title but stays silent — the browser already
 * announces the initial page load.
 */
export function RouteAnnouncer() {
  const { pathname } = useLocation();
  const [message, setMessage] = useState("");
  const first = useRef(true);

  useEffect(() => {
    const name = routeTitle(pathname);
    document.title = name === "The Atlas" ? SITE : `${name} — ${SITE}`;
    if (first.current) {
      first.current = false;
      return;
    }
    setMessage(`Navigated to ${name}`);
  }, [pathname]);

  return (
    <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">
      {message}
    </div>
  );
}
