/**
 * Review queue (route `/review`) — M2 seam (architecture §3, §7.8
 * Leitner). The route exists from M1 so links and the PWA shell are
 * stable; the queue itself is M2-T6 (src/features/review).
 */
export default function ReviewPage() {
  return (
    <div className="mx-auto max-w-[720px] px-4 py-6 sm:px-6">
      <h1 className="font-display text-[2rem] font-bold leading-[1.1]">
        Review queue
      </h1>
      <p className="mt-3 max-w-[65ch] text-inkmuted">
        Spaced review of the concepts you have charted arrives with World 2
        (M2). Review never affects unlocks — it only keeps surveyed
        territory fresh.
      </p>
    </div>
  );
}
