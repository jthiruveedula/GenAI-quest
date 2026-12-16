import { ViewTransitionLink } from "../components/ViewTransitionLink";

/**
 * Review queue (route `/review`). Honest empty state: spaced review is
 * not built yet, so nothing is due and nothing is faked. The one useful
 * action is to go chart more territory.
 */
export default function ReviewPage() {
  return (
    <div className="gq-page px-4 py-8 sm:px-6">
      <p className="gq-eyebrow">Review queue</p>
      <h1 className="mt-2 font-display text-[2rem] font-bold leading-[1.1]">
        Nothing to re-survey yet
      </h1>
      <p className="mt-3 max-w-[65ch] text-inkmuted">
        A concept comes back here once you have charted it and time has
        passed. Spaced review is not switched on in this build, so the queue
        is empty by design, not by luck. Review will never lock a level; it
        only keeps surveyed ground from fading.
      </p>
      <p className="mt-3 max-w-[65ch] text-inkmuted">
        The way to fill this page is to chart your next level.
      </p>
      <ViewTransitionLink
        to="/"
        className="mt-5 inline-flex min-h-11 items-center rounded-[var(--radius-card)] bg-[var(--brand)] px-4 text-sm font-semibold text-[var(--on-brand)]"
      >
        Open the Atlas to your next level
      </ViewTransitionLink>
    </div>
  );
}
