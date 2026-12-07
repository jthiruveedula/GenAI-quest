import { ViewTransitionLink } from "../components/ViewTransitionLink";

/** In-app 404 (architecture §3): never a dead end. */
export default function NotFound() {
  return (
    <div className="mx-auto max-w-[720px] px-4 py-10 sm:px-6">
      <p className="font-mono text-[0.75rem] uppercase tracking-[0.04em] text-inkmuted">
        Uncharted — no survey exists here
      </p>
      <h1 className="mt-2 font-display text-[2rem] font-bold leading-[1.1]">
        This page is off the map
      </h1>
      <p className="mt-3 text-inkmuted">
        The route you followed does not match any surveyed waypoint.
      </p>
      <ViewTransitionLink
        to="/"
        className="mt-5 inline-flex min-h-11 items-center rounded-[var(--radius-card)] bg-[var(--brand)] px-4 text-sm font-semibold text-[var(--on-brand)]"
      >
        Return to the Atlas
      </ViewTransitionLink>
    </div>
  );
}
