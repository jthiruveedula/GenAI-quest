import { Suspense, useEffect, useRef } from "react";
import { BrowserRouter, Route, Routes, useLocation } from "react-router-dom";
import { LazyMotion, MotionConfig, domAnimation } from "motion/react";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { lazyWithRecovery } from "./components/lazy-recovery";
import { Header } from "./components/Header";
import { applyNavDirection } from "./components/nav-direction";
import { RouteAnnouncer } from "./components/RouteAnnouncer";
import { SaveStatus } from "./components/SaveStatus";
import { ProgressProvider } from "./components/ProgressContext";
import { useProgress } from "./components/progress-context";
import { SwUpdatePrompt } from "./components/SwUpdatePrompt";
import MapHome from "./routes/MapHome";

// Per-route lazy chunks (architecture §3 route table). The map is the
// entry screen and ships in the entry chunk; everything else splits.
// lazyWithRecovery (v1.2.1): a chunk orphaned by a newer deploy is
// retried, then healed by one guarded reload — never a dead-end.
const WorldPage = lazyWithRecovery(() => import("./routes/WorldPage"));
const LevelPage = lazyWithRecovery(() => import("./routes/LevelPage"));
const PlacementPage = lazyWithRecovery(() => import("./routes/PlacementPage"));
const ProfilePage = lazyWithRecovery(() => import("./routes/ProfilePage"));
const ReviewPage = lazyWithRecovery(() => import("./routes/ReviewPage"));
const CardPage = lazyWithRecovery(() => import("./routes/CardPage"));
const NotFound = lazyWithRecovery(() => import("./routes/NotFound"));

function RouteFocus() {
  const { pathname } = useLocation();
  const mainRef = useRef<HTMLElement | null>(null);
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    window.scrollTo(0, 0);
    mainRef.current?.focus({ preventScroll: true });
  }, [pathname]);

  return mainRef;
}

function Shell() {
  const { reducedMotion, progress, resolvedTheme } = useProgress();
  const { pathname } = useLocation();
  const mainRef = RouteFocus();

  // Cinematic F2: browser back/forward fires popstate outside any link
  // click — stamp the return direction so a VT triggered by history
  // navigation settles instead of rising (see nav-direction.ts).
  useEffect(() => {
    const onPopState = () => applyNavDirection("back");
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  return (
    // MotionConfig reducedMotion: "user" follows the OS; the in-app
    // setting escalates to "always" (motion-design §2 — one system).
    <MotionConfig
      reducedMotion={progress.settings.reducedMotion === true ? "always" : "user"}
    >
      <LazyMotion features={domAnimation} strict>
       {/* Night chart: the scene wraps the whole shell while the dark
           theme is active (it IS the dark theme — see tokens.css);
           light theme keeps chart paper. min-h-dvh avoids a short
           page flashing the wrong backdrop. */}
       <div
        data-scene={resolvedTheme === "dark" ? "" : undefined}
        className="min-h-dvh bg-[var(--bg)] text-[var(--ink)]"
       >
        <RouteAnnouncer />
        <SaveStatus />
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[60] focus:rounded-[var(--radius-card)] focus:bg-[var(--brand)] focus:px-4 focus:py-2 focus:text-[var(--on-brand)]"
        >
          Skip to content
        </a>
        <Header />
        <main
          id="main"
          ref={mainRef}
          tabIndex={-1}
          className="outline-none"
          data-reduced-motion={reducedMotion ? "true" : "false"}
        >
          {/* App-level error boundary (code-review H-1): a render
              throw in a lazy route shows the honest fallback inside
              the shell instead of unmounting it. Keyed by pathname
              so navigating away mounts a fresh boundary. */}
          <ErrorBoundary key={pathname}>
          <Suspense
            fallback={
              <p className="mx-auto min-h-[60vh] max-w-[var(--w-prose)] px-4 py-10 font-mono text-sm text-inkmuted">
                Charting…
              </p>
            }
          >
            <Routes>
              <Route path="/" element={<MapHome />} />
              <Route path="/world/:worldId" element={<WorldPage />} />
              <Route
                path="/world/:worldId/level/:levelId"
                element={<LevelPage />}
              />
              <Route
                path="/world/:worldId/boss"
                element={<LevelPage boss />}
              />
              <Route path="/placement" element={<PlacementPage />} />
              <Route path="/profile" element={<ProfilePage />} />
              <Route path="/review" element={<ReviewPage />} />
              <Route path="/card" element={<CardPage />} />
              <Route path="/404" element={<NotFound />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
          </ErrorBoundary>
        </main>
        <footer className="mx-auto max-w-[var(--w-page)] px-4 pb-10 pt-4 text-micro text-inkmuted sm:px-6">
          GenAI Quest — The Latent Atlas. Progress lives in this browser;
          export it from Profile to keep it safe.
        </footer>
        <SwUpdatePrompt />
       </div>
      </LazyMotion>
    </MotionConfig>
  );
}

export default function App() {
  return (
    <ProgressProvider>
      <BrowserRouter basename="/GenAI-quest/">
        <Shell />
      </BrowserRouter>
    </ProgressProvider>
  );
}
