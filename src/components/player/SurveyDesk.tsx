/**
 * The survey desk: both level players share this frame. A rail (back link,
 * title, step route, territory strip) sits beside the work on wide screens
 * and above it on narrow ones. DOM order is rail, then the lesson onwards.
 */
import type { ReactNode } from "react";
import type { Level, WorldInfo } from "../../content/types";
import { ViewTransitionLink } from "../ViewTransitionLink";
import { SurveyRoute, type SurveyStep } from "./SurveyRoute";
import "./desk.css";

export interface SurveyDeskProps {
  world: WorldInfo;
  level: Level;
  /** Waypoints in this territory. */
  total: number;
  eyebrowSuffix?: string;
  /** Grade and survey-kind pills under the subtitle. */
  pills?: ReactNode;
  steps: SurveyStep[];
  labDone: boolean;
  passed: boolean;
  children: ReactNode;
}

/** The step the learner is on: lab first, then the challenge, then charted. */
function currentStepLabel(labDone: boolean, passed: boolean): string {
  if (passed) return "Charted";
  return labDone ? "Challenge" : "Lab";
}

export function SurveyDesk({
  world,
  level,
  total,
  eyebrowSuffix = "",
  pills,
  steps,
  labDone,
  passed,
  children,
}: SurveyDeskProps) {
  const territory = world.territoryName ?? world.title;
  const stops = Math.max(total, level.order);
  return (
    <div data-world={world.id} className="gq-desk">
      <div className="gq-desk-rail">
        <ViewTransitionLink to={`/world/${world.id}`} className="gq-desk-back">
          <span aria-hidden="true">← </span>
          {territory}
        </ViewTransitionLink>
        <p className="gq-desk-eyebrow">
          World {world.order} — {territory} · Waypoint {level.order}
          {eyebrowSuffix}
        </p>
        <h1 className="gq-desk-title">{level.title}</h1>
        <p className="gq-desk-subtitle">{level.subtitle}</p>
        {pills}
        <SurveyRoute steps={steps} current={currentStepLabel(labDone, passed)} />
        <div className="gq-desk-strip">
          <div aria-hidden="true" className="gq-desk-segments">
            {Array.from({ length: stops }, (_, i) => (
              <span key={i} data-here={i + 1 === level.order || undefined} data-behind={i + 1 < level.order || undefined} />
            ))}
            <i />
          </div>
          <p>
            Waypoint {level.order} of {stops}, then the Gatekeeper
          </p>
        </div>
      </div>
      <div className="gq-desk-main">{children}</div>
    </div>
  );
}
