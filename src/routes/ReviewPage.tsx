import { useEffect, useRef, useState } from "react";
import { ContentLoadError } from "../components/ErrorBoundary";
import { OpenerSlot } from "../components/player/OpenerSlot";
import { localToday, reviewQueue } from "../components/player/player-lib";
import { useProgress } from "../components/progress-context";
import { ViewTransitionLink } from "../components/ViewTransitionLink";
import { loadLevelsAsync, loadPublishedLevels } from "../content/loader";
import type { Level } from "../content/types";
import { dueConceptCount, recordOpenerOutcome } from "../engine/leitner";
import { upcomingRows } from "../features/profile/profile-lib";

const actionClass =
  "mt-5 inline-flex min-h-11 items-center rounded-[var(--radius-card)] bg-[var(--brand)] px-4 text-sm font-semibold text-[var(--on-brand)]";

function levelPath(level: Level): string {
  return level.type === "boss"
    ? `/world/${level.worldId}/boss`
    : `/world/${level.worldId}/level/${level.id}`;
}

/**
 * Review queue (route `/review`): at most five due concepts, most overdue
 * first. An answered opener records through the engine exactly as in the
 * level player; review never locks or unlocks anything.
 */
export default function ReviewPage() {
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    void loadLevelsAsync()
      .then(() => {
        if (live) setLoaded(true);
      })
      .catch(() => {
        if (live) setLoadError(true);
      });
    return () => {
      live = false;
    };
  }, [attempt]);

  return (
    <div className="mx-auto max-w-[720px] px-4 py-6 sm:px-6">
      <p className="gq-eyebrow">Review queue</p>
      {loadError ? (
        <ContentLoadError
          what="Your review queue"
          onRetry={() => {
            setLoadError(false);
            setAttempt((a) => a + 1);
          }}
        />
      ) : loaded ? (
        <ReviewQueue levels={loadPublishedLevels()} />
      ) : (
        <p role="status" className="mt-3 font-mono text-sm text-inkmuted">
          Unrolling the chart…
        </p>
      )}
    </div>
  );
}

export function ReviewQueue({ levels }: { levels: readonly Level[] }) {
  const { progress, update } = useProgress();
  const today = localToday();
  // Fixed for the visit: an answered concept stops being due, and its
  // row (with the verdict) must not vanish under the learner.
  const [queue] = useState(() => reviewQueue(progress, levels, today));
  const [dueTotal] = useState(() => dueConceptCount(progress, today));

  const progressRef = useRef(progress);
  useEffect(() => {
    progressRef.current = progress;
  }, [progress]);
  const answer = (tag: string, correct: boolean): number => {
    const outcome = recordOpenerOutcome(progressRef.current, tag, correct, localToday());
    progressRef.current = outcome.progress;
    update(() => outcome.progress);
    return outcome.xpAwarded;
  };

  if (queue.length === 0) {
    const next = upcomingRows(progress, today)[0];
    const first = levels[0];
    return (
      <>
        <h1 className="mt-2 font-display text-[2rem] font-bold leading-[1.1]">
          Nothing due today
        </h1>
        <p className="mt-3 leading-relaxed text-inkmuted">
          {next
            ? `Next due: ${next.tag} on ${next.dueOn}. Review never locks a level.`
            : "Concepts join this queue after you pass a waypoint's challenge. Pass your first to start it."}
        </p>
        <ViewTransitionLink
          to={!next && first ? levelPath(first) : "/"}
          className={actionClass}
        >
          {!next && first ? `Start with ${first.title}` : "Open the Atlas"}
        </ViewTransitionLink>
      </>
    );
  }

  return (
    <>
      <h1 className="mt-2 font-display text-[2rem] font-bold leading-[1.1]">
        {queue.length === 1 ? "1 concept" : `${queue.length} concepts`} to re-survey
      </h1>
      <p className="mt-3 leading-relaxed text-inkmuted">
        Most overdue first. Answer from memory; review never locks a level.
        {dueTotal > queue.length
          ? ` ${dueTotal - queue.length} more due after these.`
          : ""}
      </p>
      <ul className="mt-6 space-y-4">
        {queue.map(({ tag, teacher, opener }) => (
          <li
            key={tag}
            className="rounded-[var(--radius-card)] border border-[var(--border)] p-4"
          >
            <h2 className="break-words font-mono text-base font-bold">{tag}</h2>
            {!opener && (
              <p className="mt-1 text-sm text-inkmuted">
                No question for this one yet. Visiting the waypoint does not clear it from the queue.
              </p>
            )}
            {teacher && (
              <ViewTransitionLink
                to={levelPath(teacher)}
                className="inline-flex min-h-11 items-center text-sm text-[var(--brand)] underline"
              >
                Revisit {teacher.title}
              </ViewTransitionLink>
            )}
            {opener && (
              <div className="mt-2">
                <OpenerSlot
                  opener={opener}
                  sourceTitle={teacher?.title}
                  onAnswer={(correct) => answer(tag, correct)}
                />
              </div>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}
